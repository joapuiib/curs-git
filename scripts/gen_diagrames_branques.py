#!/usr/bin/env python3
"""Genera els diagrames interactius de la pàgina de branques (estil «Rails»).

Cada escena és un conjunt d'elements amb una línia de temps: en quins passos són visibles, quant es
desplacen i quan s'atenuen. El CSS es genera a partir d'aquesta descripció i les transicions
animen els moviments (HEAD, etiquetes de branca) entre passos.

Eixida: docs/stylesheets/diagrama_escenes.css i docs/apunts/02_branques/img/escena_*.html
Ús: python3 scripts/gen_diagrames_branques.py   (executeu abans gen_diagrama_rebase.py)
"""
from html import escape
from pathlib import Path

import math
import gen_diagrama_rebase as R

ROOT = R.ROOT
IMG = ROOT / "docs/apunts/02_branques/img"
A = R.A()
HW = HH = 11
GAP = 7
W_ARESTA = 4.5             # gruix de les arestes (CSS .edge)
RAD = 18
MOVE = "cubic-bezier(.4, 0, .2, 1)"
POP = "cubic-bezier(.3, 1.5, .6, 1)"
LANES = {"main": "m", "menjar": "p", "beguda": "b", "neteja": "n"}


def tw(text):
    return A.tagw(text)


def tag(x, y, text, kind):
    return A.tag(x, y, text, kind)


def stem(x1, y1, x2, y2):
    return f'<path class="stem" d="M{x1:.1f},{y1:.1f} L{x2:.1f},{y2:.1f}"/>'


def node(x, y, lane, msg, h, side="below"):
    if side == "below":
        txt = (f'<text class="msg" x="{x}" y="{y+32}">{escape(msg)}</text>'
               f'<text class="hash" x="{x}" y="{y+47}">{h}</text>')
    elif side == "left":
        txt = (f'<text class="msg" x="{x-17}" y="{y-1}" style="text-anchor:end">{escape(msg)}</text>'
               f'<text class="hash" x="{x-17}" y="{y+14}" style="text-anchor:end">{h}</text>')
    else:
        txt = (f'<text class="msg" x="{x+17}" y="{y-1}" style="text-anchor:start">{escape(msg)}</text>'
               f'<text class="hash" x="{x+17}" y="{y+14}" style="text-anchor:start">{h}</text>')
    return f'<circle class="nd n-{lane}" cx="{x}" cy="{y}" r="{HW}"/>{txt}'


def dash_edge(svg, dash=9.0, gap=GAP):
    """Patró de traços d'una aresta, amb la mateixa separació (`gap`) entre els traços i amb els nodes.

    Les arestes `toca` comencen enganxades al node d'origen, però acaben `GAP` abans del de destinació:
    es deixa un buit inicial de `gap` perquè els dos extrems queden igual. Retorna (dasharray, dashoffset)
    en unitats de pathLength=100.
    """
    import re
    d = re.search(r'class="edge[^>]*? d="([^"]+)"', svg).group(1)
    pts = [tuple(map(float, m.split(","))) for m in re.findall(r"-?[\d.]+,-?[\d.]+", d)]
    long, i, prev = 0.0, 0, None
    for c in re.findall(r"[MLQ]", d):
        n = 2 if c == "Q" else 1
        seg = pts[i:i + n]
        i += n
        if prev is not None:
            ctrl = [prev] + seg
            corda = math.dist(ctrl[0], ctrl[-1])
            poli = sum(math.dist(a, b) for a, b in zip(ctrl, ctrl[1:]))
            long += (corda + poli) / 2 if c == "Q" else corda
        prev = seg[-1]
    s = gap if "toca" in svg.split(">")[0] or ' toca"' in svg else 0
    n = max(1, round((long - s + gap) / (dash + gap)) - 1)
    dash = (long - s - n * gap) / (n + 1)
    u = 100 / long
    # les arestes tenen els extrems arrodonits (gruix W): cada traç s'allarga W/2 per banda. Es manté així, sense
    # canviar `stroke-linecap`, perquè el pas de contínua a discontínua no tinga cap salt visual.
    d2, g2, s2 = dash - W_ARESTA, gap + W_ARESTA, s + W_ARESTA / 2
    return f"{d2 * u:.3f} {g2 * u:.3f}; stroke-dashoffset: {-s2 * u:.3f}"


def edge_h(child, parent, lane):
    (cx, cy), (px, py) = child, parent
    return f'<path class="edge e-{lane} toca" pathLength="100" d="M{cx-HW},{cy} L{px+HW+GAP},{py}"/>'


def edge_down(child, px, end_y, lane):
    """Branca que ix cap avall: horitzontal des del fill, corba i vertical fins a `end_y`."""
    cx, cy = child
    d = f"M{cx-HW},{cy} L{px+RAD},{cy} Q{px},{cy} {px},{cy-RAD} L{px},{end_y}"
    return f'<path class="edge e-{lane} toca" pathLength="100" d="{d}"/>'


def edge_merge(src, dst, lane):
    """Del commit d'una branca inferior fins al commit de fusió (cap amunt a la dreta)."""
    sx, sy = src
    dx, dy = dst
    d = f"M{sx+HW+GAP},{sy} L{dx-RAD},{sy} Q{dx},{sy} {dx},{sy-RAD} L{dx},{dy+HH+GAP}"
    return f'<path class="edge e-{lane}" pathLength="100" d="{d}"/>'


def punta(x, y, dx, dy):
    """Punta de fletxa (dos traços) que acaba en (x, y) i apunta en la direcció (dx, dy)."""
    n = (dx * dx + dy * dy) ** .5
    dx, dy = dx / n, dy / n
    a, b = 6.5, 4.2
    return (f"M{x - a*dx - b*dy:.1f},{y - a*dy + b*dx:.1f} L{x:.1f},{y:.1f} "
            f"L{x - a*dx + b*dy:.1f},{y - a*dy - b*dx:.1f}")


def fletxa_h(x1, x2, y):
    """Fletxa horitzontal de x1 a x2: mostra on estava una etiqueta i on ha anat a parar."""
    return f'<path class="fletxa" d="M{x1:.1f},{y:.1f} L{x2:.1f},{y:.1f} {punta(x2, y, 1, 0)}"/>'


def fletxa_arc(x1, y1, x2, y2, alt):
    """Fletxa corba que puja `alt` píxels per damunt dels extrems; acaba apuntant cap avall o cap a la dreta."""
    cy = min(y1, y2) - alt
    mx = (x1 + x2) / 2
    return (f'<path class="fletxa" d="M{x1:.1f},{y1:.1f} Q{mx:.1f},{cy:.1f} {x2:.1f},{y2:.1f} '
            f'{punta(x2, y2, x2 - mx, y2 - cy)}"/>')


def fantasma(s, estat, tags, pals, fletxa, solo=None):
    """Estat anterior atenuat: etiquetes amb vora discontínua i pals clars, més una fletxa fins a l'estat actual.

    `tags` són (x, y, text, tipus) i `pals` són (x1, y1, x2, y2); `fletxa` és el SVG de la fletxa.
    """
    vell = "".join(tag(x, y, t, k) for x, y, t, k in tags) + "".join(stem(*p) for p in pals)
    s.add(f'<g class="fant">{vell}</g>', vis={estat}, solo=solo)
    s.add(fletxa, vis={estat}, solo=solo)


def ring(x, y):
    return f'<circle class="anell" cx="{x}" cy="{y}" r="21"/>'


def es_pal(svg):
    """Un element que només té pals, sense etiqueta ni commit."""
    return 'class="stem' in svg and 'class="tg' not in svg and 'class="nd' not in svg


class Scene:
    def __init__(self, key, steps, w, h, label, diapo_w=58, lateral=False):
        self.key, self.steps, self.w, self.h, self.label, self.diapo_w = key, steps, w, h, label, diapo_w
        self.lateral = lateral
        self.crop = None          # (x, y, ample, alt) del requadre que es mostra a les transparències
        self.finestra = None      # (x, ample) del requadre que es mostra als apunts
        self.n = len(steps) - 1
        self.estats = list(range(len(steps)))
        self.cmds = None          # ordres que es mostren en lloc del títol a les transparències
        self.els = []
        self.textos = {}          # text de les notes de cada pas: omple el panell si no hi ha llista
        self.top = 0              # píxels afegits per damunt del dibuix (p. ex. per a una fletxa corba)

    def vista(self, key, estats, h=None, diapo_w=None, lateral=None):
        """Escena que mostra només alguns estats de la línia de temps (p. ex. abans i després d'una secció)."""
        v = Scene(key, [self.steps[m] for m in estats], self.w, h or self.h, self.label,
                  diapo_w or self.diapo_w, self.lateral if lateral is None else lateral)
        v.els, v.estats = self.els, list(estats)
        v.textos = {n: self.textos[m] for n, m in enumerate(estats) if m in self.textos}
        v.crop = self.crop
        if self.cmds:
            v.cmds = [self.cmds[m] for m in estats]
        return v

    def add(self, svg, vis="all", move=None, dim=(), nota=False, recolor=None, solo=None, entra=False):
        vis = set(range(self.n + 1)) if vis == "all" else set(vis)
        trossos = [(vis, move or {})]
        if es_pal(svg) and move:
            # un pal no llisca mai: n'hi ha un per posició, i s'apaga en una i apareix en l'altra
            posicions, pos = {}, (0, 0)
            for m in range(max(vis | set(move), default=0) + 1):
                pos = move.get(m, pos)
                if m in vis:
                    posicions.setdefault(pos, set()).add(m)
            trossos = [(estats, {0: pos}) for pos, estats in posicions.items()]
        for estats, mou in trossos:
            self.els.append(dict(cls=f"{self.key}{len(self.els)}", svg=svg, vis=estats,
                                 move=mou, dim=set(dim), nota=nota, recolor=recolor or {}, solo=solo, entra=entra))

    def note(self, step, l1, l2, x, y):
        def linia(text):
            e = escape(text, quote=False)
            return f'<tspan class="codi">{e}</tspan>' if text.startswith("git ") else R.amb_codi(e)

        t, d = self.textos.get(step, ("", ""))
        self.textos[step] = (f"{t} {l1}".strip(), f"{d} {l2}".strip())
        # `\n` separa línies, tant en el títol com en l'explicació
        t1, t2 = (l1.split("\n") if l1 else []), (l2.split("\n") if l2 else [])      # sense títol, només l'explicació
        self.add("".join(f'<text class="n1 n1-2" x="{x}" y="{y + 19 * k}">{linia(t)}</text>' for k, t in enumerate(t1))
                 + "".join(f'<text class="n2" x="{x}" y="{y + 19 * (len(t1) + k)}">{R.amb_codi(escape(t, quote=False))}</text>'
                           for k, t in enumerate(t2)), vis={step}, nota=True)

    def svg(self, diapo=False):
        x, ample = self.finestra or (0, self.w)
        vb = self.crop if diapo and self.crop else (x, 0, ample, self.h)
        vb = (vb[0], vb[1] - self.top, vb[2], vb[3] + self.top)
        o = [f'<svg class="dg-svg" viewBox="{vb[0]} {vb[1]} {vb[2]} {vb[3]}" role="img" aria-label="{escape(self.label)}" '
             f'xmlns="http://www.w3.org/2000/svg">']
        for e in self.els:
            # en un diagrama sense passos, el que diria la nota ja ho diu el peu de la figura
            if e["nota"] and self.n == 0 and not diapo:
                continue
            if e["solo"] and self.key not in e["solo"]:    # element propi d'una sola escena
                continue
            o.append(f'<g class="xel {e["cls"]}">{e["svg"]}</g>')
        o.append("</svg>")
        return "".join(o)

    def css(self):
        out = []
        for e in self.els:
            if e["solo"] and self.key not in e["solo"]:
                continue
            dx = dy = 0
            for m in range(max(self.estats) + 1):
                if m in e["move"]:
                    dx, dy = e["move"][m]
                if m not in self.estats:
                    continue
                n = self.estats.index(m)
                visible = m in e["vis"]
                op = (.38 if m in e["dim"] else 1) if visible else 0
                sel = f'.dg[data-esc="{self.key}"][data-pas="{n}"] .{e["cls"]}'
                # ordre: primer es mou el que ja hi era, després apareix el nou i al final la nota
                # els pals sols esperen que l'etiqueta haja arribat (el moviment dura .6s)
                retard = ".6s" if e["nota"] or es_pal(e["svg"]) else ".3s"
                if visible and e.get("entra"):
                    # element que entra: espera un moment que els altres s'aparten i llavors es mou i es va fent opac,
                    # fins a estar del tot opac en arribar al seu lloc
                    trans = f"opacity .5s ease-in .3s, transform .5s {MOVE} .3s"
                elif visible:
                    trans = f"opacity .35s ease {retard}, transform .6s {MOVE}"
                else:
                    trans = f"opacity .15s ease, transform .6s {MOVE}"
                rule = f'{sel} {{ opacity: {op}; transition: {trans};'
                if dx or dy:
                    rule += f' transform: translate({dx:.1f}px, {dy:.1f}px);'
                out.append(rule + " }")
                if 'class="edge' in e["svg"]:      # les línies es dibuixen i els commits creixen
                    patro = dash_edge(e["svg"]) if e["dim"] else None
                    if visible:
                        # si l'aresta s'atenua, passa de contínua a discontínua animant el patró a l'hora que l'opacitat
                        if patro:
                            # contínua = traços de la mateixa mida sense buit: en atenuar-se només s'obren els buits, uniformement
                            sol = (f"stroke-dasharray: {patro.split()[0]} 0; "
                                   if m not in e["dim"] else "")
                            out.append(f'{sel} .edge {{ {sol}stroke-dashoffset: 0; transition: stroke-dashoffset .35s ease {retard}, '
                                       f'stroke .5s, stroke-dasharray .35s ease {retard}; }}')
                        else:
                            out.append(f'{sel} .edge {{ stroke-dashoffset: 0; transition: stroke-dashoffset .5s ease .25s, stroke .5s; }}')
                    else:
                        # una aresta que ja entra atenuada es dibuixa directament discontínua
                        fix = f"stroke-dasharray: {patro.split(';')[0]}; " if patro and min(e["vis"]) in e["dim"] else ""
                        out.append(f'{sel} .edge {{ {fix}stroke-dashoffset: 100; transition: stroke-dashoffset 0s .2s, stroke .5s; }}')
                if 'class="nd' in e["svg"]:
                    if visible:
                        out.append(f'{sel} .nd {{ transform: scale(1); transition: transform .45s {POP} .3s, fill .5s; }}')
                    else:
                        out.append(f'{sel} .nd {{ transform: scale(.3); transition: transform 0s .2s, fill .5s; }}')
                if m in e["dim"] and 'class="edge' in e["svg"]:
                    out.append(f'{sel} .edge {{ stroke-dasharray: {dash_edge(e["svg"])}; }}')
                if m in e["recolor"]:             # canvi de color sense amagar l'element
                    c = e["recolor"][m]
                    tn = {"m": "main", "p": "feat", "n": "n", "b": "b"}[c]
                    tg = f' {sel} .tg {{ fill: var(--c-{tn}-t); }}' if c in "mp" else ""
                    out.append(f'{sel} .nd {{ fill: var(--c-{tn}); }} {sel} .edge {{ stroke: var(--c-{tn}); }}{tg}')
        return "\n".join(out)

    def nav(self):
        if self.n == 0:
            return ""
        nums = "".join(f'<button type="button" data-pas="{n}" style="--c: var(--dg-f1)" aria-label="Pas {n+1}">{n+1}</button>'
                       for n in range(self.n + 1))
        return (f'<div class="dg-nav" role="group" aria-label="Passos del diagrama">'
                f'<button type="button" class="dg-ant" aria-label="Pas anterior">{R.CHEV_L}</button>{nums}'
                f'<button type="button" class="dg-seg" aria-label="Pas següent">{R.CHEV_R}</button></div>')

    def panel(self, codi=False, buit=False):
        """Text del pas. Amb `buit`, el JavaScript l'ompli amb la llista de passos escrita als apunts."""
        def titol(n, t):
            if codi and self.cmds:
                c = "".join(f"<code>{escape(x)}</code>" for x in self.cmds[n])
                return f'<span class="dg-cmds">{c}</span>'
            return escape(t)
        def contingut(n, t, d):
            if not buit:
                return titol(n, t), R.md(d)
            # el JavaScript ho substitueix per la llista de passos dels apunts, quan n'hi ha
            if t or n not in self.textos:
                return "", ""
            t, d = (escape(x.replace("\n", " "), quote=False) for x in self.textos[n])
            return (f"<code>{t}</code>" if t.startswith("git ") else t), d
        blocs = "".join(
            f'<div class="dg-text" data-per="{n}" style="--c: var(--dg-f1)"><p class="dg-titol">'
            f'<span class="dg-num">{n+1}</span>{c[0]}</p><p>{c[1]}</p></div>'
            for n, (t, d) in enumerate(self.steps) for c in [contingut(n, t, d)])
        return f'<div class="dg-panell" aria-live="polite">{blocs}</div>'

    def figura(self, pas):
        """Fragment per als apunts: interactiu en pantalla i una còpia estàtica per a la impressió."""
        svg = self.svg()
        ident = f"escena-{self.key}-{pas}"
        inter = (f'<div class="dg dg-a dg-interactiu" id="{ident}" data-esc="{self.key}" data-pas="{pas}" data-passos="{self.n}">'
                 f'<div class="dg-figura"><div class="dg-scroll">{svg}</div>{R.FS_BTN}{self.nav()}</div>{self.panel(buit=True) if self.n else ""}</div>')
        est = (f'<div class="dg-print"><div class="dg dg-a dg-estatic" data-esc="{self.key}" data-pas="{pas}">'
               f'<div class="dg-figura">{svg}</div></div></div>')
        return R.pref(f'<div class="dg-conj">{inter}{est}</div>\n')

    def diapo(self):
        frags = '<span class="fragment dg-frag"></span>' * self.n
        return R.pref(
            f'<div class="dg dg-a dg-interactiu dg-diapo{" dg-lat" if self.lateral else ""}" data-esc="{self.key}" data-pas="0" data-passos="{self.n}" '
            f'style="--dg-w: {self.diapo_w}%"><div class="dg-figura">{self.svg(True)}{self.nav()}</div>'
            f'{self.panel(True) if any(t or d for t, d in self.steps) else ""}{frags}</div>\n')


# ============================================================================ escena: branques
def escena_branques():
    MAIN, C0X, M1X = 130, 215, 345
    Y1, Y2, Y3 = 215, 285, 355
    TAGY, HEADY = 52, 18
    steps = [
        ("Repositori amb una sola branca",
         "La branca `main` apunta al _commit_ inicial i `HEAD` indica que és la branca actual."),
        ("Es creen les branques",
         "`git branch` crea tres punters nous (`menjar`, `beguda` i `neteja`) que apunten al mateix _commit_."),
        ("Canvi a la branca menjar",
         "`git checkout menjar` fa que `HEAD` apunte ara a `menjar`: els _commits_ nous s'afegiran a aquesta branca."),
        ("Un commit nou a menjar",
         "Amb `git commit`, la branca `menjar` avança fins al _commit_ nou. Les altres branques continuen on estaven."),
        ("Canvi a la branca beguda",
         "`git checkout beguda` fa que `HEAD` apunte ara a `beguda`. La branca `menjar` conserva el seu _commit_."),
        ("Un commit nou a beguda",
         "Amb `git commit`, la branca `beguda` avança fins al _commit_ nou, independent de `menjar`."),
        ("Canvi a la branca neteja",
         "`git checkout neteja` fa que `HEAD` apunte ara a `neteja`. Les branques `menjar` i `beguda` no canvien."),
        ("Un commit nou a neteja",
         "Amb `git commit`, la branca `neteja` avança fins al seu propi _commit_."),
        ("Canvi a la branca main",
         "`git checkout main` fa que `HEAD` torne a `main`: no es pot eliminar la branca en la qual s'està."),
        ("S'elimina la branca neteja",
         "`git branch -D neteja` esborra el punter. El _commit_ queda __orfe__: cap branca hi apunta."),
    ]
    cmds = [["git branch"],
            ["git branch menjar", "git branch beguda", "git branch neteja"],
            ["git switch menjar", "git checkout menjar"],
            ['git commit -m "Menjar"'],
            ["git switch beguda", "git checkout beguda"],
            ['git commit -m "Beguda"'],
            ["git switch neteja", "git checkout neteja"],
            ['git commit -m "Neteja"'],
            ["git switch main", "git checkout main"],
            ["git branch -D neteja"]]
    s = Scene("br", steps, 640, 435, "Diagrama de les branques d'un repositori: main, menjar, beguda i neteja", diapo_w=70, lateral=True)
    names = ["main", "menjar", "beguda", "neteja"]
    widths = [tw(n) for n in names]
    total = sum(widths) + 8 * 3
    x = C0X + 20 - total / 2
    row = {}
    for n, w in zip(names, widths):
        row[n] = x + w / 2
        x += w + 8
    side = {n: (M1X, y) for n, y in zip(names[1:], (Y1, Y2, Y3))}

    # commit inicial
    s.add(node(C0X, MAIN, "m", "Commit inicial", "8d2f6a4", "left"))
    # etiqueta main i els seus pals
    # main queda centrada damunt del commit quan és l'única etiqueta que hi apunta
    s.add(tag(row["main"], TAGY, "main", "m"),
          move={0: (C0X - row["main"], 0), 1: (0, 0), 7: (C0X - row["main"], 0)})
    s.add(stem(C0X, TAGY + 13, C0X, MAIN - 13), vis={0, 7, 8, 9})
    s.add(stem(row["main"], TAGY + 13, C0X, MAIN - 13), vis=range(1, 7))
    # etiquetes de les altres branques: primer al commit inicial i després al seu commit
    first = {"menjar": 3, "beguda": 5, "neteja": 7}
    last = {"menjar": 9, "beguda": 9, "neteja": 8}
    for n in names[1:]:
        bx, by = side[n]
        lane = LANES[n]
        s.add(tag(row[n], TAGY, n, lane), vis=range(1, last[n] + 1),
              move={first[n]: (bx - row[n], by - 34 - TAGY)})
        s.add(stem(row[n], TAGY + 13, C0X, MAIN - 13), vis=range(1, first[n]))
        s.add(stem(bx, by - 34 + 13, bx, by - 13), vis=range(first[n], last[n] + 1))
    # commits i arestes de cada branca (el carril vertical continua per sota del commit anterior)
    ends = {"menjar": MAIN + HH + GAP, "beguda": Y1 - RAD, "neteja": Y2 - RAD}
    msgs = {"menjar": ("Menjar", "5e3a1c9"), "beguda": ("Beguda", "b7d4a90"), "neteja": ("Neteja", "c0a8f21")}
    for n in names[1:]:
        bx, by = side[n]
        s.add(edge_down((bx, by), C0X, ends[n], LANES[n]) + node(bx, by, LANES[n], *msgs[n], "right"),
              vis=range(first[n], 10), dim={9} if n == "neteja" else ())
    # HEAD: una sola etiqueta que es mou (damunt de les etiquetes o al costat del commit);
    # només els pals que la lliguen canvien amb un fonedís
    wh = tw("HEAD")

    def head_side(n):
        bx, by = side[n]
        return bx + tw(n) / 2 + 12 + wh / 2, by - 34
    hx = {n: head_side(n) for n in names[1:]}
    mv_top = {0: (C0X - row["main"], 0), 1: (0, 0), 2: (row["menjar"] - row["main"], 0),
              4: (row["beguda"] - row["main"], 0), 6: (row["neteja"] - row["main"], 0), 8: (C0X - row["main"], 0)}
    mv_tag = dict(mv_top)
    for st, n in ((3, "menjar"), (5, "beguda"), (7, "neteja")):
        mv_tag[st] = (hx[n][0] - row["main"], hx[n][1] - HEADY)
    s.add(stem(row["main"], HEADY + 13, row["main"], TAGY - 13), vis={0, 1, 2, 4, 6, 8, 9}, move=mv_top)
    x0, y0 = hx["menjar"]
    sx = side["menjar"][0] + tw("menjar") / 2
    mv_st = {st: (hx[n][0] - x0, hx[n][1] - y0) for st, n in ((3, "menjar"), (5, "beguda"), (7, "neteja"))}
    s.add(stem(sx + 1, y0, x0 - wh / 2, y0), vis={3, 5, 7}, move=mv_st)
    s.add(tag(row["main"], HEADY, "HEAD", "h"), move=mv_tag)
    # en el canvi de branca de l'escena `sw`, la HEAD atenuada mostra d'on ve (la fletxa passa per damunt)
    fantasma(s, 2, [(row["main"], HEADY, "HEAD", "h")], [(row["main"], HEADY + 13, row["main"], TAGY - 13)],
             fletxa_arc(row["main"] + 6, HEADY - 14, row["menjar"] - 6, HEADY - 14, 18), solo={"sw"})
    # missatges
    nx, ny = 360, MAIN + 4            # la nota, al costat del commit i davall de les etiquetes
    s.cmds = cmds
    s.note(0, "main apunta al commit inicial", "", nx, ny)
    s.note(1, 'git branch <nom_branca>', 'Es creen tres branques noves', nx, ny)
    s.note(2, 'git checkout menjar', 'Es mou el HEAD a aquesta branca', nx, ny)
    s.note(3, 'git commit -m "Menjar"', 'La branca menjar avança al nou commit', nx, ny)
    s.note(4, 'git checkout beguda', 'Es mou el HEAD a aquesta branca', nx, ny)
    s.note(5, 'git commit -m "Beguda"', 'La branca beguda avança al nou commit', nx, ny)
    s.note(6, 'git checkout neteja', 'Es mou el HEAD a aquesta branca', nx, ny)
    s.note(7, 'git commit -m "Neteja"', 'La branca neteja avança al nou commit', nx, ny)
    s.note(8, 'git checkout main', 'Es mou el HEAD a aquesta branca', nx, ny)
    s.note(9, 'git branch -D neteja', "S'elimina el punter i el commit Neteja queda orfe", nx, ny)
    return s


# ============================================================================ escena: fusió directa
def escena_ff():
    Y, C0X, M1X = 125, 150, 310
    TAGY, HEADY = Y - 58, Y - 92
    steps = [
        ("Abans de la fusió",
         "La branca `main` està un _commit_ per darrere de `menjar`: la història és lineal."),
        ("Després de la fusió directa",
         "`main` avança fins al _commit_ de `menjar`. No es crea cap _commit_ nou."),
    ]
    s = Scene("ff", steps, 640, 183, "Diagrama d'una fusió directa de la branca menjar en main", diapo_w=84)
    w1, w2 = tw("menjar"), tw("main")
    cm, cj = M1X - 6 - w2 / 2, M1X + 6 + w1 / 2      # main a l'esquerra de menjar: les fletxes no es creuen
    top = Y - HH - 2
    # menjar conserva el seu color fins que es fusiona i passa al de main
    s.add(edge_h((M1X, Y), (C0X, Y), "p") + node(M1X, Y, "p", "Menjar", "5e3a1c9", "below"), recolor={1: "m"})
    s.add(node(C0X, Y, "m", "Commit inicial", "8d2f6a4", "below"))
    # main: abans damunt del commit inicial i després al costat de menjar
    s.add(tag(cm, TAGY, "main", "m"), move={0: (C0X - cm, 0), 1: (0, 0)})
    s.add(stem(C0X, TAGY + 13, C0X, top), vis={0})
    s.add(stem(M1X - 28, TAGY + 12, M1X, top), vis={1})
    s.add(tag(cj, TAGY, "menjar", "p"), move={0: (M1X - cj, 0), 1: (0, 0)}, recolor={1: "m"})
    s.add(stem(M1X, TAGY + 13, M1X, top), vis={0})
    s.add(stem(M1X + 28, TAGY + 12, M1X, top), vis={1})
    s.add(tag(cm, HEADY, "HEAD", "h") + stem(cm, HEADY + 13, cm, TAGY - 13), move={0: (C0X - cm, 0), 1: (0, 0)})
    wh = tw("HEAD")
    ym = (HEADY + TAGY) / 2
    fantasma(s, 1, [(C0X, HEADY, "HEAD", "h"), (C0X, TAGY, "main", "m")],
             [(C0X, HEADY + 13, C0X, TAGY - 13), (C0X, TAGY + 13, C0X, top)],
             fletxa_h(C0X + wh / 2 + 6, cm - wh / 2 - 6, ym))
    s.cmds = [["git switch main", "git checkout main"], ["git merge menjar"]]
    s.note(0, "main va un commit per darrere", "Es pot avançar sense crear res", 500, Y + 4)
    s.note(1, 'git merge menjar', 'main avança fins a menjar', 500, Y + 4)
    return s


# ============================================================================ escena: fusió divergent
def escena_dv():
    Y, C0X, M1X, MGX, Y2 = 125, 165, 295, 435, 235
    TAGY, HEADY = Y - 58, Y - 92
    steps = [
        ("Branques divergents",
         "`main` i `beguda` tenen cadascuna un _commit_ que l'altra no té. L'avantpassat comú és el _commit_ inicial."),
        ("Fusió amb un commit de fusió",
         "Git crea un _commit_ de fusió amb dos pares, un per branca. `main` avança fins a ell."),
    ]
    s = Scene("dv", steps, 640, 293, "Diagrama d'una fusió de branques divergents: beguda en main", diapo_w=84)
    w1, w2 = tw("menjar"), tw("main")
    c1, c2 = M1X - 6 - w1 / 2, M1X + 6 + w2 / 2
    top = Y - HH - 2
    s.add(edge_h((M1X, Y), (C0X, Y), "m") + node(M1X, Y, "m", "Menjar", "5e3a1c9", "below"))
    s.add(node(C0X, Y, "m", "Commit inicial", "8d2f6a4", "left").replace(f'x="{C0X-17}"', f'x="{C0X-26}"'))
    s.add(edge_down((M1X, Y2), C0X, Y + HH + GAP, "b") + node(M1X, Y2, "b", "Beguda", "b7d4a90", "below"))
    # commit de fusió
    s.add(edge_h((MGX, Y), (M1X, Y), "m") + edge_merge((M1X, Y2), (MGX, Y), "b")
          + node(MGX, Y, "m", "Merge", "e41b7c0", "right"), vis={1})
    # etiquetes: menjar es queda on és (no es mou) i main i HEAD avancen fins al commit de fusió
    s.add(tag(c1, TAGY, "menjar", "m"))
    s.add(stem(M1X - 28, TAGY + 12, M1X, top), vis={0, 1})
    s.add(tag(c2, TAGY, "main", "m"), move={1: (MGX - c2, 0)})
    s.add(stem(M1X + 28, TAGY + 12, M1X, top), vis={0})
    s.add(stem(MGX, TAGY + 13, MGX, top), vis={1})
    s.add(tag(c2, HEADY, "HEAD", "h") + stem(c2, HEADY + 13, c2, TAGY - 13), move={1: (MGX - c2, 0)})
    wh = tw("HEAD")
    fantasma(s, 1, [(c2, HEADY, "HEAD", "h"), (c2, TAGY, "main", "m")],
             [(c2, HEADY + 13, c2, TAGY - 13), (M1X + 28, TAGY + 12, M1X, top)],
             fletxa_h(c2 + wh / 2 + 6, MGX - wh / 2 - 6, (HEADY + TAGY) / 2))
    s.add(tag(M1X, Y2 - 34, "beguda", "b") + stem(M1X, Y2 - 21, M1X, Y2 - 13))
    # avantpassat comú
    s.add(ring(C0X, Y) + f'<text class="nota" x="{C0X-16}" y="{Y+62}" style="text-anchor:end">Avantpassat comú</text>',
          vis={0})
    s.cmds = [["git switch main", "git checkout main"], ["git merge beguda"]]
    s.note(0, "Cada branca ha avançat pel seu compte", "No es pot fer una fusió directa", 510, 195)
    s.note(1, 'git merge beguda', 'Commit de fusió que integra\nles dues branques', 540, 195)
    return s


_BR = escena_branques()
# cada secció dels apunts mostra l'estat anterior i el següent: (clau, primer estat, últim estat)
SECCIONS = [("ini", (0,), 165), ("cr", (0, 1), 165), ("sw", (1, 2), 165), ("cc", (2, 3, 4, 5, 6, 7), 380), ("del", (8, 9), 380)]
# les escenes baixes ocupen l'amplada de la diapositiva i el text va a sota; les altes duen el text al costat
AMPLE = {"ini": (74, False), "cr": (74, False), "sw": (74, False)}
SCENES = [_BR.vista(k, e, h, *AMPLE.get(k, (None, None))) for k, e, h in SECCIONS] + [escena_ff(), escena_dv()]
# requadre de les transparències: sense el marge buit, perquè el dibuix i el text es vegen més grans
CROPS = {"ini": (-13, 0, 580, 165), "cr": (-13, 0, 580, 165), "sw": (-13, 0, 580, 165),
         "cc": (-13, 6, 580, 374), "del": (-13, 6, 580, 374), "ff": (60, 0, 640, 183), "dv": (30, 0, 700, 293)}
# requadre dels apunts, ajustat al dibuix: la caixa s'estreny en la mateixa proporció
FINESTRES = {"ini": (27, 300), "cr": (76, 402), "sw": (76, 402), "cc": (76, 402), "del": (76, 462), "ff": (93, 524)}
for _s in SCENES:
    _s.top = 16 if _s.key == "sw" else 0      # lloc per a la fletxa corba de la HEAD
    _s.crop = CROPS[_s.key]
    _s.finestra = FINESTRES.get(_s.key)


# en mòbil les escenes s'amplien un 14 % per aprofitar els marges; aquestes no en tenen
SENSE_ZOOM = ("dv", "asq", "ast", "asm", "asa", "asp", "asd", "eim", "eis", "eir", "ein",
              "egf", "esq", "erf", "ern", "cgf", "csq", "crf", "crn")


def main():
    css = ["/* Escenes dels diagrames de branques (generat per scripts/gen_diagrames_branques.py). */",
           ".dg-svg .xel { opacity: 0; transition: opacity .15s, transform .6s cubic-bezier(.4, 0, .2, 1); }",
           ".dg-svg .xel .edge { stroke-dasharray: 100; stroke-dashoffset: 100; }",
           ".dg-svg .xel .tg { transition: fill .5s; }",
           ".dg-svg .xel .nd { transform-box: fill-box; transform-origin: center; transform: scale(.3); }",
           ".dg-a .n-b { fill: var(--c-b); } .dg-a .e-b { stroke: var(--c-b); } .dg-a .t-b { fill: var(--c-b); }",
           ".dg-a .n-n { fill: var(--c-n); } .dg-a .e-n { stroke: var(--c-n); } .dg-a .t-n { fill: var(--c-n); }",
           ".dg { --c-b: #8a63b8; --c-n: #c25b7e; }",
           # fletxa que lliga l'etiqueta atenuada (posició anterior) amb la posició actual
           ".dg-svg .fletxa { fill: none; stroke: var(--dg-muted); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }",
           # estat anterior: etiquetes amb vora discontínua (sense farciment) i pals clars
           ".dg-a .fant .tg { fill: none; stroke-width: 1.5; stroke-dasharray: 4 3; }",
           ".dg-a .fant .t-h { stroke: var(--c-head); } .dg-a .fant .t-m { stroke: var(--c-main-t); } .dg-a .fant .t-p { stroke: var(--c-feat-t); }",
           ".dg-a .fant .tg.t-h + .tt { fill: var(--c-head); } .dg-a .fant .tg.t-m + .tt { fill: var(--c-main-t); } .dg-a .fant .tg.t-p + .tt { fill: var(--c-feat-t); }",
           ".dg-a .fant .stem { stroke-dasharray: 3 3; opacity: .55; }",
           ".dg-a .fant .tg, .dg-a .fant .tt { opacity: .5; }",
           '[data-md-color-scheme="slate"] .dg { --c-b: #b79ae0; --c-n: #e79ab4; }',
           ".dg-diapo .dg-svg { width: var(--dg-w, 58%); }",
           ".dg-diapo .dg-svg .msg { font-size: 16px; } .dg-diapo .dg-svg .hash { font-size: 14px; }",
           ".dg-diapo .dg-svg .n1 { font-size: 17px; } .dg-diapo .dg-svg .n2 { font-size: 15px; }",
           "section:has(.dg-diapo) > h2 { font-size: 1.25em; margin: 0 0 .3em; }",
           ".dg-interactiu.dg-diapo .dg-panell { font-size: 2rem; margin-top: .2em; }",
           '.dg[data-pas="5"] [data-per="5"], .dg[data-pas="6"] [data-per="6"] { visibility: visible; }',
           ".dg-diapo .dg-cmds { display: flex; flex-direction: column; align-items: center; gap: .15em; }",
           ".dg-diapo .dg-cmds code { font-size: .8em; font-weight: 500; padding: .1em .6em; }",
           ".dg-diapo.dg-lat .dg-cmds { align-items: flex-start; }",
           ".dg-diapo.dg-lat .dg-nav { left: .7em; right: auto; }",
           ".dg-diapo.dg-lat { position: relative; width: 100%; }",
           ".dg-diapo.dg-lat .dg-svg { margin: 0 0 0 28%; }",
           ".dg-interactiu.dg-diapo.dg-lat .dg-panell { position: absolute; left: 1%; top: 38%; width: 25%; font-size: 2rem; text-align: left; }",
           ".dg-diapo.dg-lat .dg-text, .dg-diapo.dg-lat .dg-text .dg-titol { text-align: left; justify-content: flex-start; }",
           "figure:has(> .dg-conj) { width: 100%; } .dg-conj { width: 100%; }",
           # en la vista prèvia d'una referència no té sentit la pantalla completa: es tanca en moure el ratolí
           ".xref-tooltip .dg-fs { display: none; }",
           # els esquemes sense passos es mostren a la mateixa mida que els interactius
           "@media screen { .dg-conj > .dg:not(.dg-interactiu) { max-width: 780px; margin-inline: auto; } }",
           ".dg-svg tspan.codi { font-family: var(--mono); font-size: .95em; }",
           # espai per a la barra de passos: les escenes no han de deixar cap marge inferior per a ella
           "@media screen { .dg[data-esc].dg-interactiu:not(.dg-diapo):not([data-passos=\"0\"]) .dg-figura { padding-bottom: 2.8em; } }"]
    # en imprimir es mostren totes les pestanyes: en columna amb `wrap`, el navegador calcula malament
    # l'alçària dels diagrames i se superposen
    css.append("@media print { .md-typeset .tabbed-set:has(.dg-conj) { flex-wrap: nowrap; } }")
    # cap diagrama es parteix entre dues pàgines, ni se separa de la llegenda o del nom de la pestanya
    css.append("@media print { figure:has(.dg-conj), .dg-conj { break-inside: avoid; } "
               ".md-typeset .tabbed-set:has(.dg-conj) > .tabbed-labels > label { break-after: avoid; } "
               ".md-typeset .tabbed-set:has(.dg-conj) > .tabbed-content > .tabbed-block { break-before: avoid; break-inside: avoid; } }")
    import gen_diagrames_remots as RM
    import gen_diagrames_forks as FK
    import gen_diagrames_intro as IN
    import gen_diagrames_avancat as AV
    import gen_diagrames_estrategies as ES
    css += RM.EXTRA_CSS + FK.EXTRA_CSS + IN.EXTRA_CSS + AV.EXTRA_CSS + ES.EXTRA_CSS
    FINESTRES.update(RM.ESTRET)
    for key, (_, ample) in FINESTRES.items():
        sel = f'.dg[data-esc="{key}"]:not(.dg-diapo):not(:fullscreen)'
        # mateixa escala que les escenes de 640 d'ample, que ocupen la columna fins a 780 px (.dg-interactiu)
        css.append(f"@media screen {{ {sel} {{ max-width: min({ample * 780 / 640:.0f}px, {ample / 640:.1%}); margin-inline: auto; }} "
                   f"{sel} .dg-figura .dg-svg {{ width: 100%; margin-left: 0; }} }}")
        # en mòbil, tota l'amplada disponible, però sense passar d'escala 1
        css.append(f"@media screen and (max-width: 44.9375em) {{ {sel} {{ max-width: {ample}px; }} }}")
    # el diagrama del rebase (574 d'ample) tampoc no s'amplia: mateixa escala que els de 640
    css.append("@media screen { #diagrama-rebase.dg-interactiu:not(.dg-diapo):not(:fullscreen) { max-width: 700px; } }")
    mobil = "@media screen and (max-width: 44.9375em)"
    css.append(f"{mobil} {{ .dg-scroll {{ overflow-x: auto; }} }}")
    for sc in SCENES + RM.SCENES + FK.SCENES + IN.SCENES + AV.SCENES + ES.SCENES:
        css.append(sc.css())
        if sc.key in SENSE_ZOOM or sc.w > 640:
            # amples o que arriben a les vores: no s'amplien i, si queden massa menuts, es desplacen en horitzontal
            sel = f'.dg[data-esc="{sc.key}"]:not(.dg-diapo):not(:fullscreen) .dg-svg'
            css.append(f"{mobil} {{ {sel} {{ width: 100%; min-width: {sc.w * .65:.0f}px; margin-left: 0; }} }}")
        if sc.w > 640:
            # mateixa mida de lletra que les escenes de 640 d'ample: el diagrama creix en lloc d'encongir el text
            css.append(f"@media screen {{ .dg-interactiu[data-esc=\"{sc.key}\"]:not(.dg-diapo):not(:fullscreen) "
                       f"{{ max-width: {sc.w * 780 / 640:.0f}px; }} }}")
    (ROOT / "docs/stylesheets/diagrama_escenes.css").write_text(R.pref("\n".join(css)) + "\n", encoding="utf-8")
    # només el que s'inclou: la figura de cada secció s'obri en l'últim pas
    for sc in SCENES:
        p = sc.n
        (IMG / f"escena_{sc.key}_{p}.html").write_text(sc.figura(p), encoding="utf-8")
        if sc.key != "ini":  # no té transparència
            (IMG / f"escena_{sc.key}_diapo.html").write_text(sc.diapo(), encoding="utf-8")
    RM.write()
    FK.write()
    IN.write()
    AV.write()
    ES.write()
    print("ok")


if __name__ == "__main__":
    main()
