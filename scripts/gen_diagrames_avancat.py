#!/usr/bin/env python3
"""Diagrames del bloc 4 (ordres avançades).

- Històries de commits (amend, cherry-pick, etiquetes, revert, squash i reset): mateix estil que les branques.
- Resum de git reset: les tres àrees en columnes, com en la introducció.
- git stash: el Directori de treball i la pila de reserves.

Eixida: docs/apunts/04_avancat/img/<tema>/escena_*.html. El CSS el genera gen_diagrames_branques.py.
Ús: python3 scripts/gen_diagrames_branques.py
"""
import gen_diagrames_branques as B
import gen_diagrames_intro as IN

IMG = B.ROOT / "docs/apunts/04_avancat/img"
Scene, node, tag, stem, tw = B.Scene, B.node, B.tag, B.stem, B.tw
edge_h, edge_down, ring = B.edge_h, B.edge_down, B.ring
W = 640
Y, Y2 = 170, 285            # fila principal i fila de la segona branca
TIP = Y - B.HH - 2

EXTRA_CSS = [
    ".dg-a .etq { fill: var(--c-note); }",
    ".dg-a .etq-forat { fill: var(--dg-bg); }",
    ".dg-a .etq-t { font-size: 13px; font-weight: 700; fill: var(--c-tt); text-anchor: middle; }",
    ".dg-a .pendent { fill: var(--dg-bg); stroke: var(--c-note); stroke-width: 2.5; stroke-dasharray: 4 3; }",
    ".dg-a .res { fill: color-mix(in srgb, var(--c-main) 13%, var(--dg-bg)); stroke: color-mix(in srgb, var(--c-main) 55%, transparent); stroke-width: 1.5; }",
    ".dg-a .res.nova { stroke: var(--c-feat); stroke-width: 2.5; }",   # la reserva nova, dalt de tot, ressaltada
    ".dg-a .esv { transition: opacity .5s ease, fill-opacity .5s ease; }",
    # la reserva eliminada passa a ser un fantasma: transparent i amb la vora discontínua
    *[f'.dg[data-esc="{k}"][data-pas="1"] .esv {{ opacity: .45; }} '
      f'.dg[data-esc="{k}"][data-pas="1"] .res.esv {{ fill-opacity: 0 !important; stroke-dasharray: 5 4; }} '
      f'.dg[data-esc="{k}"][data-pas="1"] .res-s.esv {{ opacity: 0; }}' for k in ("asp", "asd")],
    ".dg-a .orfes { fill: none; stroke: #d64545; stroke-width: 2.5; }",
    ".dg-a .agrupa { fill: none; stroke: var(--c-b); stroke-width: 2.5; stroke-dasharray: 7 5; }",
    ".dg-a .agrupa-f { fill: none; stroke: var(--c-b); stroke-width: 3; stroke-linecap: butt; stroke-dasharray: 8 5; }",
    ".dg-a .agrupa-p { fill: var(--c-b); stroke: var(--c-b); stroke-width: 2; stroke-linejoin: round; }",
    ".dg-a .lg { font-size: 13px; text-anchor: start; }",
    ".dg-a .lg .codi { font-family: var(--mono); font-weight: 700; }",
    ".dg-a .res-s { font-size: 11px; font-family: var(--mono); text-anchor: middle; fill: var(--dg-muted); }",
    ".dg-a .res-t { font-size: 14px; font-family: var(--mono); font-weight: 700; text-anchor: middle; }",
]


def escena(key, passos, h, etiqueta):
    return Scene(key, [("", "")] * passos, W, h, etiqueta)


def notes(s, *textos):
    """Nota de cada pas, centrada damunt del dibuix: (ordre o títol, efecte)."""
    for n, (l1, l2) in enumerate(textos):
        s.note(n, l1, l2, W / 2, 24)


def branca(s, nom, tipus, xs, y=Y, head=False, dx=0):
    """Etiqueta d'una branca (amb HEAD damunt, si cal) que en cada pas apunta al commit `xs[pas]`.

    `dx` la desplaça en els passos en què comparteix commit amb una altra: {pas: desplaçament}.
    """
    desp = dx or {}
    x0 = xs[0] + desp.get(0, 0)
    move = {n: (x + desp.get(n, 0) - x0, 0) for n, x in enumerate(xs)}
    alt = y - 58 if desp else y - 36
    s.add(tag(x0, alt, nom, tipus), move=move)
    for n, x in enumerate(xs):
        cx = x + desp.get(n, 0)
        s.add(stem(cx, alt + 12, x, y - B.HH - 2), vis={n})
    if head:
        s.add(tag(x0, alt - 32, "HEAD", "h"), move=move)
        for n, x in enumerate(xs):
            cx = x + desp.get(n, 0)
            s.add(stem(cx, alt - 20, cx, alt - 12), vis={n})


def punts(x, y=Y):
    """Punts suspensius: la història continua cap a l'esquerra."""
    return "".join(f'<circle class="nd n-m" cx="{x - 19 * i}" cy="{y}" r="4" style="opacity:{o}"/>'
                   for i, o in enumerate((1, .65, .35)))


# ============================================================================ històries de commits
XS = (95, 235, 375, 515)


def escena_amend():
    s = escena("aam", 2, 350, "git commit --amend substitueix l'últim commit per un de nou")
    ini, a, c = XS[:3]
    s.add(node(ini, Y, "m", "Commit inicial", "c73703f"))
    s.add(edge_h((a, Y), (ini, Y), "m") + node(a, Y, "m", "Canvi A", "4f61eca"))
    # l'original es queda al seu lloc (atenuat); el nou apareix a la fila de baix i main el segueix
    n = XS[3]
    s.add(node(c, Y, "m", "Canvi C", "348d5ee") + edge_h((c, Y), (a, Y), "m"), dim={1})
    s.add(edge_down((n, Y2), a, Y + B.HH + B.GAP + 40, "p") + node(n, Y2, "p", "Canvi B", "b1a44c4"), vis={1})
    mv = {1: (n - c, Y2 - Y)}
    s.add(tag(c, Y - 36, "main", "m"), move=mv)
    s.add(tag(c, Y - 68, "HEAD", "h"), move=mv)
    s.add(stem(c, Y - 24, c, Y - B.HH - 2), vis={0})
    s.add(stem(n, Y2 - 24, n, Y2 - B.HH - 2), vis={1})
    s.add(stem(c, Y - 56, c, Y - 48), vis={0})
    s.add(stem(n, Y2 - 56, n, Y2 - 48), vis={1})
    notes(s, ("L'últim commit té un missatge erroni", "Es vol canviar Canvi C per Canvi B"),
          ('git commit --amend -m "Canvi B"', "Es crea un commit nou i l'original queda orfe"))
    return s


def escena_cherrypick():
    s = escena("acp", 2, 350, "git cherry-pick copia un commit d'una branca en la branca actual")
    ini, c1, c2, c3 = (135, 270, 395, 520)
    s.add(node(ini, Y, "m", "Commit inicial", "f21f6f7", "left"))
    s.add(edge_down((c1, Y2), ini, Y + B.HH + B.GAP, "b") + node(c1, Y2, "b", "Begudes: aigua", "5b87d79"))
    s.add(edge_h((c2, Y2), (c1, Y2), "b") + node(c2, Y2, "b", "Begudes: refresc", "054e4e0"))
    s.add(edge_h((c3, Y2), (c2, Y2), "b") + node(c3, Y2, "b", "Menjar: pa", "b5f02cd"))
    s.add(tag(c3, Y2 - 36, "begudes", "b"))
    s.add(stem(c3, Y2 - 24, c3, Y2 - B.HH - 2))
    s.add(ring(c3, Y2))
    s.add(edge_h((c1, Y), (ini, Y), "p") + node(c1, Y, "p", "Menjar: pa", "604897c"), vis={1})
    branca(s, "main", "m", (ini, ini), dx={0: -36, 1: 0})
    branca(s, "menjar", "p", (ini, c1), head=True, dx={0: 36, 1: 0})
    notes(s, ("El commit s'ha fet en la branca equivocada", "Menjar: pa està en begudes"),
          ("git cherry-pick b5f02cd", "Còpia en menjar: mateixos canvis, hash nou"))
    return s


def etiqueta(x, y, nom):
    """Etiqueta de Git, amb forma d'etiqueta per distingir-la de les branques."""
    return (f'<path class="etq" d="M{x-36},{y} L{x-22},{y-13} H{x+34} V{y+13} H{x-22} Z"/>'
            f'<circle class="etq-forat" cx="{x-22}" cy="{y}" r="3.5"/><text class="etq-t" x="{x+7}" y="{y+4.5}">{nom}</text>')


def escena_etiquetes():
    s = escena("atg", 2, 240, "Una etiqueta marca un commit concret i no es mou")
    xs = XS
    dades = (("Commit inicial", "2dc09af"), ("Descripció", "da2c930"), ("Apartat", "7909b46"), ("Tipus", "e29a607"))
    for i, (msg, h) in enumerate(dades):
        s.add((edge_h((xs[i], Y), (xs[i-1], Y), "m") if i else "") + node(xs[i], Y, "m", msg, h))
    branca(s, "main", "m", (xs[3], xs[3]), head=True)
    s.add(etiqueta(xs[2], Y - 40, "v2.0.0"), vis={1})
    s.add(stem(xs[2], Y - 27, xs[2], TIP), vis={1})
    notes(s, ("Un commit s'identifica pel hash", "Difícil de recordar"),
          ("git tag v2.0.0 7909b46", "El nom v2.0.0 marca aquest commit"))
    return s


def escena_revert():
    s = escena("arv", 2, 240, "git revert crea un commit nou que inverteix els canvis d'un altre")
    xs = XS
    s.add(punts(xs[0] - 46) + edge_h((xs[0], Y), (xs[0] - 50, Y), "m") + node(xs[0], Y, "m", "Canvi C", "3102fd3"))
    s.add(edge_h((xs[1], Y), (xs[0], Y), "m") + node(xs[1], Y, "m", "Canvi D", "9f735e9"))
    s.add(edge_h((xs[2], Y), (xs[1], Y), "m") + node(xs[2], Y, "m", "Canvi E", "1e5c1df"))
    s.add(ring(xs[2], Y))
    s.add(edge_h((xs[3], Y), (xs[2], Y), "p") + node(xs[3], Y, "p", 'Revert "Canvi E"', "54e6def"), vis={1})
    branca(s, "main", "m", (xs[2], xs[3]), head=True)
    notes(s, ("Es volen desfer els canvis de Canvi E", "La història no s'ha de modificar"),
          ("git revert 1e5c1df", "Un commit nou inverteix els canvis"))
    return s


def escena_squash():
    s = escena("asq", 3, 350, "git merge --squash porta els canvis d'una branca en un únic commit")
    ini, c1, c2, c3 = (135, 270, 395, 520)
    s.add(node(ini, Y, "m", "Commit inicial", "863c0b2", "left"))
    s.add(edge_down((c1, Y2), ini, Y + B.HH + B.GAP, "b") + node(c1, Y2, "b", "Canvi A", "b460f08"))
    s.add(edge_h((c2, Y2), (c1, Y2), "b") + node(c2, Y2, "b", "Canvi B", "58d9407"))
    s.add(edge_h((c3, Y2), (c2, Y2), "b") + node(c3, Y2, "b", "Canvi C", "824cb01"))
    s.add(tag(c3, Y2 - 36, "canvis", "b"))
    s.add(stem(c3, Y2 - 24, c3, Y2 - B.HH - 2))
    # els tres commits que s'ajunten en un
    s.add(f'<rect class="agrupa" x="{c1-38}" y="{Y2-20}" width="{c3-c1+76}" height="78" rx="26"/>', vis={1, 2})
    # fletxa del grup cap als canvis preparats (pas 2) i al commit únic que en resulta (pas 3)
    xe = c1 + B.HW + 5
    s.add(f'<path class="agrupa-f" d="M{c2},{Y2-22} L{c2},{Y+14} Q{c2},{Y} {c2-14},{Y} L{xe+8},{Y}"/>'
          f'<path class="agrupa-p" d="M{xe},{Y} L{xe+11},{Y-6.5} L{xe+11},{Y+6.5} Z"/>', vis={1, 2})
    # els canvis preparats encara no són cap commit
    s.add(f'<circle class="pendent" cx="{c1}" cy="{Y}" r="{B.HW - 1.25}"/>'
          f'<text class="msg" x="{c1}" y="{Y+32}">Canvis preparats</text>'
          f'<text class="hash" x="{c1}" y="{Y+47}">sense commit</text>', vis={1})
    s.add(edge_h((c1, Y), (ini, Y), "p") + node(c1, Y, "p", "Canvis A, B i C", "00b7e27"), vis={2})
    branca(s, "main", "m", (ini, ini, c1), head=True)
    notes(s, ("La branca canvis té tres commits", "main és la branca actual"),
          ("git merge --squash canvis", "Els canvis queden en l'Àrea de preparació"),
          ('git commit -m "Canvis A, B i C"', "Un únic commit en main"))
    return s


def escena_reset():
    s = escena("ars", 2, 240, "git reset mou la branca actual a un altre commit")
    xs = XS
    s.add(node(xs[0], Y, "m", "Commit inicial", "5f92181"))
    s.add(edge_h((xs[1], Y), (xs[0], Y), "m") + node(xs[1], Y, "m", "Canvi A", "ff64d47"))
    s.add(edge_h((xs[2], Y), (xs[1], Y), "m") + node(xs[2], Y, "m", "Canvi B", "8999e85"), dim={1})
    s.add(edge_h((xs[3], Y), (xs[2], Y), "m") + node(xs[3], Y, "m", "Canvi C", "99d1cc1"), dim={1})
    branca(s, "main", "m", (xs[3], xs[1]), head=True)
    # els commits orfes s'encerclen en roig i s'indica on van a parar els seus canvis segons el mode
    s.add(f'<rect class="orfes" x="{xs[2]-65}" y="{Y-32}" width="{xs[3]-xs[2]+130}" height="90" rx="22"/>', vis={1})
    s.add("".join(f'<text class="lg" x="{xs[2]-65}" y="{82 + 20 * k}"><tspan class="codi">{m}</tspan> {t}</text>'
                  for k, (m, t) in enumerate((("--soft", "→ Àrea de preparació"),
                                              ("--mixed", "→ Directori de treball"),
                                              ("--hard", "→ es descarten")))), vis={1})
    notes(s, ("main apunta a Canvi C", "La història té quatre commits"),
          ("git reset ff64d47", "main torna a Canvi A: B i C queden orfes"))
    return s


# ============================================================================ resum de git reset
def escena_resum_reset():
    s = IN.escena("arr", 344, "On queden els canvis segons el mode de git reset")
    wd, sa, repo = IN.C1
    s.add(IN.local1(8, 328))
    s.add(IN.guies(138, 276, (wd,)) + IN.guies(138, 186, (sa,)) + IN.guies(138, 306, (repo,)))
    s.add(IN.fletxa(repo - 4, sa + 4, 186, "git reset --soft"))
    s.add(IN.fletxa(repo - 4, wd + 4, 246, "git reset --mixed"))
    s.add(f'<path class="ar" d="M{repo-4},306 L51,306"/>' + IN.punta(42, 306, -1, 0)
          + '<path class="bo" style="stroke:#d64545" d="M18,298 l16,16 M34,298 l-16,16"/>'
          + IN.text(wd + 90, 298, "git reset --hard"))
    return s


# ============================================================================ git stash
WX, PX = 108, 504           # centre del Directori de treball i de la pila
ALT = 56                    # distància vertical entre reserves
MISSATGES = {"A": "Canvi A", "B": "Canvi B", "C": "Canvi C"}


def escena_stash(key, etiqueta_svg, piles, directori, ordre, cap_a_la_pila):
    """`piles`: entrades de la pila (de dalt a baix) en cada pas. `directori`: True si hi ha canvis."""
    s = escena(key, 2, 230, etiqueta_svg)
    s.add(IN.caixa1(WX, 20, IN.AREES[0]))
    # un sol calaix per a cada contingut: si no canvia entre passos, no s'apaga ni es torna a encendre
    for brut in (True, False):
        quan = {n for n, b in enumerate(directori) if b == brut}
        if quan:
            s.add(IN.calaix(WX, 116, [("Modified", "r"), ("README.md", "r")] if brut else [("nothing to", "n"), ("commit", "n")]),
                  vis=quan)
    s.add(IN.text(PX, 36, "Reserves de canvis (stash)", "ent"))
    for n, pila in enumerate(piles):
        if not pila:
            s.add(f'<rect class="res" x="{PX-110}" y="50" width="220" height="48" rx="8" style="fill:none;stroke-dasharray:5 4"/>'
                  f'<text class="ent" x="{PX}" y="79">buida</text>', vis={n})
    for lletra in "ABC":
        llocs = [pila.index(lletra) if lletra in pila else None for pila in piles]
        if llocs == [None, None]:
            continue
        base = next(i for i in llocs if i is not None)
        # en el pop les reserves que queden no pugen: es queden al seu lloc i només es renumeren
        fixa = key in ("asp", "asd")
        move = {n: (0, 0 if fixa else ALT * (i - base)) for n, i in enumerate(llocs) if i is not None}
        y = 50 + ALT * base
        # una reserva nova baixa un poc des de dalt (sense creuar la fletxa) i es fa opaca, per col·locar-se dalt de tot
        entra = llocs[0] is None
        if entra:
            move[0] = (0, -18)
        # només canvia el número: `stash@{`, `}: Canvi X` i la nota es mouen amb la reserva i hi ha un dígit per a cada posició
        cw = 8.4                                         # amplada d'un caràcter de 14 px en monoespaiada
        x0 = PX - 18 * cw / 2                           # «stash@{n}: Canvi X» té 18 caràcters
        ex = dict(move=(dict(move) if not entra else {**move}), entra=entra)
        quan_tot = {n for n, i in enumerate(llocs) if i is not None}
        esv = fixa and llocs[-1] is None             # reserva eliminada: es manté i només canvia d'estil
        if esv:
            quan_tot = set(range(len(llocs)))
        c = " esv" if esv else ""
        s.add(f'<text class="res-t{c}" style="text-anchor:start" x="{x0:.1f}" y="{50 + ALT * base + 21}">stash@{{</text>'
              f'<text class="res-t{c}" style="text-anchor:start" x="{x0 + 8 * cw:.1f}" y="{50 + ALT * base + 21}">}}: {MISSATGES[lletra]}</text>'
              f'<text class="res-s{c}" x="{PX}" y="{50 + ALT * base + 38}">README.md modificat</text>', vis=quan_tot, **ex)
        for i in range(3):
            quan = {n for n, lloc in enumerate(llocs) if lloc == i}
            if esv and quan:
                quan = set(range(len(llocs)))        # el número de la reserva eliminada es manté
            if quan:
                s.add(f'<text class="res-t{c}" style="text-anchor:start" x="{x0 + 7 * cw:.1f}" y="{50 + ALT * base + 21}">{i}</text>',
                      vis=quan, **ex)
        s.add(f'<rect class="res{" nova" if entra else ""}{c}" x="{PX-110}" y="{y}" width="220" height="48" rx="8" style="fill-opacity:.35"/>',
              vis=quan_tot, move=move, entra=entra)
    if key in ("asp", "asd"):      # la reserva eliminada es queda al seu lloc, atenuada, i entra la nota «eliminada»
        s.add(f'<text class="res-s" x="{PX}" y="88">eliminada</text>', vis={1})
    if key == "asa":      # la reserva que s'aplica (la de dalt de tot) es ressalta amb la vora taronja
        s.add(f'<rect class="res nova" x="{PX-110}" y="50" width="220" height="48" rx="8" style="fill:none"/>', vis={1})
    x1, x2 = WX + 90, PX - 118
    if not cap_a_la_pila:
        x1, x2 = x2, x1
    if key == "asd":      # descartar no mou res al Directori de treball: només l'ordre, sense fletxa
        s.add(IN.text((x1 + x2) / 2, 78, ordre), vis={1})
    else:
        s.add(IN.fletxa(x1, x2, 74, ordre), vis={1})      # apunta a la reserva de dalt de tot, la `stash@{0}`
    return s


STASH = [
    ("ast", "git stash guarda els canvis del Directori de treball en una reserva", ([], ["A"]), (True, False),
     'git stash -m "Canvi A"', True),
    ("asm", "Una reserva nova ocupa la posició 0 i desplaça les altres", (["B", "A"], ["C", "B", "A"]), (True, False),
     'git stash -m "Canvi C"', True),
    ("asa", "git stash apply recupera els canvis i manté la reserva", (["C", "B", "A"], ["C", "B", "A"]), (False, True),
     "git stash apply", False),
    ("asd", "git stash drop esborra la reserva sense recuperar-ne els canvis", (["C", "B", "A"], ["B", "A"]), (False, False),
     "git stash drop", False),
    ("asp", "git stash pop recupera els canvis i esborra la reserva", (["C", "B", "A"], ["B", "A"]), (False, True),
     "git stash pop", False),
]

# (escena, carpeta)
AMB_PASSOS = [(escena_amend(), "amend"), (escena_cherrypick(), "cherrypick"), (escena_etiquetes(), "etiquetes"),
              (escena_revert(), "revert"), (escena_squash(), "squash"), (escena_reset(), "reset")]
AMB_PASSOS += [(escena_stash(*dades), "stash") for dades in STASH]
RESUM = escena_resum_reset()
SCENES = [s for s, _ in AMB_PASSOS] + [RESUM]


def write():
    for s, carpeta in AMB_PASSOS:
        # la figura s'obri en l'últim pas, el resultat de l'ordre
        (IMG / carpeta / f"escena_{s.key}_{s.n}.html").write_text(s.figura(s.n), encoding="utf-8")
    (IMG / "reset" / f"escena_{RESUM.key}.html").write_text(IN.RM.estatic(RESUM)[0], encoding="utf-8")
