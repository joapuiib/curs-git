#!/usr/bin/env python3
"""Diagrames del bloc 1 (introducció): les tres àrees de l'entorn local en columnes.

Eixida: docs/apunts/01_introduccio/img/escena_*.html. El CSS el genera gen_diagrames_branques.py.
Ús: python3 scripts/gen_diagrames_branques.py
"""
from html import escape

import gen_diagrames_branques as B
import gen_diagrames_remots as RM

IMG = B.ROOT / "docs/apunts/01_introduccio/img"
Scene, node = B.Scene, B.node
W = 640
HASH = "8e70293"
AREES = (("Directori de treball", "Working directory", "arbre"),
         ("Àrea de preparació", "Staging area", "llista"),
         ("Repositori local", "Local repository", "branca"))
REMOT = "Repositori remot"

EXTRA_CSS = [
    ".dg-a .ic { fill: none; stroke: var(--c-main); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }",
    ".dg-a .ft { font-size: 13px; font-weight: 700; font-family: var(--mono); text-anchor: middle; }",
    ".dg-a .ft-r { fill: #d64545; } .dg-a .ft-v { fill: var(--c-note); }",
    ".dg-a .al.centre { text-anchor: middle; }",
    ".dg-a .bo { fill: none; stroke: var(--c-feat); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }",
    ".dg-a .ent { font-size: 14px; font-style: italic; text-anchor: middle; opacity: .8; }",
    ".dg-a .cal { fill: color-mix(in srgb, var(--c-main) 13%, var(--dg-bg)); stroke: color-mix(in srgb, var(--c-main) 55%, transparent); stroke-width: 1.5; }",
    ".dg-a .vida { fill: none; stroke: color-mix(in srgb, var(--dg-fg) 30%, transparent); stroke-width: 2; stroke-dasharray: 4 5; }",
    ".dg-a .clau { fill: none; stroke: color-mix(in srgb, var(--dg-fg) 45%, transparent); stroke-width: 1.5; }",
]

# calaix esvaït: el fitxer ja s'ha confirmat i no hi ha res pendent
EXTRA_CSS.append(".dg-a .esvait .cal { fill: none; stroke-dasharray: 5 4; } .dg-a .esvait .ft { opacity: .4; }")

ICONES = {
    "nuvol": '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    "ordinador": '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    "arbre": ('<path d="M3 3v13a2 2 0 0 0 2 2h4M3 6a2 2 0 0 0 2 2h4"/><rect x="13" y="4" width="8" height="7" rx="1"/>'
              '<rect x="13" y="14" width="8" height="7" rx="1"/>'),
    "llista": '<path d="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8"/>',
    "sync": ('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5"/>'
             '<path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>'),
    "branca": '<path d="M6 3v12M18 9a9 9 0 0 1-9 9"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>',
}


def icona(nom, cx, y, mida=28):
    return f'<g class="ic" transform="translate({cx-mida/2},{y}) scale({mida/24:.3f})">{ICONES[nom]}</g>'


def text(x, y, t, classe="al centre"):
    return f'<text class="{classe}" x="{x}" y="{y}">{escape(t)}</text>'


def punta(x, y, dx, dy):
    """Punta de fletxa en (x, y) apuntant cap a (dx, dy)."""
    if dy:
        return f'<path class="ah" d="M{x-7},{y-dy*11} L{x+7},{y-dy*11} L{x},{y} Z"/>'
    return f'<path class="ah" d="M{x-dx*11},{y-7} L{x-dx*11},{y+7} L{x},{y} Z"/>'


def fletxa(x1, x2, y, etiqueta, davall=False):
    """Fletxa horitzontal d'x1 a x2 amb l'ordre damunt (o davall)."""
    d = 1 if x2 > x1 else -1
    return (f'<path class="ar" d="M{x1},{y} L{x2-d*9},{y}"/>' + punta(x2, y, d, 0)
            + text((x1 + x2) / 2, y + 19 if davall else y - 8, etiqueta))


def compara(x1, x2, y, etiqueta):
    """Fletxa de dos puntes entre les dues versions que es comparen."""
    return (f'<path class="ar" d="M{x1+9},{y} L{x2-9},{y}"/>' + punta(x1, y, -1, 0) + punta(x2, y, 1, 0)
            + text((x1 + x2) / 2, y - 9, etiqueta))


PASSOS = [
    ("Fitxer sense seguiment", "`README.md` només està en el Directori de treball, en estat _untracked_."),
    ("S'afig a l'Àrea de preparació", "`git add` prepara el fitxer, que passa a l'estat _staged_."),
    ("Es confirmen els canvis", "`git commit` guarda el que hi ha en l'Àrea de preparació en un _commit_ nou."),
]
ORDRES = [["# fitxer nou"], ["git add README.md"], ['git commit -m "Added README.md"']]
ESTATS = (("Untracked", "Modified", "Deleted"), ("Staged",), ("Committed", "Unmodified"))
TIPUS = ("r", "v", "n")


def escena(key, h, etiqueta, estats=()):
    """`estats`: moments del fitxer (índexs de PASSOS) que recorre l'escena; buit si no té passos."""
    s = Scene(key, [PASSOS[e] for e in estats] or [("", "")], W, h, etiqueta)
    if estats:
        s.cmds = [ORDRES[e] for e in estats]
    return s


C1 = (195, 369, 543)


def caixa1(cx, y, area):
    titol, angles, nom = area
    return (f'<rect class="cx" x="{cx-82}" y="{y}" width="164" height="96" rx="14"/>' + icona(nom, cx, y + 12)
            + f'<text class="cxt" x="{cx}" y="{y+62}">{titol}</text><text class="cxs" x="{cx}" y="{y+82}">{angles}</text>')


def calaix(cx, y, linies):
    """Calaix que penja d'una caixa, amb un text per línia: (text, tipus)."""
    h = 14 + 21 * len(linies)
    o = f'<path class="cal" d="M{cx-68},{y} h136 v{h-8} q0,8 -8,8 h-120 q-8,0 -8,-8 Z"/>'
    return o + "".join(f'<text class="ft ft-{t}" x="{cx}" y="{y+22+21*i}">{escape(n)}</text>' for i, (n, t) in enumerate(linies))


def local1(y, h):
    """L'entorn local: ordinador a l'esquerra i les tres caixes."""
    o = f'<rect class="band" x="106" y="{y}" width="526" height="{h}" rx="22"/>' + icona("ordinador", 54, y + 36, 44)
    o += text(C1[1], y + 22, "Local · entorn de desenvolupament", "ent")
    return o + "".join(caixa1(cx, y + 34, a) for cx, a in zip(C1, AREES))


def u_components():
    s = escena("i1c", 270, "Els components d'un repositori de Git")
    s.add(f'<rect class="cx" x="287" y="8" width="164" height="86" rx="14"/>'
          f'<text class="cxt" x="369" y="57">{REMOT}</text>'
          + icona("nuvol", 247, 28, 48))
    s.add(local1(116, 146))
    return s


def guies(y1, y2, cols=C1):
    """Línies que baixen de cada àrea per a saber on comença i on acaba cada fletxa."""
    return "".join(f'<path class="vida" d="M{cx},{y1} L{cx},{y2}"/>' for cx in cols)


def u_flux():
    s = escena("i1f", 346, "Flux de treball: estats dels fitxers i ordres que els canvien")
    wd, sa, repo = C1
    s.add(local1(8, 330))
    s.add(guies(150, 294, (wd,)) + guies(150, 294, (sa,)) + guies(150, 252, (repo,)))
    for cx, estats, tipus in zip(C1, ESTATS, TIPUS):
        s.add(calaix(cx, 138, [(e, tipus) for e in estats]))
    s.add(fletxa(wd + 4, sa - 4, 252, "git add"))
    s.add(fletxa(sa + 4, repo - 4, 252, "git commit"))
    s.add(fletxa(sa - 4, wd + 4, 294, "git restore --staged", True))
    # descartar: els canvis ixen de l'entorn cap a l'esquerra, com en el diagrama original
    s.add('<path class="ar" d="M127,177 L51,177"/>' + punta(42, 177, -1, 0)
          + '<path class="bo" style="stroke:#d64545" d="M18,169 l16,16 M34,169 l-16,16"/>' + text(55, 207, "git restore"))
    return s


def u_vida(key, estats):
    """README.md en els moments `estats`: 0 sense seguiment, 1 preparat, 2 confirmat."""
    h = (196, 246, 310)[max(estats)]  # l'alçària depén del que s'arriba a dibuixar
    s = escena(key, h, "El fitxer README.md passa del Directori de treball al Repositori local", estats)

    def quan(*moments):
        return tuple(i for i, e in enumerate(estats) if e in moments)

    parts = (
        ((0,), calaix(C1[0], 138, [("README.md", "r")])),
        ((1, 2), calaix(C1[0], 138, [("README.md", "n")])),
        ((1,), calaix(C1[1], 138, [("README.md", "v")])),
        ((2,), f'<g class="esvait">{calaix(C1[1], 138, [("README.md", "n")])}</g>'),
        ((2,), calaix(C1[2], 138, [("README.md", "n")])),
        ((1,), guies(180, 214, C1[:2]) + fletxa(C1[0] + 4, C1[1] - 4, 214, "git add")),
        ((2,), guies(180, 214, C1[1:]) + fletxa(C1[1] + 4, C1[2] - 4, 214, "git commit")),
        ((2,), node(481, 262, "m", "Added README.md", HASH, "right")),
    )
    s.add(local1(8, h - 16))
    for moments, svg in parts:
        if quan(*moments):
            s.add(svg, vis=quan(*moments))
    return s


def u_diff():
    s = escena("i1d", 336, "Quines dues versions compara cada forma de git diff")
    wd, sa, repo = C1
    head, antic = 258, 304
    s.add(local1(8, 320))
    # la guia de l'Àrea de preparació acaba abans de git diff <ref>, que no passa per ella
    s.add(guies(173, antic, (wd,)) + guies(173, head, (sa,)))
    s.add(calaix(wd, 138, [("README.md", "r")]))
    s.add(calaix(sa, 138, [("README.md", "v")]))
    s.add(f'<path class="clau" d="M{repo},138 L{repo},{antic}"/>')
    for y, nom in ((head, "HEAD"), (antic, "<ref>")):
        s.add(f'<circle cx="{repo}" cy="{y}" r="10" style="fill:var(--c-main)"/>' + text(repo + 50, y + 5, nom, "ft ft-n"))
    s.add(compara(wd, sa, 214, "git diff"))
    s.add(compara(sa, repo - 12, head, "git diff --staged"))
    s.add(compara(wd, repo - 12, antic, "git diff <ref>"))
    return s


def sincronitza(x1, y1, x2, y2):
    """Fletxa de dos puntes, en qualsevol direcció, amb la icona de sincronitzar al mig."""
    llarg = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** .5
    ux, uy = (x2 - x1) / llarg, (y2 - y1) / llarg

    def cap(x, y, dx, dy):
        bx, by = x - dx * 11, y - dy * 11
        return f'<path class="ah" d="M{bx-dy*7:.1f},{by+dx*7:.1f} L{bx+dy*7:.1f},{by-dx*7:.1f} L{x},{y} Z"/>'

    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    return (f'<path class="ar" d="M{x1+ux*9:.1f},{y1+uy*9:.1f} L{x2-ux*9:.1f},{y2-uy*9:.1f}"/>'
            + cap(x1, y1, -ux, -uy) + cap(x2, y2, ux, uy)
            + f'<circle class="cx" cx="{mx}" cy="{my}" r="15"/>' + icona("sync", mx, my - 9, 18))


def u_equip():
    """Un remot i diversos entorns locals, amb les tres àrees apilades (figura dels apunts de remots)."""
    s = escena("rd", 414, "Un repositori remot i diversos repositoris locals")
    s.add(f'<rect class="cx" x="238" y="8" width="164" height="70" rx="14"/>'
          f'<text class="cxt" x="320" y="49">{REMOT}</text>'
          + icona("nuvol", 200, 20, 46))
    for x1, x2 in ((262, 135), (320, 320), (378, 505)):
        s.add(sincronitza(x1, 82, x2, 148))
    for cx, qui in zip((107, 320, 533), ("El teu entorn", "Company/a 1", "Company/a 2")):
        o = icona("ordinador", cx, 150, 34) + f'<rect class="band" x="{cx-102}" y="190" width="204" height="218" rx="18"/>'
        o += text(cx, 211, qui, "ent")
        for i, (titol, angles, nom) in enumerate(AREES):
            y = 222 + 60 * i
            o += (f'<rect class="cx" x="{cx-94}" y="{y}" width="188" height="52" rx="10"/>' + icona(nom, cx - 72, y + 14, 24)
                  + f'<text class="cxt" style="font-size:13px" x="{cx+16}" y="{y+23}">{titol}</text>'
                  + f'<text class="cxs" style="font-size:12px" x="{cx+16}" y="{y+41}">{angles}</text>')
        s.add(o)
    return s


def u_clone():
    """El remot es copia al Directori de treball i al Repositori local (figura dels apunts de remots)."""
    s = escena("rc", 314, "git clone copia el repositori remot al Directori de treball i al Repositori local")
    wd, centre, repo = C1
    s.add(text(centre, 18, RM.URL, "ent") + f'<rect class="cx" x="{centre-82}" y="30" width="164" height="70" rx="14"/>'
          f'<text class="cxt" x="{centre}" y="71">{REMOT}</text>' + icona("nuvol", centre - 122, 42, 46))
    s.add(local1(160, 146))
    # el directori de treball i el repositori local, amb vora taronja: són els que s'omplin en clonar
    s.add("".join(f'<rect class="bo" x="{cx-82}" y="194" width="164" height="96" rx="14"/>' for cx in (wd, repo)))
    # descripció (en l'escena i no com a nota, perquè els apunts amaguen les notes dels diagrames sense passos)
    nx = 125
    s.add(text(nx, 44, "Es clona el repositori", "n1 n1-2") + text(nx, 63, "al dispositiu", "n1 n1-2")
          + text(nx, 88, "Es crea un directori amb el", "n2") + text(nx, 107, "contingut i la història", "n2")
          + text(nx, 126, "del repositori", "n2"))
    s.add(f'<path class="ar" d="M{centre},100 V130 M{wd},185 V130 H{repo} V185"/>'
          + punta(wd, 194, 0, 1) + punta(repo, 194, 0, 1) + text(centre, 150, "git clone"))
    return s


CLONE = u_clone()
EQUIP = u_equip()
ESTATIQUES = [u_components(), u_flux(), u_diff(), u_vida("i1u", (0,))]
# (escena, pas que es mostra en els apunts)
AMB_PASSOS = [(u_vida("i1a", (0, 1)), 1), (u_vida("i1k", (1, 2)), 1)]
SCENES = ESTATIQUES + [s for s, _ in AMB_PASSOS] + [EQUIP, CLONE]


def write():
    IMG.mkdir(parents=True, exist_ok=True)
    for s in ESTATIQUES:
        apunts, diapo = RM.estatic(s)
        (IMG / f"escena_{s.key}.html").write_text(apunts, encoding="utf-8")
        if s.key != "i1u":  # transparències (i1c també s'usa en les dels remots)
            (IMG / f"escena_{s.key}_diapo.html").write_text(diapo, encoding="utf-8")
    for s, pas in AMB_PASSOS:
        (IMG / f"escena_{s.key}_{pas}.html").write_text(s.figura(pas), encoding="utf-8")
        s.diapo_w = 66
        (IMG / f"escena_{s.key}_diapo.html").write_text(s.diapo(), encoding="utf-8")
    for escena_remots in (EQUIP, CLONE):
        for sufix, html in zip(("", "_diapo"), RM.estatic(escena_remots)):
            (RM.IMG / f"escena_{escena_remots.key}{sufix}.html").write_text(html, encoding="utf-8")
