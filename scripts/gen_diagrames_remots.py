#!/usr/bin/env python3
"""Diagrames interactius del bloc de remots (estil «Rails»), amb el motor d'escenes de les branques.

Escenes: `rm` (afegir remot, publicar, sincronitzar i integrar), `rc` (clonar) i `rd` (desenvolupament distribuït).
Eixida: docs/apunts/03_remots/img/escena_*.html. El CSS el genera gen_diagrames_branques.py.
Ús: python3 scripts/gen_diagrames_branques.py
"""
from html import escape

import gen_diagrames_branques as B

IMG = B.ROOT / "docs/apunts/03_remots/img"
Scene, node, edge_h, stem, tag, tw = B.Scene, B.node, B.edge_h, B.stem, B.tag, B.tw
URL = "git@github.com:joapuiib/git_remots.git"
W, H = 640, 388
BX, BW, BH = 14, 612, 148
RY, LY = 8, 216                  # dalt de la franja remota i de la local
RBH = 156                        # la remota és més alta: du l'URL
RR, LR = RY + 100, LY + 92        # carrils (y dels commits)
C0, C1 = 225, 350
HASH0, HASH1 = "8d2f6a4", "5e3a1c9"
CSS = [
    ".dg-a .band { fill: color-mix(in srgb, var(--c-main) 7%, var(--dg-bg)); stroke: color-mix(in srgb, var(--c-main) 40%, transparent); stroke-width: 1.5; }",
    ".dg-a .band-v { fill: none; stroke: color-mix(in srgb, var(--dg-fg) 35%, transparent); stroke-width: 1.5; stroke-dasharray: 5 4; }",
    ".dg-a .bt { font-size: 15px; font-weight: 700; text-anchor: start; }",
    ".dg-a .bu { font-size: 11.5px; font-family: var(--mono); text-anchor: start; opacity: .62; }",
    ".dg-a .bv { font-size: 14px; font-style: italic; opacity: .6; }",
    ".dg-a .lk { fill: none; stroke: color-mix(in srgb, var(--dg-fg) 45%, transparent); stroke-width: 2; stroke-dasharray: 5 4; }",
    ".dg-a .ar { fill: none; stroke: var(--c-feat); stroke-width: 3; stroke-linecap: round; }",
    ".dg-a .ah { fill: var(--c-feat); }",
    ".dg-a .al { font-size: 13px; font-weight: 700; font-family: var(--mono); fill: var(--c-feat); text-anchor: start; }",
    ".dg-a .tg.t-o { fill: var(--dg-bg); stroke: var(--c-main); stroke-width: 2; stroke-dasharray: 4 3; }",
    ".dg-a .tg.t-o + .tt { fill: var(--c-main); }",
    "@media screen and (max-width: 44.9375em) { .dg[data-esc^=\"r\"] .dg-figura .dg-svg { width: 100%; margin-left: 0; } }",
    ".dg-diapo .dg-svg .bt { font-size: 17px; } .dg-diapo .dg-svg .bu { font-size: 12.5px; } .dg-diapo .dg-svg .al { font-size: 15px; }",
]


def band(x, y, w, h, title, url=None):
    o = f'<rect class="band" x="{x}" y="{y}" width="{w}" height="{h}" rx="14"/>'
    o += f'<text class="bt" x="{x+16}" y="{y+24}">{escape(title)}</text>'
    if url:
        o += f'<text class="bu" x="{x+16}" y="{y+41}">{escape(url)}</text>'
    return o


def arrow(x, y1, y2, label, side="right"):
    """Fletxa vertical entre les dues franges (y1 → y2) amb l'ordre al costat."""
    d = 1 if y2 > y1 else -1
    head = f'<path class="ah" d="M{x-7},{y2-d*11} L{x+7},{y2-d*11} L{x},{y2} Z"/>'
    line = f'<path class="ar" d="M{x},{y1} L{x},{y2-d*9}"/>'
    t = f'<text class="al" x="{x+14}" y="{(y1+y2)/2+5}">{escape(label)}</text>'
    return line + head + t


def link(x):
    return f'<path class="lk" d="M{x},{RY+RBH} L{x},{LY}"/>'


# ============================================================================ escena principal
def escena_remot():
    steps = [
        ("Repositori local", "La branca `main` del repositori local té un _commit_. Encara no hi ha cap remot associat."),
        ("Es vincula el remot", "`git remote add` associa l'àlies `origin` amb la URL del repositori remot, que encara està buit."),
        ("Es publica la branca", "`git push` envia els _commits_ de `main` al remot. El local desa `origin/main`, "
                                 "que recorda on es troba `main` al remot."),
        ("Algú publica un canvi", "El repositori remot té un _commit_ nou que el local encara no coneix: `origin/main` no s'ha mogut."),
        ("Es baixen els canvis", "`git fetch` descarrega el _commit_ nou i `origin/main` avança. La branca `main` local no canvia."),
        ("S'integren els canvis", "`git pull` fa un `fetch` i després un `merge`: `main` avança fins al _commit_ de `origin/main`."),
    ]
    cmds = [["git init"], ["git remote add origin <url>"], ["git push -u origin main"],
            ["git push  # un altre equip"], ["git fetch"], ["git pull"]]
    s = Scene("rm", steps, W, H, "Diagrama d'un repositori local i un repositori remot: vincle, publicació, sincronització i integració")
    s.cmds = cmds
    wm, wo, wh = tw("main"), tw("origin/main"), tw("HEAD")
    top_l = LR - 13
    ty = LR - 36                       # fila d'etiquetes locals
    hy = LR - 68                       # HEAD damunt de main
    # franges
    s.add(band(BX, LY, BW, BH, "Repositori local"))
    s.add(band(BX, RY, BW, RBH, "Repositori remot", URL), vis=range(1, 6))
    s.add(link(70) + f'<text class="bu" x="82" y="{(RY+RBH+LY)/2+4}">origin</text>', vis=range(1, 6))
    # commits
    s.add(node(C0, LR, "m", "Commit inicial", HASH0, "below"))
    s.add(edge_h((C1, LR), (C0, LR), "m") + node(C1, LR, "m", "Menjar", HASH1, "below"), vis=(4, 5))
    s.add(node(C0, RR, "m", "Commit inicial", HASH0, "below"), vis=range(2, 6))
    s.add(edge_h((C1, RR), (C0, RR), "m") + node(C1, RR, "m", "Menjar", HASH1, "below"), vis=range(3, 6))
    # etiqueta main remota: es mou amb el commit nou
    s.add(tag(C0, RR - 36, "main", "m") + stem(C0, RR - 24, C0, RR - 13), vis=range(2, 6), move={3: (C1 - C0, 0)})
    # main local: centrada al commit, a un costat quan origin/main hi coincideix
    xm = lambda c: c - 6 - wm / 2
    xo = lambda c: c + 6 + wo / 2
    s.add(tag(C0, ty, "main", "m"),
          move={0: (0, 0), 2: (xm(C0) - C0, 0), 4: (0, 0), 5: (xm(C1) - C0, 0)})
    s.add(stem(C0, ty + 12, C0, top_l), vis=(0, 1, 4))
    s.add(stem(xm(C0), ty + 12, C0, top_l), vis=(2, 3))
    s.add(stem(xm(C1), ty + 12, C1, top_l), vis=(5,))
    s.add(tag(C0, hy, "HEAD", "h") + stem(C0, hy + 12, C0, ty - 12),
          move={0: (0, 0), 2: (xm(C0) - C0, 0), 4: (0, 0), 5: (xm(C1) - C0, 0)})
    # origin/main
    s.add(tag(xo(C0), ty, "origin/main", "o"), vis=range(2, 6),
          move={2: (0, 0), 4: (C1 - xo(C0), 0), 5: (xo(C1) - xo(C0), 0)})
    s.add(stem(xo(C0), ty + 12, C0, top_l), vis=(2, 3))
    s.add(stem(C1, ty + 12, C1, top_l), vis=(4,))
    s.add(stem(xo(C1), ty + 12, C1, top_l), vis=(5,))
    # fletxes de transferència
    gy1, gy2 = RY + RBH + 6, LY - 6
    s.add(arrow(C0, gy2, gy1, "git push"), vis=(2,))
    s.add(arrow(C1, gy1, gy2, "git fetch"), vis=(4,))
    s.add(f'<text class="al" x="{C1+14}" y="{(gy1+gy2)/2+5}">git fetch + git merge</text>', vis=(5,))
    # notes
    nx = 525
    s.note(0, "Només hi ha el local", "Encara no coneix cap remot", nx, LR + 4)
    s.note(1, "origin apunta al remot", "El remot és buit", nx, RR + 4)
    s.note(2, "El remot té la branca main", "origin/main ho recorda", nx, RR + 4)
    s.note(3, "El remot ha avançat un commit", "El local no ho sap encara", nx, RR + 4)
    s.note(4, "origin/main avança", "main no s'ha mogut", nx, LR + 4)
    s.note(5, "main arriba a origin/main", "Fusió directa: història lineal", nx, LR + 4)
    return s


# ============================================================================ clonar
def escena_clone():
    steps = [
        ("Només existeix el remot", "El repositori remot ja té història. En local encara no hi ha res."),
        ("Es clona el repositori", "`git clone` crea el repositori local amb tota la història i les branques del remot. "
                                   "`main` apunta al mateix _commit_ que `origin/main`."),
    ]
    s = Scene("rc", steps, W, H, "Diagrama de la clonació d'un repositori remot")
    s.cmds = [["# el remot ja existeix"], ["git clone <url>"]]
    wm, wo = tw("main"), tw("origin/main")
    ty, hy, top_l = LR - 36, LR - 68, LR - 13
    xm, xo = C1 - 6 - wm / 2, C1 + 6 + wo / 2
    s.add(band(BX, RY, BW, RBH, "Repositori remot", URL))
    s.add(f'<rect class="band-v" x="{BX}" y="{LY}" width="{BW}" height="{BH}" rx="14"/>'
          f'<text class="bv" x="{W/2}" y="{LR+5}">Repositori local inexistent</text>', vis=(0,))
    s.add(band(BX, LY, BW, BH, "Repositori local"), vis=(1,))
    s.add(link(70) + f'<text class="bu" x="82" y="{(RY+RBH+LY)/2+4}">origin</text>', vis=(1,))
    s.add(node(C0, RR, "m", "Commit inicial", HASH0, "below"))
    s.add(edge_h((C1, RR), (C0, RR), "m") + node(C1, RR, "m", "Menjar", HASH1, "below"))
    s.add(tag(C1, RR - 36, "main", "m") + stem(C1, RR - 24, C1, RR - 13))
    s.add(node(C0, LR, "m", "Commit inicial", HASH0, "below"), vis=(1,))
    s.add(edge_h((C1, LR), (C0, LR), "m") + node(C1, LR, "m", "Menjar", HASH1, "below"), vis=(1,))
    s.add(tag(xm, ty, "main", "m") + stem(xm, ty + 12, C1, top_l), vis=(1,))
    s.add(tag(xo, ty, "origin/main", "o") + stem(xo, ty + 12, C1, top_l), vis=(1,))
    s.add(tag(xm, hy, "HEAD", "h") + stem(xm, hy + 12, xm, ty - 12), vis=(1,))
    s.add(arrow(C1, RY + RBH + 6, LY - 6, "git clone"), vis=(1,))
    s.note(0, "Només existeix el remot", "El local encara no existeix", 525, LR + 4)
    s.note(1, "Còpia completa de la història", "main i origin/main coincideixen", 525, LR + 4)
    return s


# ============================================================================ desenvolupament distribuït
def escena_dist():
    steps = [
        ("Un repositori remot", "El repositori remot és el punt de trobada: guarda la història compartida."),
        ("Un company o companya s'hi vincula", "Cada persona clona el repositori i treballa en el seu entorn local."),
        ("Tot l'equip hi treballa", "Tants repositoris locals com calga estan vinculats al mateix remot, "
                                   "i es sincronitzen a través d'ell."),
    ]
    s = Scene("rd", steps, W, 410, "Diagrama d'un repositori remot vinculat a diversos repositoris locals")
    s.cmds = [["git clone <url>"], ["git clone <url>"], ["git push", "git pull"]]
    cols = [("El nostre entorn", 14), ("Pau", 224), ("Aina", 434)]
    cw = 192
    s.add(band(BX, RY, BW, RBH, "Repositori remot", URL))
    s.add(node(C0, RR, "m", "Commit inicial", HASH0, "below"))
    s.add(edge_h((C1, RR), (C0, RR), "m") + node(C1, RR, "m", "Menjar", HASH1, "below"))
    s.add(tag(C1, RR - 36, "main", "m") + stem(C1, RR - 24, C1, RR - 13))
    for i, (name, x) in enumerate(cols):
        vis = range(i, 3)
        cx = x + cw / 2
        a, b = x + 58, x + 142
        s.add(link(cx), vis=vis)
        s.add(band(x, LY, cw, BH, name), vis=vis)
        s.add(node(a, LR, "m", "Commit inicial", HASH0, "below")
              + edge_h((b, LR), (a, LR), "m") + node(b, LR, "m", "Menjar", HASH1, "below"), vis=vis)
        s.add(tag(b, LR - 36, "main", "m") + stem(b, LR - 24, b, LR - 13), vis=vis)
    s.note(0, "Un únic remot compartit", "Un repositori local", 525, RR + 4)
    s.note(1, "Un segon entorn local", "Mateix remot, altra còpia", 525, RR + 4)
    s.note(2, "Tantes còpies com calga", "Tot passa pel remot", 525, RR + 4)
    return s


_RM, _RC, _RD = escena_remot(), escena_clone(), escena_dist()
# cada secció dels apunts: (clau, estats de l'escena principal, alçada)
VISTES = [("rma", (0, 1)), ("rmp", (1, 2)), ("rmf", (3, 4)), ("rml", (3, 4, 5))]
SCENES = [_RM.vista(k, e, H, 66, False) for k, e in VISTES] + [_RC, _RD]
for _s in SCENES:
    _s.diapo_w = 66
    _s.crop = (0, 0, W, _s.h)
FIGS = {"rma": range(2), "rmp": range(2), "rmf": range(2), "rml": range(3), "rc": range(2), "rd": range(3)}
EXTRA_CSS = CSS


def write():
    for sc in SCENES:
        for p in FIGS[sc.key]:
            (IMG / f"escena_{sc.key}_{p}.html").write_text(sc.figura(p), encoding="utf-8")
        (IMG / f"escena_{sc.key}_diapo.html").write_text(sc.diapo(), encoding="utf-8")
