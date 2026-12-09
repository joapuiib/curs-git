#!/usr/bin/env python3
"""Diagrames interactius del bloc de remots (estil «Rails»), amb el motor d'escenes de les branques.

Escenes: `rm` (afegir remot, publicar, sincronitzar i integrar), `rc` (clonar), `rd` (desenvolupament distribuït)
i `rx` (components, sense passos).
Eixida: docs/apunts/03_remots/img/escena_*.html. El CSS el genera gen_diagrames_branques.py.
Ús: python3 scripts/gen_diagrames_branques.py
"""
from html import escape

import gen_diagrames_branques as B

IMG = B.ROOT / "docs/apunts/03_remots/img"
Scene, node, edge_h, stem, tag, tw = B.Scene, B.node, B.edge_h, B.stem, B.tag, B.tw
HH = B.HH
URL = "git@github.com:joapuiib/git_remots.git"
W = 640
BX, BW, BH = 14, 612, 148
RY, LY = 8, 196                  # dalt de la franja remota i de la local
RBH = 156                        # la remota és més alta: du l'URL
RR, LR = RY + 100, LY + 92        # carrils (y dels commits)
H = LY + BH + RY                 # mateix marge davall que damunt
# les escenes amb HEAD, main i origin/main apilades necessiten una franja local més alta
BHP, LRP, HP = BH + 50, LR + 50, H + 50     # prou alta perquè la pila no toque el títol «Repositori local»
C0, C1 = 225, 350
ESTRET = {"rma": (0, 582), "rmp": (0, 582), "rmf": (0, 570), "rml": (0, 570)}   # (x, ample) del requadre
DESPL = {"rmf": 70, "rml": 70}      # píxels que s'acosta el dibuix a l'esquerra (les franges no es mouen)
NX_ESTRET = 425
HASH0, HASH1 = "8d2f6a4", "5e3a1c9"
CSS = [
    ".dg-a .band { fill: color-mix(in srgb, var(--c-main) 7%, var(--dg-bg)); stroke: color-mix(in srgb, var(--c-main) 40%, transparent); stroke-width: 1.5; }",
    ".dg-a .band-v { fill: none; stroke: color-mix(in srgb, var(--dg-fg) 35%, transparent); stroke-width: 1.5; stroke-dasharray: 5 4; }",
    ".dg-a .bt { font-size: 15px; font-weight: 700; text-anchor: start; }",
    ".dg-a .bu { font-size: 11.5px; font-family: var(--mono); text-anchor: start; opacity: .62; }",
    ".dg-a tspan.bu { font-size: 13px; font-weight: 400; opacity: 1; }",
    ".dg-a .bt tspan.bu { fill-opacity: .8; }",
    ".dg-a .cx { fill: var(--dg-bg); stroke: color-mix(in srgb, var(--c-main) 55%, transparent); stroke-width: 1.5; }",
    ".dg-a .cxt { font-size: 14px; font-weight: 700; text-anchor: middle; }",
    ".dg-a .bv { font-size: 14px; font-style: italic; opacity: .6; }",
    ".dg-a .lk { fill: none; stroke: color-mix(in srgb, var(--dg-fg) 45%, transparent); stroke-width: 2; stroke-dasharray: 5 4; }",
    ".dg-a .ar { fill: none; stroke: var(--c-feat); stroke-width: 3; stroke-linecap: round; }",
    ".dg-a .cxs { font-size: 12.5px; font-style: italic; text-anchor: middle; opacity: .65; }",
    ".dg-a .ah { fill: var(--c-feat); }",
    ".dg-a .al { font-size: 13px; font-weight: 700; font-family: var(--mono); fill: var(--c-feat); text-anchor: start; }",
    ".dg-a .tg.t-o { fill: var(--dg-bg); stroke: var(--c-main); stroke-width: 2; stroke-dasharray: 4 3; }",
    ".dg-a .tg.t-o + .tt { fill: var(--c-main); }",
    "@media screen and (max-width: 44.9375em) { .dg[data-esc^=\"r\"] .dg-figura .dg-svg { width: 100%; margin-left: 0; } }",
    ".dg-diapo .dg-svg .bt { font-size: 17px; } .dg-diapo .dg-svg .bu { font-size: 12.5px; } .dg-diapo .dg-svg tspan.bu { font-size: 14px; } .dg-diapo .dg-svg .al { font-size: 15px; }",
]


def capcalera(x, y, titol, sub, classe="col", ample=580):
    """Títol i subtítol d'un repositori en una sola línia, o en dues si no hi caben."""
    if len(titol) * 8.5 + len(f" · {sub}") * 7.9 <= ample:
        return f'<text class="{classe}" x="{x}" y="{y}">{titol}<tspan class="bu"> · {sub}</tspan></text>'
    return f'<text class="{classe}" x="{x}" y="{y}">{titol}</text><text class="bu" x="{x}" y="{y+17}">{sub}</text>'


def band(x, y, w, h, title, url=None):
    o = f'<rect class="band" x="{x}" y="{y}" width="{w}" height="{h}" rx="14"/>'
    if url:
        o += capcalera(x + 16, y + 24, escape(title), escape(url), "bt")
    else:
        o += f'<text class="bt" x="{x+16}" y="{y+24}">{escape(title)}</text>'
    return o


def arrow(x, y1, y2, label, side="right"):
    """Fletxa vertical entre les dues franges (y1 → y2) amb l'ordre al costat."""
    d = 1 if y2 > y1 else -1
    head = f'<path class="ah" d="M{x-7},{y2-d*11} L{x+7},{y2-d*11} L{x},{y2} Z"/>'
    line = f'<path class="ar" d="M{x},{y1} L{x},{y2-d*9}"/>'
    t = f'<text class="al" x="{x+14}" y="{(y1+y2)/2+5}">{escape(label)}</text>'
    return line + head + t


PAS = 30                                    # distància vertical entre etiquetes apilades
TIPUS = {"HEAD": "h", "main": "m", "origin/main": "o", "upstream/main": "o"}


def pila(s, y, estats):
    """Etiquetes del repositori local, apilades damunt del commit al qual apunten.

    `estats` és una llista amb un diccionari per estat: {x del commit: [noms de dalt a baix]}.
    """
    pos = {}                                # nom -> {estat: (x, y)}
    for m, columnes in enumerate(estats):
        pals = ""
        for x, noms in columnes.items():
            pals += stem(x, y - 24, x, y - 13)
            for j in range(len(noms) - 1):          # pal entre dues etiquetes (el de HEAD va amb ella)
                if noms[j] != "HEAD":
                    yt = y - 36 - (len(noms) - 1 - j) * PAS
                    pals += stem(x, yt + 12, x, yt + PAS - 12)
            for i, nom in enumerate(reversed(noms)):
                pos.setdefault(nom, {})[m] = (x, y - 36 - i * PAS)
        s.add(pals, vis=(m,))
    for nom, p in pos.items():
        x0, y0 = p[min(p)]
        o = tag(x0, y0, nom, TIPUS[nom])
        if nom == "HEAD":
            o += stem(x0, y0 + 12, x0, y0 + PAS - 12)
        move, ultim = {}, (0, 0)
        for m in range(len(estats)):
            if m in p:
                ultim = (p[m][0] - x0, p[m][1] - y0)
            move[m] = ultim
        s.add(o, vis=tuple(p), move=move)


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
            ["# el remot té nous canvis"], ["git fetch"], ["git pull"]]
    s = Scene("rm", steps, W, HP, "Diagrama d'un repositori local i un repositori remot: vincle, publicació, sincronització i integració")
    s.cmds = cmds
    # franges
    s.add(band(BX, LY, BW, BHP, "Repositori local"))
    s.add(band(BX, RY, BW, RBH, "Repositori remot", f"origin · {URL}"), vis=range(1, 6))
    # commits
    s.add(node(C0, LRP, "m", "Commit inicial", HASH0, "below"))
    s.add(edge_h((C1, LRP), (C0, LRP), "m") + node(C1, LRP, "m", "Menjar", HASH1, "below"), vis=(4, 5))
    s.add(node(C0, RR, "m", "Commit inicial", HASH0, "below"), vis=range(2, 6))
    s.add(edge_h((C1, RR), (C0, RR), "m") + node(C1, RR, "m", "Menjar", HASH1, "below"), vis=range(3, 6))
    # etiqueta main remota: es mou amb el commit nou
    s.add(tag(C0, RR - 36, "main", "m") + stem(C0, RR - 24, C0, RR - 13), vis=range(2, 6), move={3: (C1 - C0, 0)})
    # etiquetes locals, apilades damunt del commit
    dos, tres = ["HEAD", "main"], ["HEAD", "main", "origin/main"]
    pila(s, LRP, [{C0: dos}, {C0: dos}, {C0: tres}, {C0: tres}, {C0: dos, C1: ["origin/main"]}, {C1: tres}])
    # en integrar els canvis, HEAD i main avancen: queda l'estat anterior atenuat i una fletxa fins a on són ara
    yh, ym = LRP - 36 - PAS, LRP - 36
    x1, x2, y1, y2 = C0 + 38, C1 - 38, (yh + ym) / 2, (yh + ym) / 2 - PAS
    d = (x2 - x1) / 2
    B.fantasma(s, 5, [(C0, yh, "HEAD", "h"), (C0, ym, "main", "m")],
               [(C0, yh + 12, C0, ym - 12), (C0, ym + 12, C0, LRP - 13)],
               f'<path class="fletxa" d="M{x1},{y1} C{x1 + d},{y1} {x2 - d},{y2} {x2},{y2} {B.punta(x2, y2, 1, 0)}"/>')
    # fletxes de transferència
    gy1, gy2 = RY + RBH + 3, LY - 3
    # el vincle: discontínua perquè només s'anota on és el remot, no es transfereix res
    s.add(arrow(C0, gy2, gy1, "origin").replace('class="ar"', 'class="ar vincle" style="stroke-dasharray: 4 3"'), vis=(1,))
    s.add(arrow(C0, gy2, gy1, "git push origin main"), vis=(2,))
    s.add(arrow(C1, gy1, gy2, "git fetch origin"), vis=(4,))
    s.add(f'<text class="al" style="text-anchor: middle" x="{C1}" y="{(gy1+gy2)/2+5}">'
          'git fetch origin + git merge origin/main</text>', vis=(5,))
    # notes
    nx = 505
    ne = NX_ESTRET            # les notes dels dos primers diagrames, més a prop del dibuix (són més estrets)
    s.note(0, "Només hi ha el local", "Encara no coneix cap remot", ne, LRP + 4)
    s.note(1, "git remote add origin URL", "origin fa referència al\nrepositori remot especificat", ne, RR + 4)
    s.note(2, "La branca main s'ha publicat\nen el remot", "", ne, RR - 4)
    s.note(2, "origin/main fa referència a\nla branca main remota", "", ne, LRP - 40)   # al costat de l'etiqueta
    s.note(3, "El remot ha avançat un commit", "El local no ho sap encara", 495, RR + 4)
    s.note(4, "origin/main avança", "main no s'ha mogut", nx, LRP + 4)
    s.note(5, "Incorpora els canvis\nd'origin/main", "En aquest cas, mitjançant\nuna fusió directa", nx, LRP - 24)
    return s


# ============================================================================ pull amb branques divergents
def escena_pull_divergent():
    Y, C0X, M1X, MGX, Y2 = 125, 165, 295, 435, 235
    TAGY, HEADY = Y - 58, Y - 92
    BAIX = Y2 - 34 - TAGY                    # baixada de main i HEAD fins al carril d'origin/main
    steps = [
        ("Les branques han divergit", "`main` i `origin/main` tenen cadascuna un _commit_ que l'altra no té."),
        ("Fusió amb un commit de fusió", "`git pull --no-ff` crea un _commit_ de fusió amb dos pares."),
        ("Canvi de base", "`git pull --rebase` torna a aplicar el _commit_ local després d'`origin/main`."),
    ]
    s = Scene("rp", steps, W, 293, "Diagrama de git pull amb branques divergents: commit de fusió o canvi de base")
    s.cmds = [["git fetch"], ["git pull --no-ff"], ["git pull --rebase"]]
    top = Y - HH - 2
    s.add(node(C0X, Y, "m", "Menjar", "b460858", "left"))
    s.add(edge_h((M1X, Y), (C0X, Y), "m") + node(M1X, Y, "m", "Beguda", "5894304", "below"), dim={2})
    s.add(B.edge_down((M1X, Y2), C0X, Y + HH + B.GAP, "p") + node(M1X, Y2, "p", "Més menjar", "735c088", "below"))
    # commit de fusió
    s.add(edge_h((MGX, Y), (M1X, Y), "m") + B.edge_merge((M1X, Y2), (MGX, Y), "p")
          + node(MGX, Y, "m", "Merge", "7ce09db", "right"), vis={1})
    # commit tornat a aplicar
    s.add(edge_h((MGX, Y2), (M1X, Y2), "m") + node(MGX, Y2, "m", "Beguda", "f8377ad", "below"), vis={2})
    # etiquetes
    mou = {1: (MGX - M1X, 0), 2: (MGX - M1X, BAIX)}
    s.add(tag(M1X, TAGY, "main", "m"), move=mou)
    s.add(stem(M1X, TAGY + 13, M1X, top), vis={0})
    s.add(stem(MGX, TAGY + 13, MGX, top), vis={1})
    s.add(stem(MGX, Y2 - 21, MGX, Y2 - 13), vis={2})
    s.add(tag(M1X, HEADY, "HEAD", "h") + stem(M1X, HEADY + 13, M1X, TAGY - 13), move=mou)
    s.add(tag(M1X, Y2 - 34, "origin/main", "o") + stem(M1X, Y2 - 21, M1X, Y2 - 13))
    # HEAD i main avancen: queda l'estat anterior atenuat, amb una fletxa fins a on són ara
    ym = (HEADY + TAGY) / 2
    ghost = [(M1X, HEADY, "HEAD", "h"), (M1X, TAGY, "main", "m")]
    pals = [(M1X, HEADY + 13, M1X, TAGY - 13), (M1X, TAGY + 13, M1X, top)]
    xa, xb = M1X + 38, MGX - 38
    B.fantasma(s, 1, ghost, pals, B.fletxa_h(xa, xb, ym))
    xv, r, yb = xb - 22, 10, ym + BAIX          # recorregut amb angles rectes arrodonits, com el del rebase de les branques
    B.fantasma(s, 2, ghost, pals,
               f'<path class="fletxa" d="M{xa},{ym} H{xv - r} Q{xv},{ym} {xv},{ym + r} V{yb - r} Q{xv},{yb} {xv + r},{yb} '
               f'H{xb} {B.punta(xb, yb, 1, 0)}"/>')
    # notes a la dreta i a sota de les etiquetes (no hi ha lloc a dalt, on es mou HEAD)
    nx = 530
    s.note(0, "Les branques han divergit", "No es pot fer una fusió directa", nx, 185)
    s.note(1, "git pull --no-ff", "S'incorpora amb un commit de fusió", nx + 10, 185)
    s.note(2, "git pull --rebase", "S'incorpora amb un canvi de base", nx, 100)   # a la dreta, per damunt de HEAD i main, que han baixat
    return s


# ============================================================================ desenvolupament distribuït
def caixa(x, y, titol, angles):
    return (f'<rect class="cx" x="{x}" y="{y}" width="184" height="60" rx="10"/>'
            f'<text class="cxt" x="{x+92}" y="{y+26}">{titol}</text><text class="cxs" x="{x+92}" y="{y+45}">{angles}</text>')


def entorn_local(y):
    """Franja de l'entorn local amb les tres àrees."""
    o = band(BX, y, BW, 112, "Local · entorn de desenvolupament")
    for x, titol, angles in ((30, "Directori de treball", "Working directory"),
                             (228, "Àrea de preparació", "Staging area"),
                             (426, "Repositori local", "Local repository")):
        o += caixa(x, y + 38, titol, angles)
    return o


def estatic(s):
    """Esquema sense passos: (fragment per als apunts, fragment per a les transparències)."""
    apunts = (f'<div class="dg-conj"><div class="dg dg-a" data-esc="{s.key}" data-pas="0">'
              f'<div class="dg-figura">{s.svg()}</div></div></div>\n')
    diapo = (f'<div class="dg dg-a dg-diapo" data-esc="{s.key}" data-pas="0" style="--dg-w: 66%">'
             f'<div class="dg-figura">{s.svg()}</div></div>\n')
    return B.R.pref(apunts), B.R.pref(diapo)


_RM = escena_remot()
# cada secció dels apunts: (clau, estats de l'escena principal, alçada)
VISTES = [("rma", (0, 1)), ("rmp", (1, 2)), ("rmf", (3, 4)), ("rml", (3, 4, 5))]
_PASSOS = [_RM.vista(k, e, HP, 66, False) for k, e in VISTES]
SCENES = _PASSOS

# en la secció de publicació, el primer pas explica què falta al remot, no com s'ha vinculat
_rmp = _PASSOS[1]
_rmp.els = [e for e in _rmp.els if not (e["vis"] == {1} and (e["nota"] or "vincle" in e["svg"]))]
_rmp.note(1, "El remot no té els canvis locals", "main només està en local", NX_ESTRET, RR + 4)
_rmp.steps[0] = ("El remot no té els canvis locals",
                 "`origin` està vinculat, però encara està buit: el _commit_ de `main` només existeix en local.")
_rmp.cmds[0] = ["# el remot encara és buit"]
_RP = escena_pull_divergent()
_PASSOS += [_RP.vista("rnf", (0, 1)), _RP.vista("rrb", (0, 2))]
for _s in _PASSOS:
    _s.diapo_w = 66
    _s.crop = (0, 0, W, _s.h)
# els diagrames que només tenen notes a la dreta del dibuix, més estrets: sense l'espai buit del mig
for _s in _PASSOS:
    if _s.key in ESTRET:
        # còpies dels elements: les altres vistes de l'escena els comparteixen i no s'han d'estrènyer
        _dx, _ample = DESPL.get(_s.key, 0), ESTRET[_s.key][1]
        _els = []
        for _e in _s.els:
            _svg = _e["svg"]
            if _svg.startswith('<rect class="band"'):
                _svg = _svg.replace(f'width="{BW}"', f'width="{BW - (W - _ample)}"')
            elif _dx:
                _svg = f'<g transform="translate({-_dx},0)">{_svg}</g>'
            _els.append(dict(_e, svg=_svg))
        _s.els = _els
        _s.finestra = ESTRET[_s.key]
        _s.crop = (0, 0, ESTRET[_s.key][1], _s.h)
FIGS = {"rma": 1, "rmp": 1, "rmf": 1, "rml": 2, "rnf": 1, "rrb": 1}  # pas que mostren els apunts
EXTRA_CSS = CSS


def write():
    for sc in _PASSOS:
        p = FIGS[sc.key]
        (IMG / f"escena_{sc.key}_{p}.html").write_text(sc.figura(p), encoding="utf-8")
        (IMG / f"escena_{sc.key}_diapo.html").write_text(sc.diapo(), encoding="utf-8")
