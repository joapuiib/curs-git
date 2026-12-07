#!/usr/bin/env python3
"""Propostes de diagrama per a `git pull` (provisional, per triar-ne una).

El genera gen_diagrames_branques.py. Eixida: docs/apunts/03_remots/img/proposta_*.html
"""
import gen_diagrames_branques as B
import gen_diagrames_remots as RM

Scene, node, edge_h, stem, tag, tw = B.Scene, B.node, B.edge_h, B.stem, B.tag, B.tw
H0, H1 = "8d2f6a4", "5e3a1c9"
STEPS = [
    ("El remot ha avançat", "El repositori remot té un _commit_ que el local encara no coneix."),
    ("git fetch", "Es descarrega el _commit_ i `origin/main` avança. La branca `main` no canvia."),
    ("git merge", "`main` avança fins a `origin/main`. `git pull` fa aquest pas i l'anterior d'una vegada."),
]
EXTRA_CSS = [
    '@media screen and (max-width: 44.9375em) { .dg[data-esc^="p"] .dg-figura .dg-svg { width: 100%; margin-left: 0; } }',
    ".dg-a .half-r { fill: color-mix(in srgb, var(--c-feat) 9%, var(--dg-bg)); }",
    ".dg-a .half-l { fill: color-mix(in srgb, var(--c-main) 10%, var(--dg-bg)); }",
    ".dg-a .split { stroke: var(--dg-fg); stroke-width: 2.5; stroke-dasharray: 9 7; opacity: .45; }",
    ".dg-a .al-fons { fill: var(--dg-bg); }",
    ".dg-a .col { font-size: 13px; font-weight: 700; text-anchor: start; opacity: .6; }",
]


def fons(x, y, text):
    """Fons d'un rètol en monoespaiada, perquè la línia que separa les files no el travesse."""
    return f'<rect class="al-fons" x="{x-6}" y="{y-15}" width="{len(text)*7.9+12:.0f}" height="20" rx="4"/>'


def fletxa(x, y1, y2, text):
    return fons(x + 14, (y1 + y2) / 2 + 5, text) + RM.arrow(x, y1, y2, text)


# ---------------------------------------------------------------- B2: dues files
def proposta_b2(fletxes=False):
    """Amb `fletxes`, les files se separen més i l'ordre es mostra amb la fletxa de l'estil de franges."""
    top_l = 218 if fletxes else 192             # dalt de la fila local
    alt = top_l + (212 if fletxes else 186)     # amb fletxes, marge per a la barra de passos
    s = Scene("pf" if fletxes else "pe", STEPS, 640, alt, "git pull amb el remot i el local en dues files separades")
    C0, C1, YR, YL = 230, 380, 95, top_l + 96
    ty, hy, top = YL - 36, YL - 68, YL - 13
    wm, wo = tw("main"), tw("origin/main")
    xm = lambda c: c - 6 - wm / 2
    xo = lambda c: c + 6 + wo / 2
    s.add('<rect class="half-r" x="0" y="6" width="640" height="160" rx="10"/>'
          f'<rect class="half-l" x="0" y="{top_l}" width="640" height="160" rx="10"/>'
          f'<path class="split" d="M0,{(166+top_l)/2:.0f} L640,{(166+top_l)/2:.0f}"/>'
          '<text class="col" x="18" y="30">Repositori remot</text>'
          f'<text class="bu" x="18" y="47">origin · {RM.URL}</text>'
          f'<text class="col" x="18" y="{top_l+26}">Repositori local</text>')
    s.add(node(C0, YR, "m", "Commit inicial", H0, "below"))
    s.add(edge_h((C1, YR), (C0, YR), "m") + node(C1, YR, "m", "Menjar", H1, "below"))
    s.add(tag(C1, YR - 36, "main", "m") + stem(C1, YR - 24, C1, YR - 13))
    s.add(node(C0, YL, "m", "Commit inicial", H0, "below"))
    s.add(edge_h((C1, YL), (C0, YL), "m"), vis=(1, 2))
    # el commit viatja des de la fila del remot
    s.add(node(C1, YL, "m", "Menjar", H1, "below"), vis=(1, 2), move={0: (0, YR - YL), 1: (0, 0)})
    move = {0: (xm(C0) - C0, 0), 1: (0, 0), 2: (xm(C1) - C0, 0)}
    s.add(tag(C0, ty, "main", "m"), move=move)
    s.add(stem(xm(C0), ty + 12, C0, top), vis=(0,))
    s.add(stem(C0, ty + 12, C0, top), vis=(1,))
    s.add(stem(xm(C1), ty + 12, C1, top), vis=(2,))
    s.add(tag(C0, hy, "HEAD", "h") + stem(C0, hy + 12, C0, ty - 12), move=move)
    s.add(tag(xo(C0), ty, "origin/main", "o"), move={0: (0, 0), 1: (C1 - xo(C0), 0), 2: (xo(C1) - xo(C0), 0)})
    s.add(stem(xo(C0), ty + 12, C0, top), vis=(0,))
    s.add(stem(C1, ty + 12, C1, top), vis=(1,))
    s.add(stem(xo(C1), ty + 12, C1, top), vis=(2,))
    if fletxes:
        s.add(fletxa(C1, 170, top_l - 4, "git fetch"), vis=(1,))
        s.add(f'<text class="al" x="420" y="{top_l+26}">git merge origin/main</text>', vis=(2,))
        s.note(0, "El remot ha avançat", "El local no ho sap", 535, YR + 4)
        s.note(1, "origin/main avança", "main no s'ha mogut", 535, YL + 4)
        s.note(2, "main avança", "Fusió directa", 535, YL + 4)
    else:
        s.note(0, "El remot va un commit per davant", "El local no ho sap", 530, YR + 4)
        s.note(1, "git fetch", "El commit viatja al local", 535, YL + 4)
        s.note(2, "git merge origin/main", "main avança", 535, YL + 4)
    return s


SCENES = [proposta_b2(), proposta_b2(fletxes=True)]


def write():
    for sc in SCENES:
        (RM.IMG / f"proposta_{sc.key}.html").write_text(sc.figura(0), encoding="utf-8")
