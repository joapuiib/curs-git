// Ordre `gh` simulada: gestiona els repositoris del «GitHub» del simulador.
//
// Els repositoris són directoris --bare en /srv/github.com/<usuari>/<repo>.git, i s'hi
// accedeix amb les URL https://github.com/<usuari>/<repo>.git o git@github.com:<usuari>/<repo>.git.

import * as git from 'isomorphic-git';
import { GITHUB_ROOT } from '../git/remote.js';
import { ansi } from '../util/ansi.js';

const USAGE = `Work seamlessly with GitHub from the command line.

USAGE
  gh repo <command> [flags]

COMMANDS
  repo create <nom>     Crea un repositori buit en el GitHub del simulador
  repo list             Llista els teus repositoris
  repo view [<nom>]     Mostra els fitxers i les branques d'un repositori
  repo delete <nom>     Elimina un repositori (cal --yes)

Les URL del repositori són https://github.com/<usuari>/<nom>.git
i git@github.com:<usuari>/<nom>.git.
`;

function split(user, arg) {
  const clean = arg.replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
  const [owner, name] = clean.includes('/') ? clean.split('/') : [user, clean];
  return { owner, name, full: `${owner}/${name}`, gitdir: `${GITHUB_ROOT}/${owner}/${name}.git` };
}

export async function gh(shell, args, io) {
  const user = shell.env.USER;
  const fs = shell.fs;
  const [group, cmd, ...rest] = args;
  if (!group || group === 'help' || group === '--help' || (group === 'repo' && !cmd)) {
    io.write(USAGE);
    return 0;
  }
  if (group !== 'repo') {
    io.error(`unknown command "${group}" for "gh"\n\nEl simulador només admet: gh repo create | list | view | delete\n`);
    return 1;
  }
  const flags = rest.filter((a) => a.startsWith('-'));
  const pos = rest.filter((a, i) => !a.startsWith('-') && !['-d', '--description'].includes(rest[i - 1]));

  switch (cmd) {
    case 'create': {
      if (!pos[0]) {
        io.error('error: cal indicar el nom del repositori. Exemple: gh repo create bloc3_exercici --public\n');
        return 1;
      }
      const r = split(user, pos[0]);
      if (r.owner !== user) {
        io.error(`GraphQL: ${user} cannot create a repository for ${r.owner}. (createRepository)\n`);
        return 1;
      }
      if (!/^[A-Za-z0-9._-]+$/.test(r.name)) {
        io.error(`GraphQL: New repository name is invalid (createRepository)\n`);
        return 1;
      }
      if (fs.exists(r.gitdir)) {
        io.error('GraphQL: Name already exists on this account (createRepository)\n');
        return 1;
      }
      fs.mkdirSync(r.gitdir, true);
      // GitHub crea els repositoris amb main com a branca per defecte.
      await git.init({ fs, gitdir: r.gitdir, bare: true, defaultBranch: 'main' });
      const visibility = flags.includes('--private') ? 'private' : 'public';
      fs.writeFileSync(`${r.gitdir}/gitsim-visibility`, visibility);
      io.write(`${ansi.green('✓')} Created repository ${r.full} on GitHub\n  https://github.com/${r.full}\n`);
      if (flags.includes('--clone') || flags.includes('-c')) {
        return shell.run(`git clone https://github.com/${r.full}.git`);
      }
      return 0;
    }
    case 'list': {
      const dir = `${GITHUB_ROOT}/${user}`;
      const repos = fs.isDir(dir) ? fs.readdirSync(dir).filter((n) => n.endsWith('.git')) : [];
      if (!repos.length) {
        io.write(`\nThere are no repositories in @${user}\n\n`);
        return 0;
      }
      io.write(`\nShowing ${repos.length} of ${repos.length} repositories in @${user}\n\n`);
      for (const n of repos) {
        const vis = fs.isFile(`${dir}/${n}/gitsim-visibility`) ? fs.readFileSync(`${dir}/${n}/gitsim-visibility`, 'utf8') : 'public';
        io.write(`${user}/${n.slice(0, -4)}\t${vis}\n`);
      }
      io.write('\n');
      return 0;
    }
    case 'view': {
      const r = pos[0] ? split(user, pos[0]) : null;
      if (!r) {
        io.error('error: cal indicar el nom del repositori. Exemple: gh repo view bloc3_exercici\n');
        return 1;
      }
      if (!fs.isDir(r.gitdir)) {
        io.error(`GraphQL: Could not resolve to a Repository with the name '${r.full}'. (repository)\n`);
        return 1;
      }
      const opts = { fs, gitdir: r.gitdir };
      const branches = (await git.listBranches(opts)).sort();
      let out = `${ansi.bold(r.full)}\nhttps://github.com/${r.full}\n\n`;
      if (!branches.length) {
        out += "Aquest repositori està buit: encara no s'hi ha publicat cap branca.\n";
        io.write(out);
        return 0;
      }
      const headRaw = fs.readFileSync(`${r.gitdir}/HEAD`, 'utf8').trim();
      const def = headRaw.startsWith('ref: refs/heads/') && branches.includes(headRaw.slice(16)) ? headRaw.slice(16) : branches[0];
      const oid = await git.resolveRef({ ...opts, ref: `refs/heads/${def}` });
      const log = await git.log({ ...opts, ref: oid });
      const { commit } = await git.readCommit({ ...opts, oid });
      out += `Branca per defecte: ${ansi.bold(def)} · ${branches.length} branca${branches.length === 1 ? '' : 'ques'}`;
      out += ` (${branches.join(', ')}) · ${log.length} commit${log.length === 1 ? '' : 's'}\n`;
      out += `Últim commit: ${ansi.yellow(oid.slice(0, 7))} ${commit.message.split('\n')[0]} - ${commit.author.name}\n\n`;
      const walk = async (treeOid, prefix) => {
        const { tree } = await git.readTree({ ...opts, oid: treeOid });
        for (const e of tree) {
          if (e.type === 'tree') {
            out += `  ${ansi.blue(prefix + e.path + '/')}\n`;
            await walk(e.oid, prefix + e.path + '/');
          } else out += `  ${prefix}${e.path}\n`;
        }
      };
      await walk(commit.tree, '');
      io.write(out);
      return 0;
    }
    case 'delete': {
      const r = pos[0] ? split(user, pos[0]) : null;
      if (!r) {
        io.error('error: cal indicar el nom del repositori. Exemple: gh repo delete bloc3_exercici --yes\n');
        return 1;
      }
      if (!flags.includes('--yes') && !flags.includes('-y')) {
        io.error('--yes required when not running interactively\n');
        return 1;
      }
      if (!fs.isDir(r.gitdir)) {
        io.error(`GraphQL: Could not resolve to a Repository with the name '${r.full}'. (repository)\n`);
        return 1;
      }
      fs.rmRecursive(r.gitdir);
      io.write(`${ansi.green('✓')} Deleted repository ${r.full}\n`);
      return 0;
    }
    default:
      io.error(`unknown command "${cmd}" for "gh repo"\n`);
      return 1;
  }
}
