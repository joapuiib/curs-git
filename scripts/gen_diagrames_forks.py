#!/usr/bin/env python3
"""Diagrames dels forks: estructura de treball (`kx`) i sincronització amb «Sync fork» (`ka`)
i des de la terminal (`kb`).

El genera gen_diagrames_branques.py. Eixida: docs/apunts/06_projectes/img/forks/escena_*.html
"""
import gen_diagrames_branques as B
import gen_diagrames_remots as RM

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
    ("git pull upstream main", "El _commit_ baixa directament del repositori principal, i `main` i `upstream/main` "
                               "avancen. El _fork_ encara no té el canvi."),
    ("git push origin main", "Es publica `main` en el _fork_, i `origin/main` avança."),
]

EXTRA_CSS = [
    '@media screen and (max-width: 44.9375em) { .dg[data-esc^="k"] .dg-figura .dg-svg { width: 100%; margin-left: 0; } }',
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


JUNTS = ["HEAD", "main", "origin/main"]
# etiquetes del local en cada estat: {commit: [noms de dalt a baix]}
LOCAL_SYNC = [{C0: JUNTS}, {C0: JUNTS}, {C1: JUNTS}]
LOCAL_TERM = [{C0: JUNTS},
              {C0: ["origin/main"], C1: ["HEAD", "main", "upstream/main"]},
              {C1: JUNTS + ["upstream/main"]}]
# alçada que cal afegir a la fila local perquè càpiga la pila d'etiquetes
EXTRA_SYNC, EXTRA_TERM = RM.PAS, 2 * RM.PAS


# ============================================================================ estil de franges
FH = 384 + RM.BH + RM.RY                          # mateix marge davall que damunt
UY, OY, LY = 8, 196, 384          # dalt de cada franja
UR, OR = UY + 100, OY + 100
GAP_UO = (UY + RM.RBH + 3, OY - 3)
GAP_OL = (OY + RM.RBH + 3, LY - 3)


def franges(s, extra):
    for top, titol, sub in ((UY, "Repositori principal", f"upstream · {URL_U}"), (OY, "El teu fork", f"origin · {URL_O}")):
        s.add(f'<rect class="band" x="{RM.BX}" y="{top}" width="{RM.BW}" height="{RM.RBH}" rx="14"/>'
              + RM.capcalera(RM.BX + 16, top + 24, titol, sub, "bt"))
    s.add(RM.band(RM.BX, LY, RM.BW, RM.BH + extra, "Repositori local"))


def franges_sync():
    s = Scene("ka", SYNC, W, FH + EXTRA_SYNC, "Sincronització d'un fork amb el botó Sync fork, en franges")
    lr = LY + 92 + EXTRA_SYNC
    franges(s, EXTRA_SYNC)
    commits(s, UR)
    remote_main(s, UR)
    commits(s, OR, vis_new=(1, 2))
    remote_main(s, OR, moved_at=1)
    commits(s, lr, vis_new=(2,))
    RM.pila(s, lr, LOCAL_SYNC)
    s.add(RM.arrow(C1, *GAP_UO, "Sync fork"), vis=(1,))
    s.add(RM.arrow(C1, *GAP_OL, "git pull origin main"), vis=(2,))
    s.note(0, "Hi ha un commit nou", "El fork no el té", NX, UR + 4)
    s.note(1, "El fork està al dia", "El local encara no", NX, OR + 4)
    s.note(2, "El local està al dia", "Els tres coincideixen", NX, lr + 4)
    return s


def franges_term():
    s = Scene("kb", TERM, W, FH + EXTRA_TERM, "Sincronització d'un fork des de la terminal, en franges")
    lr = LY + 92 + EXTRA_TERM
    franges(s, EXTRA_TERM)
    commits(s, UR)
    remote_main(s, UR)
    commits(s, OR, vis_new=(2,))
    remote_main(s, OR, moved_at=2)
    commits(s, lr, vis_new=(1, 2))
    RM.pila(s, lr, LOCAL_TERM)
    # la descàrrega travessa la franja del fork: no hi passa
    s.add(RM.arrow(582, GAP_UO[0], GAP_OL[1], "")
          + f'<text class="al" x="392" y="{sum(GAP_OL)/2+5}">git pull upstream main</text>', vis=(1,))
    s.add(RM.arrow(C1, GAP_OL[1], GAP_OL[0], "git push origin main"), vis=(2,))
    s.note(0, "Hi ha un commit nou", "El fork no el té", NX, UR + 4)
    s.note(1, "El local està al dia", "El fork encara no", NX, lr + 4)
    s.note(2, "El fork està al dia", "Els tres coincideixen", NX, OR + 4)
    return s


def escena_estructura():
    s = Scene("kx", [("", "")], W, 332, "Estructura de treball amb forks i pull requests")
    for top, titol, sub in ((8, "Repositori principal", f"upstream · {URL_U}"), (100, "El teu fork", f"origin · {URL_O}")):
        s.add(f'<rect class="band" x="{RM.BX}" y="{top}" width="{RM.BW}" height="48" rx="14"/>'
              + RM.capcalera(RM.BX + 16, top + 29, titol, sub, "bt"))
    s.add(RM.entorn_local(212))
    s.add(RM.arrow(200, 97, 59, "Pull Request") + RM.arrow(380, 59, 97, "Sync fork"))
    s.add(RM.arrow(150, 209, 151, "git push") + RM.arrow(290, 151, 209, "git pull origin"))
    s.add(RM.arrow(598, 59, 209, "")
          + '<text class="al" x="584" y="185" style="text-anchor:end">git pull upstream</text>')
    return s


ESTRUCTURA = escena_estructura()
_PASSOS = [franges_sync(), franges_term()]
SCENES = _PASSOS + [ESTRUCTURA]
PAS_PER_DEFECTE = {"ka": 1}  # pas visible en obrir la pàgina (comptant des de 0)


def write():
    (IMG / "escena_kx.html").write_text(RM.estatic(ESTRUCTURA)[0], encoding="utf-8")
    for sc in _PASSOS:
        pas = PAS_PER_DEFECTE.get(sc.key, sc.n)
        (IMG / f"escena_{sc.key}_{pas}.html").write_text(sc.figura(pas), encoding="utf-8")
