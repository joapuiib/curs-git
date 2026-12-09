#!/usr/bin/env python3
"""Diagrames del bloc 5 (estratègies de ramificació): històries abstractes de commits sense missatge.

Colors: `main` en rosa (n), `develop` en blau (m), `feature/A` en lila (b) i `feature/B` en taronja (p).

El genera gen_diagrames_branques.py. Eixida: docs/apunts/05_estrategies/img/escena_*.html
"""
import gen_diagrames_branques as B
import gen_diagrames_avancat as AV

IMG = B.ROOT / "docs/apunts/05_estrategies/img"
tag, stem, edge_h, edge_down, edge_merge = B.tag, B.stem, B.edge_h, B.edge_down, B.edge_merge
EXTRA_CSS = []
W = 640


def nd(x, y, lane):
    return B.node(x, y, lane, "", "")


def etiqueta_de(s, x, y, nom, lane, passos=None, mou=None):
    """Etiqueta de branca damunt del commit (x, y), amb el seu pal. `mou` = {pas: (dx, 0)}."""
    s.add(tag(x, y - 36, nom, lane), vis=passos or "all", move=mou)
    for p in (passos or range(s.n + 1)):
        dx = (mou or {}).get(p, (0, 0))[0] if mou else 0
        s.add(stem(x + dx, y - 24, x + dx, y - B.HH - 2), vis={p})


def edge_up(child, px, end_y, lane):
    """Branca que ix cap amunt des d'un commit del pare, situat en una fila inferior."""
    cx, cy = child
    d = f"M{cx-B.HW},{cy} L{px+B.RAD},{cy} Q{px},{cy} {px},{cy+B.RAD} L{px},{end_y}"
    return f'<path class="edge e-{lane} toca" pathLength="100" d="{d}"/>'


def escena_main_develop():
    s = AV.escena("emd", 1, 200, "Branca principal i de desenvolupament")
    Y = 130
    xs = (110, 220, 330, 440, 550)
    for i, x in enumerate(xs):
        lane = "n" if i < 2 else "m"
        s.add((edge_h((x, Y), (xs[i - 1], Y), lane) if i else "") + nd(x, Y, lane))
    etiqueta_de(s, xs[1], Y, "main", "n")
    s.add(AV.etiqueta(xs[1] + 100, Y - 36, "v1.1.0"))
    s.add(stem(xs[1] + 22, Y - 36, xs[1] + 58, Y - 36))
    etiqueta_de(s, xs[4], Y, "develop", "m")
    return s


def escena_feature():
    s = AV.escena("eft", 1, 300, "Branques de funcionalitat")
    YB, YD, YA = 70, 160, 250
    d = (110, 220, 330, 440)
    for i, x in enumerate(d):
        s.add((edge_h((x, YD), (d[i - 1], YD), "m") if i else "") + nd(x, YD, "m"))
    fb = (440, 550, 660)
    # feature/B: ix del tercer commit de develop, cap amunt
    xb = (330 + 110, 330 + 220)
    s.add(edge_up((xb[0], YB), 330, YD - B.HH - B.GAP, "p") + nd(xb[0], YB, "p"))
    s.add(edge_h((xb[1], YB), (xb[0], YB), "p") + nd(xb[1], YB, "p"))
    # feature/A: ix del primer commit de develop, cap avall
    xa = (220, 330, 440)
    s.add(edge_down((xa[0], YA), 110, YD + B.HH + B.GAP, "b") + nd(xa[0], YA, "b"))
    for i in (1, 2):
        s.add(edge_h((xa[i], YA), (xa[i - 1], YA), "b") + nd(xa[i], YA, "b"))
    etiqueta_de(s, d[3], YD, "develop", "m")
    etiqueta_de(s, xb[1], YB, "feature/B", "p")
    etiqueta_de(s, xa[2], YA, "feature/A", "b")
    return s


def escena_merge_no_ff():
    s = AV.escena("enf", 2, 270, "git merge --no-ff crea un commit de fusió que manté la branca visible")
    YD, YF = 130, 220
    d = (70, 165, 260, 355)
    M = 545
    for i, x in enumerate(d):
        s.add((edge_h((x, YD), (d[i - 1], YD), "m") if i else "") + nd(x, YD, "m"))
    f = (260, 355, 450)
    s.add(edge_down((f[0], YF), d[1], YD + B.HH + B.GAP, "b") + nd(f[0], YF, "b"))
    for i in (1, 2):
        s.add(edge_h((f[i], YF), (f[i - 1], YF), "b") + nd(f[i], YF, "b"))
    s.add(edge_h((M, YD), (d[3], YD), "m") + nd(M, YD, "m"), vis={1})
    s.add(edge_merge((f[2], YF), (M, YD), "b"), vis={1})
    etiqueta_de(s, d[3], YD, "develop", "m", mou={1: (M - d[3], 0)})
    etiqueta_de(s, f[2], YF, "feature/A", "b")
    AV.notes(s, ("Estat inicial", "develop i feature/A han avançat per separat"),
             ("git merge --no-ff feature/A", "Es crea un commit de fusió en develop"))
    return s


SCENES = [escena_main_develop(), escena_feature(), escena_merge_no_ff()]


def write():
    IMG.mkdir(parents=True, exist_ok=True)
    for s in SCENES:
        (IMG / f"escena_{s.key}_{s.n}.html").write_text(s.figura(s.n), encoding="utf-8")
