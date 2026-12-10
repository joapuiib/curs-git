#!/usr/bin/env python3
"""Genera el diagrama interactiu de `git rebase` (apunts i transparències).

Eixida: docs/stylesheets/diagrama.css, docs/apunts/02_branques/img/rebase.html i
docs/apunts/02_branques/img/rebase_diapo_{0..4}.html. Ús: python3 scripts/gen_diagrama_rebase.py
"""
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
W, H = 720, 372
VBX, VBW = 26, 574
VBY = 8
MAIN_Y, ORIG_Y = 112, 282
X = dict(dots=70, merge=190, beg=330, new=470, orig=330)
TAGY = 58           # etiquetes damunt la lane principal
TAGY2 = 234         # etiquetes damunt la lane de paella
HEADY2 = TAGY2 - 34  # HEAD damunt de «paella»
HEADY1 = TAGY - 34
DET_Y = MAIN_Y + 54  # HEAD detached, sota el commit

HASH = dict(dots="…", merge="3f9c1e2", beg="b7d4a90", orig="c41e8f6", new="9e07b3d")
MSG = dict(dots="", merge="Merge", beg="Beguda desdejuni", orig="Menjar paella", new="Menjar paella")

STEPS = [
    ("1", "Identificar", "Identificar els commits a aplicar",
     "Git busca l'__avantpassat comú__ de `paella` i `main` i selecciona els _commits_ de `paella` "
     "posteriors a ell. Aquests són els que s'han d'aplicar sobre la nova base; ací, només "
     "`Menjar paella`."),
    ("2", "Moure HEAD", "El HEAD es mou a la nova base",
     "El `HEAD` passa a apuntar directament al _commit_ de `main`. Durant el canvi de base "
     "el repositori queda en estat `REBASING` i `HEAD` ja no apunta a la branca `paella`."),
    ("3", "Aplicar", "S'apliquen els commits sobre la nova base",
     "Cada _commit_ es copia damunt de la nova base, en ordre. La còpia té el __mateix contingut__ "
     "però un __identificador diferent__ (`9e07b3d` en lloc de `c41e8f6`), perquè el seu pare ha canviat."),
    ("4", "Moure la branca", "La branca s'actualitza",
     "La branca `paella` passa a apuntar a l'últim _commit_ aplicat i `HEAD` torna a apuntar a la "
     "branca. Els _commits_ originals queden __orfes__: la història de `paella` ha canviat."),
    ("5", "Fusionar", "S'integra la branca en main",
     "Amb `git checkout main` i `git merge --ff-only paella`, la branca pot ser __fusionada directament__ "
     "(_fast-forward_): `main` avança fins al _commit_ de `paella` i la història queda __lineal__."),
]
INICI = ("Abans del canvi de base",
         "Les branques `main` i `paella` han divergit a partir de l'avantpassat comú. "
         "Executem `git rebase main` des de `paella`. Selecciona un pas per veure què fa Git.")


def md(t):
    t = escape(t)
    t = re.sub(r"__(.+?)__", r"<strong>\1</strong>", t)
    t = re.sub(r"`(.+?)`", r"<code>\1</code>", t)
    return re.sub(r"(?<![\w])_(.+?)_(?![\w])", r"<em>\1</em>", t)


# noms de branques, referències i ordres: a les notes dels diagrames van en monoespaiada
NOMS = re.compile(r"(?<![\w/])(git (?:pull|push|fetch|merge)|upstream/main|origin/main|origin|HEAD|main|menjar|beguda|neteja|paella)(?![\w/])")


def amb_codi(text):
    return NOMS.sub(r'<tspan class="codi">\1</tspan>', text)


class Style:
    """Cada estil defineix com es dibuixen nodes, etiquetes i arestes. Geometria compartida."""
    key = "a"
    hw = hh = 11      # semi-mides del node
    arrows = False
    off = 0
    gap = 7

    def chrome(self):
        return ""

    def tagw(self, t):
        return 60

    NOTES = {
        "1": ("git rebase main paella", "Es mou paella sobre main"),
        "2": ("HEAD apunta ara a main", "El canvi de base està en curs"),
        "3": ("S'ha copiat el commit sobre main", "Mateix contingut, hash nou: 9e07b3d"),
        "4": ("paella apunta al commit nou", "La història de «paella» ha canviat"),
        "5": ("git checkout main", "git merge --ff-only paella", "La branca pot ser fusionada directament"),
    }

    def final_note(self):
        """Nota de cada pas: les ordres o el títol en verd i l'última línia, la explicació, en gris."""
        o = []
        for n, linies in self.NOTES.items():
            # una línia que és una ordre sencera va tota en monoespaiada
            linies = [f'<tspan class="codi">{escape(l)}</tspan>' if l.startswith("git ") else amb_codi(l) for l in linies]
            y = 262 if n == "4" else 198      # en el pas 4 les etiquetes atenuades ocupen el lloc de la nota
            text = "".join(f'<text class="{"n2" if k == len(linies) - 1 else f"n1 n1-{n}"}" x="{X["new"]}" y="{y + 19 * k}">{l}</text>'
                           for k, l in enumerate(linies))
            o.append(f'<g class="el pas{n} nt">{text}</g>')
        return "".join(o)

    def fantasmes(self):
        """Pas 4: HEAD i paella com eren abans (vora discontínua i pals clars) i una fletxa fins a on són ara."""
        x, w = X["orig"], self.tagw
        hw_, pw = w("HEAD"), w("paella")
        vell = (f'<g class="fant">{self.tag(x, HEADY2, "HEAD", "h")}{self.tag(x, TAGY2, "paella", "p")}'
                f'{self.stem(x, HEADY2 + 13, TAGY2 - 13)}{self.stem(x, TAGY2 + 13, ORIG_Y - self.hh - 2)}</g>')
        x1, y1 = x + max(hw_, pw) / 2 + 6, (HEADY2 + TAGY2) / 2
        x2, y2 = X["new"] - max(hw_, pw) / 2 - 8, (HEADY1 + TAGY) / 2
        xv, r = x2 - 24, 12                # tram vertical just abans de les etiquetes noves, amb els angles arrodonits
        fl = (f'<path class="fletxa" d="M{x1:.1f},{y1:.1f} H{xv - r:.1f} Q{xv:.1f},{y1:.1f} {xv:.1f},{y1 - r:.1f} '
              f'V{y2 + r:.1f} Q{xv:.1f},{y2:.1f} {xv + r:.1f},{y2:.1f} H{x2:.1f} {punta(x2, y2, 1, 0)}"/>')
        return f'<g class="el pas4">{vell}{fl}</g>'

    def hstem(self, k):
        x = X[k]
        w = self.tagw("HEAD")
        cx = x + self.hw + 12 + w / 2
        return (f'<path class="stem" d="M{x+self.hw+3},{MAIN_Y} L{cx-w/2},{MAIN_Y}"/>' + self.tag(cx, MAIN_Y, "HEAD", "h"))

    def diag(self, x1, y1, x2, y2):
        return f'<path class="stem" d="M{x1},{y1} L{x2},{y2}"/>'

    def node(self, k, lane, cls=""):
        raise NotImplementedError

    def tag(self, x, y, text, kind):
        raise NotImplementedError

    def stem(self, x, y1, y2):
        return f'<path class="stem" d="M{x},{y1} L{x},{y2}"/>'

    def edge(self, child, parent, lane, elbow=False):
        (cx, cy), (px, py) = child, parent
        m = f'marker-end="url(#{self.key}-arr)"' if self.arrows else ""
        if not elbow:
            d = f"M{cx-self.hw},{cy} L{px+self.hw+self.gap},{py}"
        else:
            r = 18
            d = (f"M{cx-self.hw},{cy} L{px+r},{cy} Q{px},{cy} {px},{cy-r} "
                 f"L{px},{py+self.hh+self.gap}")
        return f'<path class="edge e-{lane}" d="{d}" {m}/>'

    def defs(self):
        return (f'<defs><marker id="{self.key}-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" '
                f'markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="punta"/>'
                f'</marker></defs>')

    def extra_bg(self):
        return ""

    def svg(self):
        x = X
        P = lambda k, y: (x[k], y)
        o = [f'<svg class="dg-svg" viewBox="{VBX} {VBY} {VBW} {H+self.off-VBY-18}" role="img" aria-label="Diagrama del canvi de '
             f'base (rebase) de la branca paella sobre main" xmlns="http://www.w3.org/2000/svg">',
             self.defs(), self.chrome(), f'<g transform="translate(0,{self.off})">', self.extra_bg()]
        o += [self.edge(P("merge", MAIN_Y), P("dots", MAIN_Y), "m"),
              self.edge(P("beg", MAIN_Y), P("merge", MAIN_Y), "m")]
        o += [self.node("dots", "m"), self.node("merge", "m"), self.node("beg", "m")]
        # tags de main: pegades al voltant del commit, amb els pals simètrics
        w1, w2 = self.tagw("desdejuni"), self.tagw("main")
        c1, c2 = x["beg"] - 6 - w1 / 2, x["beg"] + 6 + w2 / 2
        top = MAIN_Y - self.hh - 2
        o += [self.diag(x["beg"] - 28, TAGY + 12, x["beg"], top), self.tag(c1, TAGY, "desdejuni", "d"),
              f'<g class="main-st">{self.diag(x["beg"] + 28, TAGY + 12, x["beg"], top)}</g>',
              f'<g class="main-t">{self.tag(c2, TAGY, "main", "m")}</g>',
              f'<g class="el pas5">{self.diag(X["new"] + 28, TAGY + 12, X["new"], top)}'
              f'{self.diag(X["new"] - 28, TAGY + 12, X["new"], top)}</g>']
        # pas 1
        o.append(f'<g class="el pas1">{self.ancestor()}</g>')
        # original
        o.append(f'<g class="orig">{self.edge(P("orig", ORIG_Y), P("merge", MAIN_Y), "p", True)}'
                 f'{self.node("orig", "p", "marca")}</g>')
        o.append(f'<g class="el pas1">{self.to_apply()}</g>')
        # HEAD: una sola etiqueta que es mou; només els pals que la lliguen apareixen i desapareixen
        w = self.tagw("HEAD")
        def lateral(k):
            cx = x[k] + self.hw + 12 + w / 2
            return f'<path class="stem" d="M{x[k]+self.hw+3},{MAIN_Y} L{cx-w/2},{MAIN_Y}"/>'
        o.append(f'<g class="el head-a">{self.stem(x["orig"], HEADY2 + 13, TAGY2 - 13)}</g>')
        o.append(f'<g class="paella">{self.tag(x["orig"], TAGY2, "paella", "p")}</g>')
        o.append(f'<g class="el paella-a">{self.stem(x["orig"], TAGY2 + 13, ORIG_Y - self.hh - 2)}</g>')
        o.append(f'<g class="el head-b">{lateral("beg")}</g>')
        # nou
        o.append(f'<g class="nou">{self.edge(P("new", MAIN_Y), P("beg", MAIN_Y), "p")}{self.node("new", "p")}</g>')
        o.append(f'<g class="el head-c">{lateral("new")}</g>')
        o.append(f'<g class="el head-d">{self.stem(x["new"], HEADY1 + 13, TAGY - 13)}</g>')
        o.append(f'<g class="el head-e">{self.stem(x["new"] + 6 + self.tagw("main") / 2, HEADY1 + 13, TAGY - 13)}</g>')
        o.append(f'<g class="el paella-d">{self.stem(x["new"], TAGY + 13, MAIN_Y - self.hh - 2)}</g>')
        o.append(f'<g class="head-t">{self.tag(x["orig"], HEADY2, "HEAD", "h")}</g>')
        o.append(self.fantasmes())
        o.append(self.final_note())
        o.append("</g></svg>")
        return "".join(o)

    def to_apply(self):
        return (f'<text class="nota" x="{X["orig"]+self.hw+16}" y="{ORIG_Y+5}" style="text-anchor:start">'
                f'Commit a aplicar</text>')


def punta(x, y, dx, dy):
    """Punta de fletxa (dos traços) que acaba en (x, y) i apunta en la direcció (dx, dy)."""
    n = (dx * dx + dy * dy) ** .5
    dx, dy = dx / n, dy / n
    a, b = 6.5, 4.2
    return (f"M{x - a*dx - b*dy:.1f},{y - a*dy + b*dx:.1f} L{x:.1f},{y:.1f} "
            f"L{x - a*dx + b*dy:.1f},{y - a*dy - b*dx:.1f}")


def hh_pad(s):
    return s.hh + 48




def esc(t):
    return escape(t)


# ================================================================ A · Rails (estil original)
class A(Style):
    key = "a"
    hw = hh = 11

    def node(self, k, lane, cls=""):
        x = X[k]; y = ORIG_Y if k == "orig" else MAIN_Y
        if k == "dots":
            return "".join(f'<circle class="pt n-{lane}" cx="{x-d}" cy="{y}" r="3.6" opacity="{o}"/>'
                           for d, o in ((28, .35), (14, .65), (0, 1)))
        left = k == "merge"
        ax, an = (x - 16, "end") if left else (x, "middle")
        txt = (f'<text class="msg" x="{ax}" y="{y+32}" style="text-anchor:{an}">{MSG[k]}</text>'
               f'<text class="hash" x="{ax}" y="{y+47}" style="text-anchor:{an}">{HASH[k]}</text>')
        return (f'<g class="{cls}"><circle class="halo" cx="{x}" cy="{y}" r="19"/>'
                f'<circle class="nd n-{lane}" cx="{x}" cy="{y}" r="{self.hw}"/>{txt}</g>')

    def tag(self, x, y, text, kind):
        w = self.tagw(text)
        return (f'<g><rect class="tg t-{kind}" x="{x-w/2:.1f}" y="{y-12}" width="{w:.1f}" height="24" rx="12"/>'
                f'<text class="tt" x="{x}" y="{y+4.5}">{text}</text></g>')

    # amplades de Roboto Bold (per 1000 em) per ajustar el farciment de les etiquetes
    _W = dict(a=543, b=560, c=520, d=562, e=534, f=349, g=562, h=553, i=262, j=262, k=530, l=262, m=852,
              n=553, o=566, p=562, q=562, r=351, s=507, t=337, u=553, v=497, w=748, x=497, y=495, z=487,
              H=702, E=551, A=649, D=645, P=600, D_=645)

    def tagw(self, t):
        return sum(self._W.get(c, 560) for c in t) / 1000 * 13 + 30

    def ancestor(self):
        return (f'<circle class="anell" cx="{X["merge"]}" cy="{MAIN_Y}" r="21"/>'
                f'<text class="nota" x="{X["merge"]-16}" y="{ORIG_Y-60}" style="text-anchor:end">Avantpassat comú</text>')


STYLES = {"a": A()}
TITLES = {"a": "A · Rails — línies de branca gruixudes i etiquetes de color"}

CSS_STATE = """
.dg-svg .el { opacity: 0; }
.dg-svg .el, .dg-svg .orig, .dg-svg .nou, .dg-svg .paella, .dg-svg .marca * {
    transition: opacity .15s, transform .6s cubic-bezier(.4, 0, .2, 1), fill .4s, stroke .4s, r .4s;
}
/* el que ja hi era es mou primer, després apareix el nou i al final la nota */
.dg[data-pas="1"] .pas1, .dg[data-pas="2"] .pas2, .dg[data-pas="3"] .pas3, .dg[data-pas="4"] .pas4, .dg[data-pas="5"] .pas5,
.dg[data-pas="0"] .head-a, .dg[data-pas="1"] .head-a, .dg[data-pas="2"] .head-b, .dg[data-pas="3"] .head-c,
.dg[data-pas="4"] .head-d, .dg[data-pas="5"] .head-e,
.dg[data-pas="0"] .paella-a, .dg[data-pas="1"] .paella-a, .dg[data-pas="2"] .paella-a, .dg[data-pas="3"] .paella-a,
.dg[data-pas="4"] .paella-d {
    transition: opacity .35s ease .3s, transform .6s cubic-bezier(.4, 0, .2, 1);
}
/* els pals esperen que l'etiqueta haja arribat: .6s, o .9s en la de main */
.dg[data-pas="0"] .head-a, .dg[data-pas="1"] .head-a, .dg[data-pas="2"] .head-b, .dg[data-pas="3"] .head-c,
.dg[data-pas="4"] .head-d, .dg[data-pas="5"] .head-e,
.dg[data-pas="0"] .paella-a, .dg[data-pas="1"] .paella-a, .dg[data-pas="2"] .paella-a, .dg[data-pas="3"] .paella-a,
.dg[data-pas="4"] .paella-d { transition-delay: .6s, 0s; }
.dg[data-pas="5"] .pas5:not(.nt), .dg[data-pas="5"] .head-e { transition-delay: .9s, 0s; }
.dg[data-pas="2"] .pas2.nt, .dg[data-pas="3"] .pas3.nt, .dg[data-pas="4"] .pas4.nt, .dg[data-pas="5"] .pas5.nt {
    transition-delay: .6s, 0s;
}
.dg[data-pas="1"] .pas1, .dg[data-pas="2"] .pas2, .dg[data-pas="3"] .pas3, .dg[data-pas="4"] .pas4,
.dg[data-pas="5"] .pas5 { opacity: 1; }
.dg[data-pas="0"] .head-a, .dg[data-pas="1"] .head-a { opacity: 1; }
.dg[data-pas="2"] .head-b { opacity: 1; }
.dg[data-pas="3"] .head-c { opacity: 1; }
.dg[data-pas="4"] .head-d, .dg[data-pas="5"] .head-e { opacity: 1; }
/* com amb HEAD: l'etiqueta paella es mou i el pal desapareix i torna a aparéixer en el lloc nou */
.dg[data-pas="0"] .paella-a, .dg[data-pas="1"] .paella-a, .dg[data-pas="2"] .paella-a, .dg[data-pas="3"] .paella-a,
.dg[data-pas="4"] .paella-d { opacity: 1; }
.dg-svg .nou { opacity: 0; transform: translate(-140px, 170px); }
.dg[data-pas="3"] .nou, .dg[data-pas="4"] .nou, .dg[data-pas="5"] .nou { opacity: 1; transform: none; }
.dg[data-pas="4"] .paella { transform: translate(140px, -176px); }
.dg[data-pas="4"] .orig, .dg[data-pas="5"] .orig { opacity: .38; }
.dg[data-pas="4"] .orig .edge, .dg[data-pas="5"] .orig .edge { stroke-dasharray: 5 5; }
.dg[data-pas="4"] .pas4 { opacity: 1; }
.dg-svg .main-t, .dg-svg .main-st { transition: opacity .5s, transform .9s ease-in-out; }
.dg-svg .nou *, .dg-svg .paella * { transition: fill .5s, stroke .5s; }
.dg[data-pas="5"] .paella { transform: translate(DXPpx, -176px); }
.dg[data-pas="5"] .main-st { opacity: 0; }
.dg[data-pas="5"] .main-t { transform: translate(DXMpx, 0); }
.dg-svg .head-t { transition: transform .6s cubic-bezier(.4, 0, .2, 1); }
.dg[data-pas="2"] .head-t { transform: translate(HT2); }
.dg[data-pas="3"] .head-t { transform: translate(HT3); }
.dg[data-pas="4"] .head-t { transform: translate(HT4); }
.dg[data-pas="5"] .head-t { transform: translate(HT5); }
/* en tornar del pas 5, el pal de main espera l'etiqueta */
.dg:not([data-pas="5"]) .main-st { transition-delay: .9s, 0s; }
.dg[data-pas="5"] .nou .nd { fill: var(--c-main); }
.dg[data-pas="5"] .nou .edge { stroke: var(--c-main); }
.dg[data-pas="5"] .paella .tg { fill: var(--c-main-t); }
.dg-svg text { text-anchor: middle; fill: var(--dg-fg); }
.dg-svg .nota { font-size: 13px; font-weight: 700; fill: var(--dg-f1); }
.dg-svg .anell { fill: none; stroke: var(--dg-f1); stroke-width: 2.5; }
.dg-svg .stem { stroke: var(--dg-line); stroke-width: 1.5; fill: none; }
.dg-svg .punta { fill: var(--dg-muted); }
"""



COMMON = """
.dg-svg text { font-family: var(--sans); }
.dg-svg .punta { fill: var(--dg-muted); }
.dg-svg .stem { fill: none; stroke: var(--dg-line); stroke-width: 1.6; }
.dg-svg .fletxa { fill: none; stroke: var(--dg-muted); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.dg-a .fant .tg { fill: none; stroke-width: 1.5; stroke-dasharray: 4 3; }
.dg-a .fant .t-h { stroke: var(--c-head); } .dg-a .fant .t-m { stroke: var(--c-main-t); } .dg-a .fant .t-p { stroke: var(--c-feat-t); }
.dg-a .fant .tg.t-h + .tt { fill: var(--c-head); } .dg-a .fant .tg.t-m + .tt { fill: var(--c-main-t); } .dg-a .fant .tg.t-p + .tt { fill: var(--c-feat-t); }
.dg-a .fant .stem { stroke-dasharray: 3 3; opacity: .55; }
.dg-a .fant .tg, .dg-a .fant .tt { opacity: .5; }
.dg-svg .n1 { font-size: 13.5px; font-weight: 700; }
.dg-svg .n1-1 { fill: var(--dg-f2); } .dg-svg .n1-2 { fill: var(--dg-f2); } .dg-svg .n1-3 { fill: var(--dg-f3); } .dg-svg .n1-4 { fill: var(--dg-f4); } .dg-svg .n1-5 { fill: var(--dg-f5); }
.dg-svg .n2 { font-size: 12px; fill: var(--dg-muted); }
.dg-a .edge { fill: none; stroke-width: 4.5; stroke-linecap: round; }
.dg-a .e-m { stroke: var(--c-main); } .dg-a .e-p { stroke: var(--c-feat); }
.dg-a .nd { stroke: var(--dg-bg); stroke-width: 3.5; }
.dg-a .n-m { fill: var(--c-main); } .dg-a .n-p { fill: var(--c-feat); }
.dg-a .halo { fill: none; stroke: var(--c-hl); stroke-width: 0; opacity: 0; }
.dg-a[data-pas="1"] .marca .halo { stroke-width: 3.5; opacity: 1; }
.dg-a .msg { font-size: 13px; font-weight: 600; }
.dg-a .hash { font-size: 11.5px; font-family: var(--mono); fill: var(--dg-fg); opacity: .62; }
.dg-a .tg { stroke: none; }
.dg-a .t-m, .dg-a .t-d { fill: var(--c-main-t); } .dg-a .t-p { fill: var(--c-feat-t); } .dg-a .t-h { fill: var(--c-head); }
.dg-a .tt { font-size: 13px; font-weight: 700; fill: var(--c-tt); }
.dg-a .tg.t-h + .tt { fill: #fff; }
@media screen { .dg-print { display: none; } }
.dg-interactiu.dg-diapo { max-width: none; margin: 0; font-size: 1rem; }
.dg-diapo .dg-figura { border: 0; border-radius: 0; }
.dg-diapo .dg-svg { width: 58%; margin-inline: auto; }
.dg-diapo .dg-fs { display: none; }
.dg-diapo .dg-frag { display: block; height: 0; overflow: hidden; }
.dg-interactiu.dg-diapo .dg-panell { display: grid; margin-top: .6em; font-size: 2.4rem; text-align: center; }
.dg-diapo .dg-panell { border: 0; background: none; padding: 0; box-shadow: none; }
.dg-diapo .dg-text { text-align: center; border: 0; }
.dg-diapo .dg-nav { font-size: 1.5rem; }
html.print-pdf .dg-diapo .dg-nav, html.print-pdf .dg-diapo .dg-fs { display: none; }
html.print-pdf .dg-diapo .dg-svg * { transition: none !important; }
.dg-diapo .dg-text > p:not(.dg-titol) { display: none; }
.dg-diapo .dg-text .dg-titol { justify-content: center; font-size: 1em; margin: 0; }
.dg-diapo .dg-text .dg-num { display: none; }
.dg-interactiu { max-width: 780px; margin-inline: auto; }
.dg-interactiu .dg-figura { position: relative; }
.dg-interactiu .dg-panell { display: none; }
.dg-fs { position: absolute; top: .7em; right: .7em; width: 2em; height: 2em; padding: 0; display: flex; align-items: center;
    justify-content: center; border: 1px solid var(--dg-soft); border-radius: 50%; cursor: pointer; color: var(--dg-fg);
    background: color-mix(in srgb, var(--dg-bg) 88%, transparent); }
.dg-fs:hover { border-color: var(--dg-muted); }
.dg-fs:focus-visible { outline: 2px solid var(--md-primary-fg-color); outline-offset: 2px; }
.dg-fs .ic-min { display: none; }
.dg-interactiu:fullscreen { max-width: none; margin: 0; padding: 2.2vh 3vw; box-sizing: border-box; background: var(--dg-bg);
    display: flex; flex-direction: column; justify-content: center; gap: 1.4rem; font-size: 1.05rem; overflow: auto; }
.dg-interactiu:fullscreen .dg-figura { flex: 0 1 auto; min-height: 0; }
.dg-interactiu:fullscreen .dg-svg { height: 66vh; }
.dg-interactiu:fullscreen .dg-panell { display: grid; width: 100%; max-width: 1100px; margin: 0 auto; box-sizing: border-box; font-size: 1.1em; }
.dg-interactiu:fullscreen .dg-fs .ic-max { display: none; }
.dg-interactiu:fullscreen .dg-fs .ic-min { display: block; }
@media print { .dg-fs { display: none; } }
.dg-nav { position: absolute; right: .7em; bottom: .7em; display: flex; gap: .2em; padding: .2em;
    border: 1px solid var(--dg-soft); border-radius: 2em;
    background: color-mix(in srgb, var(--dg-bg) 88%, transparent); backdrop-filter: blur(4px); }
.dg-nav button { width: 1.9em; height: 1.9em; padding: 0; border: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center; line-height: 1;
    background: transparent; color: var(--dg-fg); font: inherit; font-weight: 700; font-size: .95em; cursor: pointer; transition: background .2s, color .2s; }
.dg-nav button:hover:not(:disabled) { background: color-mix(in srgb, var(--c, var(--dg-muted)) 18%, transparent); }
.dg-nav button:disabled { opacity: .35; cursor: default; }
.dg-nav button:focus-visible { outline: 2px solid var(--c, var(--md-primary-fg-color)); outline-offset: 1px; }
.dg-nav button.activa, .dg-nav button.activa:hover { background-color: var(--md-primary-fg-color); color: #fff; }
.dg-svg .n1-1, .dg-svg .n1-2, .dg-svg .n1-3, .dg-svg .n1-4, .dg-svg .n1-5 { fill: var(--c-note, #3f9170); }
.dg[data-pas="5"] [data-per="5"] { visibility: visible; }
.dg[data-pas="5"] .dg-panell { --c: var(--dg-f5); }
.dg-nav svg { display: block; }
@media print { .dg-nav { display: none; } }
.dg-a .dg-controls .dg-play { margin-left: 0; padding-left: .8em; }
.dg-llista { --dg-f1: #4a5563; --dg-f2: #4a5563; --dg-f3: #4a5563; --dg-f4: #4a5563; --dg-f5: #4a5563; --dg-soft: var(--md-default-fg-color--lightest); --dg-line: var(--md-default-fg-color--lighter); }
[data-md-color-scheme="slate"] .dg-llista { --dg-f1: #6b7686; --dg-f2: #6b7686; --dg-f3: #6b7686; --dg-f4: #6b7686; --dg-f5: #6b7686; }
.md-typeset .dg-llista ol { list-style: none; counter-reset: dgpas; margin: .8em 0; padding: 0; display: grid; gap: .4em; }
.md-typeset .dg-llista ol > li { counter-increment: dgpas; position: relative; margin: 0; padding: .5em .9em .5em 2.9em; font-size: .92em;
    border: 1px solid var(--dg-soft); border-radius: .4em; cursor: pointer;
    transition: background .2s, border-color .2s; }
.md-typeset .dg-llista ol > li { --c: var(--dg-f1); }
/* amb blocs de codi dins del pas, els marges dels paràgrafs desalinearien el text respecte del número */
.md-typeset .dg-llista ol > li > :first-child { margin-top: 0; }
.md-typeset .dg-llista ol > li > :last-child { margin-bottom: 0; }
.md-typeset .dg-llista ol > li::before { content: counter(dgpas); position: absolute; left: .8em; top: .78em; width: 1.7em; height: 1.7em;
    display: grid; place-items: center; border-radius: 50%; background: var(--c); color: #fff; font-weight: 700; font-size: .85em; }
.md-typeset .dg-llista ol > li:hover { border-color: var(--c); }
.md-typeset .dg-llista ol > li.activa { --c: var(--md-primary-fg-color); background: color-mix(in srgb, var(--c) 10%, transparent); border-color: var(--c); }
.md-typeset .dg-llista ol > li:focus-visible { outline: 2px solid var(--c); outline-offset: 2px; }
@media print { .dg-llista { display: none; } }
@media print {
    .dg-interactiu:not(.dg-diapo) { display: none !important; }
    .dg-diapo .dg-nav { display: none; }
    .dg-print { display: block; }
    .dg-estatic { break-inside: avoid; margin: 0 0 1.2em; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .dg-estatic .dg-figura { border-color: #c8c8c8; max-width: 78%; margin-inline: auto; }
    .dg-estatic .dg-panell { margin: 0 0 .7em; }
    .dg-estatic .dg-svg * { transition: none !important; }
}
.dg-a .nota { font-size: 13.5px; fill: var(--c-note, #3f9170); }
/* Mòbil: el diagrama ocupa tota l'amplada i el text del pas passa a sota (les notes del dibuix s'amaguen) */
@media screen and (max-width: 44.9375em) {
    .dg-figura { overflow: hidden; padding-bottom: 2.8em; }
    .dg-svg { min-width: 0; }
    .dg[data-esc] .dg-svg { width: 114%; margin-left: -8%; }
    .dg-svg .n1, .dg-svg .n2 { display: none; }
    .dg-interactiu:not(.dg-diapo) .dg-panell { display: grid; margin-top: .6em; }
}
.dg-a .anell { stroke: var(--c-hl); stroke-width: 3.5; }
"""


def panel_and_controls(n):
    botons = ['<button type="button" role="tab" data-pas="0" aria-selected="true" style="--c: var(--dg-muted)">'
              '<span class="dg-num">0</span><span class="dg-nom">Inici</span></button>']
    textos = [f'<div class="dg-text" data-per="0"><p class="dg-titol"><span class="dg-num" '
              f'style="--c: var(--dg-muted)">0</span>{md(INICI[0])}</p><p>{md(INICI[1])}</p></div>']
    for k, nom, titol, text in STEPS:
        botons.append(f'<button type="button" role="tab" data-pas="{k}" style="--c: var(--dg-f{k})">'
                      f'<span class="dg-num">{k}</span><span class="dg-nom">{escape(nom)}</span></button>')
        textos.append(f'<div class="dg-text" data-per="{k}" style="--c: var(--dg-f{k})"><p class="dg-titol">'
                      f'<span class="dg-num">{k}</span>{escape(titol)}</p><p>{md(text)}</p></div>')
    return (f'<div class="dg-controls"><div class="dg-passos" role="tablist">{"".join(botons)}'
            f'<button type="button" class="dg-play">▶ Reproduir</button></div></div>'
            f'<div class="dg-panell" aria-live="polite">{"".join(textos)}</div>')


CHEV_L = ('<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.8" '
          'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>')
CHEV_R = CHEV_L.replace('d="m15 18-6-6 6-6"', 'd="m9 18 6-6-6-6"')


FS_BTN = ('<button type="button" class="dg-fs" aria-label="Pantalla completa">'
          '<svg class="ic-max" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" '
          'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3'
          'M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>'
          '<svg class="ic-min" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" '
          'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3'
          'm0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg></button>')


def detall_html():
    blocs = [f'<div class="dg-text" data-per="0"><p class="dg-titol"><span class="dg-num" style="--c: var(--dg-muted)">0</span>'
             f'{md(INICI[0])}</p><p>{md(INICI[1])}</p></div>']
    for n, nom, titol, text in STEPS:
        blocs.append(f'<div class="dg-text" data-per="{n}" style="--c: var(--dg-f{n})"><p class="dg-titol">'
                     f'<span class="dg-num">{n}</span>{escape(titol)}</p><p>{md(text)}</p></div>')
    return f'<div class="dg-panell" aria-live="polite">{"".join(blocs)}</div>'


def nav_html():
    nums = "".join(f'<button type="button" data-pas="{n}" style="--c: var(--dg-f{n})" aria-label="Pas {n}">{n}</button>'
                   for n in range(1, 6))
    return (f'<div class="dg-nav" role="group" aria-label="Passos del diagrama">'
            f'<button type="button" class="dg-ant" aria-label="Pas anterior">{CHEV_L}</button>{nums}'
            f'<button type="button" class="dg-seg" aria-label="Pas següent">{CHEV_R}</button></div>')


def pref(t):
    """Renomena les classes `dg*` a `dgp*` perquè no col·lisionen amb el diagrama real."""
    return re.sub(r'(?<![\w-])dg(?=[\s"\-\[.:{,>)])', "dgp", t)


def main():
    css = (ROOT / "scripts/diagrama_base.css").read_text()
    base = css[:css.index(".dg-svg text {")]
    controls = css[css.index("/* ------------------------------------------------------------ Controls */"):]
    vars_ = (".dg { --sans: var(--md-text-font-family, system-ui, sans-serif);"
             " --mono: var(--md-code-font-family, ui-monospace, monospace); --c-main: #55799f; --c-feat: #cc6636; --c-hl: #e6b450; --c-head: #4a5563; --c-note: #3f9170; --dg-f1: #4a5563; --dg-f2: #4a5563; --dg-f3: #4a5563; --dg-f4: #4a5563; --dg-f5: #4a5563; --c-main-t: var(--c-main); --c-feat-t: var(--c-feat); --c-tt: #fff; }\n"
             '[data-md-color-scheme="slate"] .dg { --c-main: #8fb0d3; --c-feat: #f2a07a; --c-head: #6b7686; --c-note: #7fcfae; --dg-f1: #6b7686; --dg-f2: #6b7686; --dg-f3: #6b7686; --dg-f4: #6b7686; --dg-f5: #6b7686; --c-main-t: var(--c-main); --c-feat-t: var(--c-feat); --c-tt: #1f2933; }\n')
    a = A()
    c2 = X["beg"] + 6 + a.tagw("main") / 2
    dxm = X["new"] + 6 + a.tagw("main") / 2 - c2
    dxp = 140 - (6 + a.tagw("paella") / 2)
    cs = CSS_STATE.replace("DXPpx", f"{dxp:.1f}px").replace("DXMpx", f"{dxm:.1f}px")
    w = a.tagw("HEAD")
    ht = lambda k: f"{X[k] + a.hw + 12 + w / 2 - X['orig']:.1f}px, {MAIN_Y - HEADY2}px"
    cs = (cs.replace("HT2", ht("beg")).replace("HT3", ht("new"))
          .replace("HT4", f"{X['new'] - X['orig']}px, {HEADY1 - HEADY2}px")
          .replace("HT5", f"{X['new'] - X['orig'] + 6 + a.tagw('main') / 2:.1f}px, {HEADY1 - HEADY2}px"))
    body = (base + vars_ + controls + cs + COMMON).replace(":root[data-theme=dark]", '[data-md-color-scheme="slate"]')
    out_css = "/* Diagrama de rebase (generat per scripts/gen_diagrama_rebase.py). No s'edita a mà. */\n" + pref(body)
    (ROOT / "docs/stylesheets/diagrama.css").write_text(out_css, encoding="utf-8")
    for k, st in STYLES.items():
        interactiu = (f'<div class="dg dg-{k} dg-interactiu" id="diagrama-rebase" data-pas="4" data-passos="5">'
                      f'<div class="dg-figura">{st.svg()}{FS_BTN}{nav_html()}</div>{detall_html()}</div>')
        estatics = "".join(
            f'<div class="dg dg-{k} dg-estatic" data-pas="{n}">'
            f'<div class="dg-panell"><div class="dg-text" data-per="{n}" style="--c: var(--dg-f{n})">'
            f'<p class="dg-titol"><span class="dg-num">{n}</span>{escape(titol)}</p><p>{md(text)}</p></div></div>'
            f'<div class="dg-figura">{st.svg()}</div></div>'
            for n, nom, titol, text in STEPS)
        frag = f'{interactiu}<div class="dg-print">{estatics}</div>\n'
        (ROOT / "docs/apunts/02_branques/img/rebase.html").write_text(pref(frag), encoding="utf-8")
    st = STYLES["a"]
    frags = '<span class="fragment dg-frag"></span>' * 5
    diapo = (f'<div class="dg dg-a dg-interactiu dg-diapo" id="diagrama-diapo" data-pas="0" data-passos="5">'
             f'<div class="dg-figura">{st.svg()}{nav_html()}</div>{detall_html()}{frags}</div>\n')
    (ROOT / "docs/apunts/02_branques/img/rebase_diapo.html").write_text(pref(diapo), encoding="utf-8")
    print("ok")


if __name__ == "__main__":
    main()
