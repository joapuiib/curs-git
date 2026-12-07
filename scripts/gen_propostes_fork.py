#!/usr/bin/env python3
"""Propostes de diagrama per a sincronitzar un fork (provisional, per triar-ne una).

Dues variants (botó «Sync fork» i terminal) en dos estils: franges (com gen_diagrames_remots.py)
i files amb fletxes (a partir de gen_propostes_pull.py, del qual reutilitza les classes CSS i les fletxes).
El genera gen_diagrames_branques.py. Eixida: docs/apunts/06_projectes/img/forks/proposta_*.html
"""
import gen_diagrames_branques as B
import gen_diagrames_remots as RM
import gen_propostes_pull as PP

Scene, node, edge_h, stem, tag, tw = B.Scene, B.node, B.edge_h, B.stem, B.tag, B.tw
IMG = B.ROOT / "docs/apunts/06_projectes/img/forks"
URL_U = "github.com/squidfunk/mkdocs-material"
URL_O = "github.com/joapuiib/mkdocs-material"
H0, H1 = "8d2f6a4", "5e3a1c9"
W = 640
C0, C1 = 220, 350
NX = 560                       # centre de les notes

SYNC = [
    ("El repositori principal avança", "El repositori principal té un _commit_ que no està ni en el _fork_ ni en el local."),
    ("Sync fork", "El botó __Sync fork__ de GitHub porta el _commit_ al _fork_. El repositori local no canvia."),
    ("git pull origin main", "El _commit_ baixa del _fork_ al local, i `main` i `origin/main` avancen."),
]
TERM = [
    ("El repositori principal avança", "El repositori principal té un _commit_ que no està ni en el _fork_ ni en el local."),
    ("git fetch upstream", "El _commit_ es descarrega directament del repositori principal i apareix `upstream/main`. "
                           "La branca `main` no canvia."),
    ("git merge upstream/main", "`main` avança fins a `upstream/main`. El _fork_ encara no té el canvi."),
    ("git push origin main", "Es publica `main` en el _fork_, i `origin/main` avança."),
]

EXTRA_CSS = [
    '@media screen and (max-width: 44.9375em) { .dg[data-esc^="k"] .dg-figura .dg-svg { width: 100%; margin-left: 0; } }',
    ".dg-a .half-u { fill: color-mix(in srgb, var(--c-b) 10%, var(--dg-bg)); }",
]


def commits(s, y, vis_new="all", move=None):
    """Els dos commits d'una fila. El segon pot viatjar des d'una altra fila (`move`)."""
    s.add(node(C0, y, "m", "Commit inicial", H0, "below"))
    s.add(edge_h((C1, y), (C0, y), "m"), vis=vis_new)
    s.add(node(C1, y, "m", "Correcció", H1, "below"), vis=vis_new, move=move)


def remote_main(s, y, moved_at=None):
    """Etiqueta `main` d'un repositori remot: fixa en C1 o avança en l'estat `moved_at`."""
    if moved_at is None:
        s.add(tag(C1, y - 36, "main", "m") + stem(C1, y - 24, C1, y - 13))
    else:
        s.add(tag(C0, y - 36, "main", "m") + stem(C0, y - 24, C0, y - 13), move={moved_at: (C1 - C0, 0)})


def local_tags(s, y, main_at, origin_at, last):
    """`HEAD`, `main` i `origin/main` en el local; `main_at` i `origin_at` són l'estat en què avancen.

    Si les dues branques apunten al mateix commit, van de costat; si no, cadascuna centrada al seu.
    """
    ty, hy, top = y - 36, y - 68, y - 13
    wm, wo = tw("main"), tw("origin/main")
    mm, mo = {}, {}
    for m in range(last + 1):
        a = C1 if m >= main_at else C0
        b = C1 if m >= origin_at else C0
        xa, xb = (a - 6 - wm / 2, b + 6 + wo / 2) if a == b else (a, b)
        mm[m], mo[m] = (xa - C0, 0), (xb - C0, 0)
        s.add(stem(xa, ty + 12, a, top) + stem(xb, ty + 12, b, top), vis=(m,))
    s.add(tag(C0, ty, "main", "m"), move=mm)
    s.add(tag(C0, hy, "HEAD", "h") + stem(C0, hy + 12, C0, ty - 12), move=mm)
    s.add(tag(C0, ty, "origin/main", "o"), move=mo)


def upstream_tag(s, y, vis):
    """`upstream/main`, a la dreta del commit nou perquè no tape les altres etiquetes."""
    x = C1 + 24 + tw("upstream/main") / 2
    s.add(stem(C1 + 12, y, C1 + 24, y) + tag(x, y, "upstream/main", "o"), vis=vis)


# ============================================================================ estil de franges
FH = 622                          # marge inferior per a la barra de passos
UY, OY, LY = 8, 216, 424          # dalt de cada franja
UR, OR, LR = UY + 100, OY + 100, LY + 92
GAP_UO = (UY + RM.RBH + 6, OY - 6)
GAP_OL = (OY + RM.RBH + 6, LY - 6)


def franges(s):
    s.add(RM.band(RM.BX, UY, RM.BW, RM.RBH, "Repositori principal", f"upstream · {URL_U}"))
    s.add(RM.band(RM.BX, OY, RM.BW, RM.RBH, "El teu fork", f"origin · {URL_O}"))
    s.add(RM.band(RM.BX, LY, RM.BW, RM.BH, "Repositori local"))
    for y1, y2, text in ((UY + RM.RBH, OY, "fork"), (OY + RM.RBH, LY, "origin")):
        s.add(f'<path class="lk" d="M70,{y1} L70,{y2}"/><text class="bu" x="82" y="{(y1+y2)/2+4}">{text}</text>')


def franges_sync():
    s = Scene("ka", SYNC, W, FH, "Sincronització d'un fork amb el botó Sync fork, en franges")
    franges(s)
    commits(s, UR)
    remote_main(s, UR)
    commits(s, OR, vis_new=(1, 2))
    remote_main(s, OR, moved_at=1)
    commits(s, LR, vis_new=(2,))
    local_tags(s, LR, main_at=2, origin_at=2, last=2)
    s.add(RM.arrow(C1, *GAP_UO, "Sync fork"), vis=(1,))
    s.add(RM.arrow(C1, *GAP_OL, "git pull origin main"), vis=(2,))
    s.note(0, "Hi ha un commit nou", "El fork no el té", NX, UR + 4)
    s.note(1, "El fork està al dia", "El local encara no", NX, OR + 4)
    s.note(2, "El local està al dia", "Els tres coincideixen", NX, LR + 4)
    return s


def franges_term():
    s = Scene("kb", TERM, W, FH, "Sincronització d'un fork des de la terminal, en franges")
    franges(s)
    commits(s, UR)
    remote_main(s, UR)
    commits(s, OR, vis_new=(3,))
    remote_main(s, OR, moved_at=3)
    commits(s, LR, vis_new=(1, 2, 3))
    local_tags(s, LR, main_at=2, origin_at=3, last=3)
    upstream_tag(s, LR, (1, 2, 3))
    # la descàrrega travessa la franja del fork: no hi passa
    s.add(RM.arrow(440, GAP_UO[0], GAP_OL[1], "") + f'<text class="al" x="454" y="{sum(GAP_OL)/2+5}">git fetch upstream</text>',
          vis=(1,))
    s.add(f'<text class="al" x="400" y="{LY+24}">git merge upstream/main</text>', vis=(2,))
    s.add(RM.arrow(C1, GAP_OL[1], GAP_OL[0], "git push origin main"), vis=(3,))
    s.note(0, "Hi ha un commit nou", "El fork no el té", NX, UR + 4)
    s.note(1, "Descarregat", "main no s'ha mogut", NX, LR + 4)
    s.note(2, "main avança", "Fusió directa", NX, LR + 4)
    s.note(3, "El fork està al dia", "Els tres coincideixen", NX, OR + 4)
    return s


# ============================================================================ estil de files


def files(s, tops):
    o = ""
    for cls, top, title, sub in (("half-u", tops[0], "Repositori principal", f"upstream · {URL_U}"),
                                 ("half-r", tops[1], "El teu fork", f"origin · {URL_O}"),
                                 ("half-l", tops[2], "Repositori local", None)):
        o += (f'<rect class="{cls}" x="0" y="{top}" width="{W}" height="160" rx="10"/>'
              f'<text class="col" x="18" y="{top+24}">{title}</text>')
        if sub:
            o += f'<text class="bu" x="18" y="{top+41}">{sub}</text>'
    for top, seguent in zip(tops, tops[1:]):
        y = (top + 160 + seguent) / 2
        o += f'<path class="split" d="M0,{y:.0f} L{W},{y:.0f}"/>'
    s.add(o)


# les files se separen prou perquè càpien la fletxa i l'ordre
TOPS = (6, 218, 430)
GU, GO = (170, 214), (382, 426)      # forats entre files


def files_sync():
    yu, yo, yl = TOPS[0] + 94, TOPS[1] + 94, TOPS[2] + 96
    s = Scene("ke", SYNC, W, 642, "Sincronització d'un fork amb el botó Sync fork, en tres files")
    files(s, TOPS)
    commits(s, yu)
    remote_main(s, yu)
    commits(s, yo, vis_new=(1, 2), move={0: (0, yu - yo), 1: (0, 0)})
    remote_main(s, yo, moved_at=1)
    commits(s, yl, vis_new=(2,), move={0: (0, yo - yl), 2: (0, 0)})
    local_tags(s, yl, main_at=2, origin_at=2, last=2)
    s.note(0, "Hi ha un commit nou", "El fork no el té", NX, yu + 4)
    s.add(PP.fletxa(C1, *GU, "Sync fork"), vis=(1,))
    s.add(PP.fletxa(C1, *GO, "git pull origin main"), vis=(2,))
    s.note(1, "El fork està al dia", "El local encara no", NX, yo + 4)
    s.note(2, "El local està al dia", "Els tres coincideixen", NX, yl + 4)
    return s


def files_term():
    yu, yo, yl = TOPS[0] + 94, TOPS[1] + 94, TOPS[2] + 96
    s = Scene("kf", TERM, W, 642, "Sincronització d'un fork des de la terminal, en tres files")
    files(s, TOPS)
    commits(s, yu)
    remote_main(s, yu)
    commits(s, yo, vis_new=(3,), move={0: (0, yl - yo), 3: (0, 0)})
    remote_main(s, yo, moved_at=3)
    commits(s, yl, vis_new=(1, 2, 3), move={0: (0, yu - yl), 1: (0, 0)})
    local_tags(s, yl, main_at=2, origin_at=3, last=3)
    upstream_tag(s, yl, (1, 2, 3))
    s.note(0, "Hi ha un commit nou", "El fork no el té", NX, yu + 4)
    # la descàrrega travessa la fila del fork: no hi passa
    y = sum(GO) / 2 + 5
    s.add(RM.arrow(440, GU[0], GO[1], "") + PP.fons(454, y, "git fetch upstream")
          + f'<text class="al" x="454" y="{y}">git fetch upstream</text>', vis=(1,))
    s.add(f'<text class="al" x="400" y="{TOPS[2]+24}">git merge upstream/main</text>', vis=(2,))
    s.add(PP.fletxa(C1, GO[1], GO[0], "git push origin main"), vis=(3,))
    s.note(1, "Descarregat", "main no s'ha mogut", NX, yl + 4)
    s.note(2, "main avança", "Fusió directa", NX, yl + 4)
    s.note(3, "El fork està al dia", "Els tres coincideixen", NX, yo + 4)
    return s


SCENES = [franges_sync(), franges_term(), files_sync(), files_term()]


def write():
    for sc in SCENES:
        (IMG / f"proposta_{sc.key}.html").write_text(sc.figura(0), encoding="utf-8")
