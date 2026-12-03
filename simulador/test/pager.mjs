// Comprova el tall de línies del paginador: colors conservats, tabuladors i amplària.
import { wrapLines, stripAnsi, searchRegExp } from '../src/pager.js';

let fail = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✔' : '✘'} ${msg}`); if (!cond) fail++; };
const red = '\x1b[31m';
const reset = '\x1b[0m';
const rows = wrapLines(`${red}${'a'.repeat(25)}${reset}fi\ncurta\n`, 10);
ok(rows.length === 4, `una línia de 27 caràcters en 10 columnes fa 3 files (+1): ${rows.length}`);
ok(rows.every((r) => stripAnsi(r).length <= 10), 'cap fila supera les 10 columnes');
ok(rows[1].startsWith(red) && rows[0].endsWith(reset), 'el color continua en la fila següent');
ok(stripAnsi(rows[2]) === 'aaaaafi', `la tercera fila acaba la línia: ${JSON.stringify(stripAnsi(rows[2]))}`);
ok(!rows[3].includes('\x1b'), 'la línia següent no hereta el color');
ok(stripAnsi(wrapLines('a\tb', 80)[0]) === 'a       b', 'els tabuladors s\'expandeixen a 8 columnes');
ok(wrapLines('x\n\ny\n', 80).length === 3, 'les línies buides es conserven');
ok(searchRegExp('Commit [0-9]').test('Commit 5') && searchRegExp('a(b').test('xa(b'), 'cerca amb expressions regulars, o literal si no és vàlida');
process.exit(fail ? 1 : 0);
