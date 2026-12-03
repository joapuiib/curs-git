# Simulador de Git per als exercicis

Terminal de Git que s'executa en el navegador i comprova pas a pas els exercicis de la web.
La web continua sent estàtica: tot s'executa en el client i el progrés es guarda en `localStorage`.

## Decisions

- **isomorphic-git en lloc d'una màquina virtual (v86)**: és molt més lleuger (≈ 300 KB minimitzat,
  ≈ 90 KB comprimit, front a desenes de MB) i arrenca a l'instant. A canvi, les ordres que
  isomorphic-git no té (fusió amb conflictes, `rebase`, `log --graph`, `status`, `diff`...) les
  implementa el simulador sobre les seues primitives (objectes, índex i referències).
- **Missatges de Git en anglés, interfície en valencià**: l'alumnat veu els mateixos missatges
  que trobarà en el Git real.
- **Comprovacions sobre l'estat, no sobre les ordres**: cada pas és una expressió que s'avalua
  contra l'estat del repositori (branques, commits, índex, fitxers). Així es valida qualsevol
  camí correcte (`switch -c` o `checkout -b`, `add .` o `add fitxer`...).
- **Passos seqüencials i persistents**: només s'avalua el primer pas pendent (i els següents si
  també es compleixen). Un pas completat queda marcat encara que l'estat canvie després,
  perquè hi ha passos que es desfan més avant (crear i eliminar una branca).
- **Marcadors inline en el Markdown**: `attr_list` no aplica atributs als `<li>`, així que cada pas
  porta un element `<i data-check="..."></i>` al final de la línia.
- **Càrrega només quan cal**: `gitsim-loader.js` (en totes les pàgines) només carrega
  `gitsim.js` si la pàgina conté un element `.gitsim`.

## Estructura

```text
simulador/                 Codi font (no es publica)
├── build.mjs              Genera docs/javascripts/gitsim.js amb esbuild
├── src/
│   ├── memfs.js           Sistema de fitxers en memòria (API de fs.promises) serialitzable
│   ├── shell/             Shell mínima: cometes, variables, comodins, >, >>, &&, ||, ;
│   ├── git/
│   │   ├── main.js        Dispatcher, àlies (també !shell), opcions globals
│   │   ├── repo.js        Referències, arbres, índex, estat, checkout segur
│   │   ├── merge.js       Fusió a tres bandes (node-diff3) amb marques de conflicte
│   │   ├── graph.js       Ordenació topològica i dibuix de log --graph
│   │   ├── diff.js        Diff unificat i diffstat
│   │   └── commands/      basic.js, history.js, branch.js
│   ├── checks.js          Captura de l'estat i funcions per a les comprovacions
│   ├── ui.js              Terminal, editor, panell, passos i progrés
│   └── util/              Colors ANSI i generació de .tgz
└── test/                  Escenaris d'ordres que s'executen amb Node
docs/javascripts/gitsim.js         Paquet generat (cal tornar-lo a generar en canviar el codi)
docs/javascripts/gitsim-loader.js  Carregador
docs/stylesheets/gitsim.css        Estils amb les variables del tema (mode clar i fosc)
```

Per desenvolupar:

```bash
cd simulador
npm install
npm test          # escenari complet de l'exercici de Branques
npm run build     # regenera docs/javascripts/gitsim.js
npm run watch     # regenera en cada canvi
```

## Què està fet

### Interfície

- Targeta dins de l'exercici amb el progrés i el botó per obrir la terminal.
- Panell inferior fix, amb l'alçària ajustable, que es pot amagar (botó flotant per tornar-lo a obrir).
- Colors del tema (primari, codi, mode clar/fosc) i colors ANSI per als dos modes.
- Passos marcats en el mateix enunciat: pendent, actual (ressaltat) i completat.
- Historial (↑/↓), autocompletat amb Tab (ordres, subordres, àlies, branques i fitxers),
  `Ctrl+L`, `Ctrl+C`, `Ctrl+U`.
- Editor senzill per a `nano`/`vim`/`code` i per als missatges de `commit`, `merge` i `rebase --continue`.
- Persistència del sistema de fitxers, historial i directori actual en `localStorage`.
- Botons per reiniciar l'exercici i descarregar el repositori en `.tgz` (per al lliurament).
- Configuració inicial amb els àlies `lg1`, `lg` i `lga` dels apunts.

### Shell

`pwd`, `cd`, `ls`, `tree`, `cat`, `echo` (`-n`, `-e`), `head`, `tail`, `touch`, `mkdir -p`, `rm -rf`,
`rmdir`, `mv`, `cp -r`, `clear`, `history`, `export`, `help`, comodins, redireccions i operadors.

### Git

| Ordre | Suport |
|-------|--------|
| `init` | Avís de `master`, `-b`, `init.defaultBranch` |
| `config` | `--global`, `--local`, `--list`, `--unset`, `--edit`, àlies |
| `status` | Format llarg i curt, fusió i rebase en curs, HEAD separat, directoris no seguits |
| `add`, `rm`, `mv` | `.`, `-A`, `-u`, `-f`, `--cached`, `-r`, `.gitignore` |
| `commit` | `-m`, `-a`, `--amend`, `--allow-empty`, editor, fusions |
| `restore`, `reset` | `--staged`, `--source`; `--soft`, `--mixed`, `--hard`, rutes |
| `log`, `show`, `diff` | `--oneline`, `--graph`, `--all`, `--format`, `-n`, rangs; `--staged`, `--stat` |
| `branch` | Llistar, `-v`, crear, `-d`/`-D`, `-m`/`-M`, `-c`, `--merged` |
| `switch`, `checkout` | `-c`, `-`, `--detach`, HEAD separat, restaurar fitxers |
| `merge` | Avanç ràpid, `--no-ff`, `--ff-only`, `--squash`, conflictes, `--abort`, `--continue` |
| `rebase` | Conflictes, `--continue`, `--skip`, `--abort`, `--onto`, commits buits |
| `tag` | Lleugeres, anotades, `-d` |

### Exercicis

- **02 Branques**: 46 passos amb comprovació. L'escenari complet (`npm test`) reprodueix
  exactament el `git lga` de l'apartat «Estat final».

## Què queda per fer

### Prioritat alta

- [ ] Provar el prototip amb alumnat real i ajustar les comprovacions que siguen massa estrictes
  o massa permissives.
- [ ] Afegir el simulador i les comprovacions a **01 Introducció** (cal revisar `.gitignore`
  amb el patró `{data}.log` i el pas de `git restore`).
- [ ] `git rebase -i` (necessari per a **04 Avançat** i **05 Estratègies**: `squash`, `fixup`,
  `reword`, `drop`, `edit`). L'editor ja existeix; cal interpretar la llista de tasques.
- [ ] `cherry-pick`, `revert`, `stash` i `reflog` (04 Avançat).

### Prioritat mitjana

- [ ] **03 Remots**: simular un «GitHub» local amb repositoris `--bare` dins del mateix sistema de
  fitxers (`clone`, `remote`, `fetch`, `pull`, `push`, `--set-upstream`, `upstream` d'un fork).
- [ ] Generar `gitsim.js` en el _workflow_ de desplegament (ara es puja el fitxer generat).
- [ ] Proves automàtiques en CI dels escenaris de `simulador/test/`.
- [ ] Mostrar una pista quan l'alumnat porta temps en un pas (p. ex. `data-hint` en el marcador).
- [ ] Botó per exportar/importar tot l'entorn (no només un repositori).

### Prioritat baixa

- [ ] Fusió recursiva amb més d'una base comuna i detecció de reanomenaments.
- [ ] Canonades (`|`) i ordres com `grep`, `wc` o `less`.
- [ ] Exercicis 06–08: depenen de GitHub (PR, Classroom, Actions) i no es poden simular amb sentit.

## Limitacions conegudes

- Els missatges de Git són una aproximació als de Git 2.4x; poden variar en casos poc habituals.
- `git commit <fitxer>` no està implementat (cal `git add` abans).
- Les marques de conflicte no inclouen l'estil `diff3` ni la base comuna.
- Les dades es guarden per navegador: si l'alumnat canvia d'ordinador, ha de tornar a començar
  (o descarregar el repositori).
