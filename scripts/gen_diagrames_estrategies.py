#!/usr/bin/env python3
"""Diagrames del bloc 5 (estratègies de ramificació): històries abstractes de commits sense missatge.

Colors, els mateixos en tots: `main` en rosa (n), `develop` en blau (m), `feature/*` en lila (b),
`release/*` en verd (r) i `hotfix/*` en taronja (p).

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
    s.add(AV.etiqueta(xs[1] + 1, Y - 72, "v1.1.0"))
    s.add(stem(xs[1], Y - 59, xs[1], Y - 36 - B.HH - 2))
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
    s.add(edge_up((xb[0], YB), 330, YD - B.HH - B.GAP, "b") + nd(xb[0], YB, "b"))
    s.add(edge_h((xb[1], YB), (xb[0], YB), "b") + nd(xb[1], YB, "b"))
    # feature/A: ix del primer commit de develop, cap avall
    xa = (220, 330, 440)
    s.add(edge_down((xa[0], YA), 110, YD + B.HH + B.GAP, "b") + nd(xa[0], YA, "b"))
    for i in (1, 2):
        s.add(edge_h((xa[i], YA), (xa[i - 1], YA), "b") + nd(xa[i], YA, "b"))
    etiqueta_de(s, d[3], YD, "develop", "m")
    etiqueta_de(s, xb[1], YB, "feature/B", "b")
    etiqueta_de(s, xa[2], YA, "feature/A", "b")
    return s


def escena_merge_no_ff():
    s = AV.escena("enf", 3, 270, "git merge --no-ff crea un commit de fusió que manté la branca visible")
    YD, YF = 130, 220
    d = (70, 165, 260, 355)
    M = 545
    for i, x in enumerate(d):
        s.add((edge_h((x, YD), (d[i - 1], YD), "m") if i else "") + nd(x, YD, "m"))
    f = (260, 355, 450)
    s.add(edge_down((f[0], YF), d[1], YD + B.HH + B.GAP, "b") + nd(f[0], YF, "b"))
    for i in (1, 2):
        s.add(edge_h((f[i], YF), (f[i - 1], YF), "b") + nd(f[i], YF, "b"))
    s.add(edge_h((M, YD), (d[3], YD), "m") + nd(M, YD, "m"), vis={1, 2})
    s.add(edge_merge((f[2], YF), (M, YD), "b"), vis={1, 2})
    etiqueta_de(s, d[3], YD, "develop", "m", mou={1: (M - d[3], 0), 2: (M - d[3], 0)})
    etiqueta_de(s, f[2], YF, "feature/A", "b", passos={0, 1})
    AV.notes(s, ("Estat inicial", "develop i feature/A han avançat per separat"),
             ("git merge --no-ff feature/A", "Es crea un commit de fusió en develop"),
             ("git branch -D feature/A", "Els commits es conserven en develop"))
    return s


# ============================================================================ procés d'integració
# `develop` dalt i `feature/A` baix. Les etiquetes de develop van damunt dels commits i les de la funcionalitat davall.
ID, IF = 180, 270
C0, D1, F2, MF, FI = 90, 200, 310, 420, 530
SOBRE, SOTA = ID - 36, IF + 36


def baixada(src, dst, lane):
    """Del commit de develop `src` cap al commit de fusió `dst` de la branca de funcionalitat."""
    (sx, sy), (dx, dy) = src, dst
    x1, y1, x2, y2 = sx, sy + B.HH + B.GAP, dx - 13, dy - 13
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    d = f"M{x1},{y1} Q{x1},{my} {mx},{my} Q{x2 - 24},{my} {x2},{y2}"
    return f'<path class="edge e-{lane}" pathLength="100" d="{d}"/>'


def etiqueta_head(s, pals, nom, lane, pos, vis="all", head=()):
    """Etiqueta unida amb un pal al commit. `pos[pas]` = (x, y del commit, davall?, pis).

    `pis` 1 la puja un nivell, per deixar lloc a una altra del mateix commit. En els passos de `head`,
    porta `HEAD` a l'altra banda, unida a l'etiqueta.
    Els pals s'apunten en `pals` ({svg: passos}) i s'afigen al final.
    """
    def lloc(p):
        x, y, davall, pis = pos[p]
        sg = -1 if davall else 1
        return x, y, y - (36 + 32 * pis) * sg, sg
    x0, _, y0, _ = lloc(0)
    mou = {p: (lloc(p)[0] - x0, lloc(p)[2] - y0) for p in pos}
    estats = set(pos) if vis == "all" else set(vis)
    for p in sorted(estats):
        x, y, ty, sg = lloc(p)
        # la d'un pis amunt arriba només fins a la de baix: dos pals superposats es veurien més gruixuts
        fi = ty + 20 * sg if pos[p][3] else y - (B.HH + 2) * sg
        pals.setdefault(stem(x, ty + 12 * sg, x, fi), set()).add(p)
        if p in head:
            pals.setdefault(stem(x, ty - 20 * sg, x, ty - 12 * sg), set()).add(p)
    s.add(tag(x0, y0, nom, lane), vis=estats, move=mou)


def per_eixos(s, junts):
    """Les etiquetes es mouen primer en un eix i després en l'altre, perquè no es tapen quan es creuen.

    La que puja un pis ho fa abans de desplaçar-se; la que baixa, després. `origin/develop` espera que
    `develop` li deixe el lloc. `junts` són els passos en què les dues comparteixen commit.
    """
    css, regles = s.css, []
    for e in s.els:
        nom = next((n for n in ("origin/develop", "develop", "HEAD") if f">{n}</text>" in e["svg"]), None)
        if not nom or not e["move"]:
            continue
        dx = dy = 0
        for p in range(s.n + 1):
            dx, dy = e["move"].get(p, (dx, dy))
            if p not in e["vis"]:
                continue
            if nom == "origin/develop":
                tx, ty = (.3, 0) if p in junts else (0, .35)
            else:
                tx, ty = (.25, 0) if p in junts else (0, .35)
            regles.append(f'.dg[data-esc="{s.key}"][data-pas="{p}"] .{e["cls"]} {{ transform: translate({dx:.1f}px, 0px); '
                          f'translate: 0px {dy:.1f}px; transition: opacity .35s ease .3s, '
                          f'transform .5s ease {tx}s, translate .3s ease {ty}s; }}')
    s.css = lambda: css() + "\n" + "\n".join(regles)


# els sis estats de cada diagrama: (ordre o títol, efecte) que es mostra dins del dibuix
def textos(tecnica):
    rebase = tecnica.startswith("rebase")
    actualitza = (("git rebase develop", "Els commits es tornen a aplicar damunt de develop") if rebase
                  else ("git merge --no-ff develop", "Un commit de fusió porta els canvis a feature/A"))
    integra = {"squash": ("git merge --squash --ff-only feature/A", "Tots els canvis en un únic commit, amb git commit"),
               "no-ff": ("git merge --no-ff feature/A", "Un commit de fusió manté la branca visible"),
               "rebase-ff": ("git merge --ff-only feature/A", "develop avança fins a feature/A"),
               "rebase-no-ff": ("git merge --no-ff feature/A", "Un commit de fusió marca la integració")}[tecnica]
    return [("Estat inicial", "En el remot hi ha un commit nou"),
            ("git pull --ff-only", "Es descarrega el commit nou i develop avança"),
            actualitza, integra,
            ("git push", "origin/develop avança fins a develop"),
            ("git branch -D feature/A", "S'elimina la branca de funcionalitat")]


def proces(key, tecnica):
    rebase = tecnica.startswith("rebase")
    s = AV.escena(key, 6, 450 if tecnica == "rebase-no-ff" else 360, f"Procés d'integració d'una branca de funcionalitat amb {tecnica}")
    AV.notes(s, *textos(tecnica))
    tots = range(6)
    # sense la branca, amb squash els commits de la funcionalitat queden orfes; en la resta, continuen en develop
    orfes = {5} if tecnica == "squash" else set()

    s.add(nd(C0, ID, "m"))
    # el commit nou: abans del pull només és en el remot, i es veu atenuat
    s.add(edge_h((D1, ID), (C0, ID), "m") + nd(D1, ID, "m"), dim={0})
    s.add(f'<text class="msg" x="{D1}" y="{ID + 32}">al remot</text>', vis={0})

    # amb `rebase` + `no-ff` la còpia dels commits va a una fila intermèdia, i els originals ja comencen més avall
    y_orig = IF + 90 if tecnica == "rebase-no-ff" else IF
    originals = (edge_down((D1, y_orig), C0, ID + B.HH + B.GAP, "b") + nd(D1, y_orig, "b"),
                 edge_h((F2, y_orig), (D1, y_orig), "b") + nd(F2, y_orig, "b"))
    if tecnica == "rebase-ff":
        # la història queda lineal: els commits nous van a continuació de develop i els originals queden de fantasma
        for svg in originals:
            s.add(svg, dim=range(2, 6))
        s.add(edge_h((F2, ID), (D1, ID), "b") + nd(F2, ID, "b"), vis=range(2, 6), recolor={5: "m"})
        s.add(edge_h((MF, ID), (F2, ID), "b") + nd(MF, ID, "b"), vis=range(2, 6), recolor={5: "m"})
    elif rebase:
        for svg in originals:
            s.add(svg, dim=range(2, 6))
        s.add(edge_down((F2, IF), D1, ID + B.HH + B.GAP, "b") + nd(F2, IF, "b"), vis=range(2, 6))
        s.add(edge_h((MF, IF), (F2, IF), "b") + nd(MF, IF, "b"), vis=range(2, 6))
    else:
        for svg in originals:
            s.add(svg, dim=orfes)
        s.add(nd(MF, IF, "b"), vis=range(2, 6), dim=orfes)
        # una aresta que es dibuixa no pot ser la mateixa que després s'atenua: mentre es dibuixa es veuria
        # discontínua. Per això hi ha una còpia que es dibuixa i una altra que, un pas abans de quedar orfa,
        # es posa damunt sense notar-se i després s'atenua com la resta.
        for aresta in (edge_h((MF, IF), (F2, IF), "b"), baixada((D1, ID), (MF, IF), "m")):
            s.add(aresta, vis=set(range(2, 6)) - orfes)
            if orfes:
                s.add(aresta, vis=orfes | {min(orfes) - 1}, dim=orfes)

    if tecnica == "rebase-ff":
        fi, y_fi = MF, ID
    else:
        fi, y_fi = FI, ID
        unio = edge_h((FI, ID), (D1, ID), "m") + nd(FI, ID, "m")
        if tecnica != "squash":
            unio += edge_merge((MF, IF), (FI, ID), "b")
        s.add(unio, vis=range(3, 6))
    if tecnica == "squash":
        x0, xe, punta = MF + 38, FI, ID + B.HH + 5
        s.add(f'<rect class="agrupa" x="{D1 - 38}" y="{IF - 20}" width="{x0 - D1 + 38}" height="40" rx="20"/>', vis={3, 4})
        s.add(f'<path class="agrupa-f" d="M{x0},{IF} L{xe - 14},{IF} Q{xe},{IF} {xe},{IF - 14} L{xe},{punta + 8}"/>'
              f'<path class="agrupa-p" d="M{xe},{punta} L{xe - 6.5},{punta + 11} L{xe + 6.5},{punta + 11} Z"/>', vis={3, 4})

    remot = {p: (C0, ID) if p == 0 else (D1, ID) if p < 4 else (fi, y_fi) for p in tots}
    local = {p: (C0, ID) if p == 0 else (D1, ID) if p < 3 else (fi, y_fi) for p in tots}
    # quan comparteixen commit: `origin/develop` baix, `develop` damunt i `HEAD` dalt de tot
    # un pal que no canvia d'un pas a l'altre, encara que siga d'una altra etiqueta, és un sol element:
    # així no s'apaga i torna a aparéixer
    pals = {}
    etiqueta_head(s, pals, "develop", "m", {p: (*local[p], False, int(local[p] == remot[p])) for p in tots},
                  head={1, 3, 4, 5})
    etiqueta_head(s, pals, "origin/develop", "o", {p: (*remot[p], False, 0) for p in tots})
    # amb `rebase` + `ff-only` la branca queda en la mateixa línia que develop
    y_feat = ID if tecnica == "rebase-ff" else IF
    feat = {p: (F2, y_orig, True, 0) if p < 2 else (MF, y_feat, True, 0) for p in tots}
    etiqueta_head(s, pals, "feature/A", "b", feat, vis=range(5), head={0, 2})
    # una sola `HEAD`, que es mou entre branques: a l'altra banda de l'etiqueta de la branca actual
    def lloc_head(p):
        if p in {1, 3, 4, 5}:
            return local[p][0], local[p][1] - 68 - 32 * int(local[p] == remot[p])
        return feat[p][0], feat[p][1] + 68
    x0, y0 = lloc_head(0)
    s.add(tag(x0, y0, "HEAD", "h"), move={p: (lloc_head(p)[0] - x0, lloc_head(p)[1] - y0) for p in tots})
    for pal, quan in pals.items():
        s.add(pal, vis=quan)
    per_eixos(s, {p for p in tots if local[p] == remot[p]})
    return s


PROCES = [proces("eis", "squash"), proces("eim", "no-ff"), proces("eir", "rebase-ff"), proces("ein", "rebase-no-ff")]


# ============================================================================ Gitflow
EXTRA_CSS += [".dg-a .n-r { fill: var(--c-note); } .dg-a .e-r { stroke: var(--c-note); } .dg-a .t-r { fill: var(--c-note); }"]


# el dibuix de Gitflow és més ample que la resta i s'escala més: el text del pas va més gran
EXTRA_CSS.append('.dg-a[data-esc="egf"] .dg-svg .n1 { font-size: 20px; } .dg-a[data-esc="egf"] .dg-svg .n2 { font-size: 17px; }')


def unio_avall(src, dst, lane):
    """Del commit d'una branca superior fins al commit de fusió (cap avall a la dreta)."""
    (sx, sy), (dx, dy) = src, dst
    d = f"M{sx+B.HW+B.GAP},{sy} L{dx-B.RAD},{sy} Q{dx},{sy} {dx},{sy+B.RAD} L{dx},{dy-B.HH-B.GAP}"
    return f'<path class="edge e-{lane}" pathLength="100" d="{d}"/>'


def escena_gitflow(key="egf"):
    """Vista general de Gitflow: el nom de cada branca va fix a l'esquerra del seu carril."""
    s = B.Scene(key, [("", "")] * 6, 900, 545, "Branques de Gitflow i com es fusionen entre elles")
    YM, YH, YR, YD, YA, YB, YC = 110, 185, 250, 320, 390, 450, 510
    textos = (("feature/*", "develop parteix de main, i cada funcionalitat parteix de develop"),
             ("git merge --no-ff feature/*", "Les funcionalitats s'integren en develop"),
             ("release/*", "Es prepara la versió a partir de develop"),
             ("git merge --no-ff release/v1.2.0", "La versió s'integra en main i en develop"),
             ("feature/C", "Es continua desenvolupant a partir de develop"),
             ("hotfix/*", "La correcció parteix de main i torna a main i a develop"))
    for n, (l1, l2) in enumerate(textos):      # centrades en l'amplada d'este diagrama
        s.note(n, l1, l2, 450, 26)

    def carril(nom, tipus, y, des=0):
        s.add(tag(74, y, nom, tipus), vis=range(des, 6))

    def versio(x, nom, des=0):
        s.add(stem(x - 22, YM - 24, x - 8, YM - 8) + AV.etiqueta(x - 44, YM - 36, nom), vis=range(des, 6))

    def commit(x, y, lane, aresta="", des=0):
        s.add(aresta + nd(x, y, lane), vis=range(des, 6))

    carril("main", "n", YM)
    carril("develop", "m", YD)
    carril("feature/A", "b", YA)
    carril("feature/B", "b", YB)
    carril("release/v1.2.0", "r", YR, 2)
    carril("feature/C", "b", YC, 4)
    carril("hotfix/issue-241", "p", YH, 5)

    c0 = (150, YM)
    commit(*c0, "n")
    versio(c0[0], "v1.1.0")
    # al principi només hi ha un tronc recte que ix de main: passa del color de develop al de les funcionalitats
    s.add(f'<defs><linearGradient id="{key}-tronc" gradientUnits="userSpaceOnUse" x1="0" y1="{YD - B.RAD}" x2="0" y2="{YD + 40}">'
          f'<stop offset="0" style="stop-color: var(--c-main)"/><stop offset="1" style="stop-color: var(--c-b)"/></linearGradient></defs>'
          f'<path class="edge" pathLength="100" style="stroke: url(#{key}-tronc) var(--c-b)" d="M{c0[0]},{YM + B.HH + B.GAP} L{c0[0]},{YB - B.RAD}"/>')
    a1, a2, b1, b2 = (290, YA), (360, YA), (360, YB), (430, YB)
    commit(*a1, "b", edge_down(a1, c0[0], YA - B.RAD, "b"))
    commit(*a2, "b", edge_h(a2, a1, "b"))
    commit(*b1, "b", edge_down(b1, c0[0], YB - B.RAD, "b"))
    commit(*b2, "b", edge_h(b2, b1, "b"))
    m1, m2 = (430, YD), (500, YD)
    commit(*m1, "m", edge_down(m1, c0[0], YM + B.HH + B.GAP, "m") + B.edge_merge(a2, m1, "b"), 1)
    commit(*m2, "m", edge_h(m2, m1, "m") + B.edge_merge(b2, m2, "b"), 1)
    r1 = (570, YR)
    commit(*r1, "r", edge_up(r1, m2[0], YD - B.HH - B.GAP, "r"), 2)
    n1, m3 = (640, YM), (640, YD)
    commit(*n1, "n", edge_h(n1, c0, "n") + B.edge_merge(r1, n1, "r"), 3)
    commit(*m3, "m", edge_h(m3, m2, "m") + unio_avall(r1, m3, "r"), 3)
    versio(n1[0], "v1.2.0", 3)
    c1, c2 = (710, YC), (780, YC)
    commit(*c1, "b", edge_down(c1, m3[0], YD + B.HH + B.GAP, "b"), 4)
    commit(*c2, "b", edge_h(c2, c1, "b"), 4)
    h1, n2, m4 = (740, YH), (810, YM), (870, YD)
    commit(*h1, "p", edge_down(h1, n1[0] + 34, YM, "p"), 5)
    commit(*n2, "n", edge_h(n2, n1, "n") + B.edge_merge(h1, n2, "p"), 5)
    commit(*m4, "m", edge_h(m4, m3, "m") + unio_avall(h1, m4, "p"), 5)
    versio(n2[0], "v1.2.1", 5)
    return s


GITFLOW = escena_gitflow()
# ============================================================================ tècniques d'integració
# Mateixa disposició en les quatre, per a poder comparar-les: `develop` dalt i `feature/A` baix.
TD, TF = 150, 240
TX = (90, 180, 270, 360, 450, 540, 630, 720)


def tecnica(key, w, h, titol, textos):
    """Escena d'una tècnica d'integració, amb el text de cada pas."""
    n = len(textos)
    s = B.Scene(key, [("", "")] * n, w, h, titol)
    for p, (l1, l2) in enumerate(textos):
        s.note(p, l1, l2, w / 2, 24)
    return s


def etiquetes(s, local, feat, head, borrada=(), dev_davall=False, feat_davall=True):
    """`develop` damunt del commit, `feature/A` davall i una sola `HEAD`, a l'altra banda de la branca actual."""
    tots = range(s.n + 1)
    pals = {}
    etiqueta_head(s, pals, "develop", "m", {p: (*local[p], dev_davall, 0) for p in tots},
                  head={p for p in tots if head[p] == "develop"})
    etiqueta_head(s, pals, "feature/A", "b", {p: (*feat[p], feat_davall, 0) for p in tots},
                  vis=set(tots) - set(borrada), head={p for p in tots if head[p] != "develop"})

    def lloc(p):
        x, y = local[p] if head[p] == "develop" else feat[p]
        return x, y + (68 if (dev_davall if head[p] == "develop" else feat_davall) else -68)
    x0, y0 = lloc(0)
    s.add(tag(x0, y0, "HEAD", "h"), move={p: (lloc(p)[0] - x0, lloc(p)[1] - y0) for p in tots})
    for pal, quan in pals.items():
        s.add(pal, vis=quan)


def comuns(s, nous):
    """Els commits comuns i els `nous` commits que `develop` té des que es va crear la funcionalitat."""
    s.add(nd(TX[0], TD, "m"))
    for i in range(1, 2 + nous):
        s.add(edge_h((TX[i], TD), (TX[i - 1], TD), "m") + nd(TX[i], TD, "m"))


def originals(s, y, dim=()):
    s.add(edge_down((TX[2], y), TX[1], TD + B.HH + B.GAP, "b") + nd(TX[2], y, "b"), dim=dim)
    for i in (3, 4):
        s.add(edge_h((TX[i], y), (TX[i - 1], y), "b") + nd(TX[i], y, "b"), dim=dim)


def ajunta(s, ultim, desti, vis):
    """Requadre dels commits que s'ajunten i fletxa fins al commit únic."""
    x0, xe, punta = TX[ultim] + 38, TX[desti], TD + B.HH + 5
    s.add(f'<rect class="agrupa" x="{TX[2] - 38}" y="{TF - 20}" width="{x0 - TX[2] + 38}" height="40" rx="20"/>', vis=vis)
    s.add(f'<path class="agrupa-f" d="M{x0},{TF} L{xe - 14},{TF} Q{xe},{TF} {xe},{TF - 14} L{xe},{punta + 8}"/>'
          f'<path class="agrupa-p" d="M{xe},{punta} L{xe - 6.5},{punta + 11} L{xe + 6.5},{punta + 11} Z"/>', vis=vis)


BORRA_INTEGRADA = ("git branch -D feature/A", "Els commits es conserven en develop")
REBASE = ("git rebase develop", "Els commits es tornen a aplicar damunt de develop")
INICI = ("Estat inicial", "develop i feature/A han avançat per separat")


def tecnica_rebase_ff():
    s = tecnica("ir", 720, 345, "rebase i merge --ff-only",
                (INICI, REBASE, ("git merge --ff-only feature/A", "develop avança: la història queda lineal"), BORRA_INTEGRADA))
    comuns(s, 2)
    originals(s, TF, dim={1, 2, 3})
    for i in (4, 5, 6):
        s.add(edge_h((TX[i], TD), (TX[i - 1], TD), "b") + nd(TX[i], TD, "b"), vis={1, 2, 3}, recolor={3: "m"})
    fi = (TX[6], TD)
    etiquetes(s, [(TX[3], TD), (TX[3], TD), fi, fi], [(TX[4], TF), fi, fi, fi],
              ["feature", "feature", "develop", "develop"], borrada={3})
    return s


def baixa_a_develop(x0, y, xv, yd, lane):
    """D'un commit d'una fila superior al commit de fusió: baixa en `xv`, a l'esquerra de les etiquetes de develop."""
    return (f'<path class="edge e-{lane}" pathLength="100" d="M{x0 + B.HW + B.GAP},{y} L{xv - B.RAD},{y} Q{xv},{y} {xv},{y + B.RAD} '
            f'L{xv},{yd - B.RAD} Q{xv},{yd} {xv + B.RAD},{yd}"/>')


def tecnica_rebase_no_ff():
    # `feature/A` i `HEAD` van damunt dels commits i `develop` davall, perquè no quede espai buit baix
    s = tecnica("in", 800, 340, "rebase i merge --no-ff",
                (("Estat inicial", "feature/B ja s'ha integrat en develop amb un commit de fusió"), REBASE,
                 ("git merge --no-ff feature/A", "Un commit de fusió marca la integració"), BORRA_INTEGRADA))
    # amb `no-ff` en develop no hi ha commits solts: cada avanç és la fusió d'una funcionalitat, per la fila de dalt
    tb, d, f = 150, 220, 315      # files: les funcionalitats integrades, develop i els commits originals
    s.add(nd(TX[0], d, "m"))
    s.add(edge_up((TX[1], tb), TX[0], d - B.HH - B.GAP, "b") + nd(TX[1], tb, "b"))
    s.add(edge_h((TX[2], tb), (TX[1], tb), "b") + nd(TX[2], tb, "b"))
    s.add(baixa_a_develop(TX[2], tb, TX[3] - 50, d, "b"))
    s.add(edge_h((TX[3], d), (TX[0], d), "m") + nd(TX[3], d, "m"))
    # feature/A va partir del mateix commit que feature/B
    s.add(edge_down((TX[2], f), TX[0], d + B.HH + B.GAP, "b") + nd(TX[2], f, "b"), dim={1, 2, 3})
    for i in (3, 4):
        s.add(edge_h((TX[i], f), (TX[i - 1], f), "b") + nd(TX[i], f, "b"), dim={1, 2, 3})
    # els commits nous queden en la mateixa fila que la funcionalitat anterior
    s.add(edge_up((TX[4], tb), TX[3], d - B.HH - B.GAP, "b") + nd(TX[4], tb, "b"), vis={1, 2, 3})
    for i in (5, 6):
        s.add(edge_h((TX[i], tb), (TX[i - 1], tb), "b") + nd(TX[i], tb, "b"), vis={1, 2, 3})
    s.add(baixa_a_develop(TX[6], tb, TX[7] - 40, d, "b")
          + edge_h((TX[7], d), (TX[3], d), "m") + nd(TX[7], d, "m"), vis={2, 3})
    etiquetes(s, [(TX[3], d), (TX[3], d), (TX[7], d), (TX[7], d)], [(TX[4], f), (TX[6], tb), (TX[6], tb), (TX[6], tb)],
              ["feature", "feature", "develop", "develop"], borrada={3}, dev_davall=True, feat_davall=False)
    return s


ESBORRA = ("git branch -D feature/A", "Els commits originals queden orfes")


def tecnica_squash():
    s = tecnica("is", 720, 345, "merge --squash",
                (("Estat inicial", "feature/A té tres commits"),
                 ("git merge --squash --ff-only feature/A", "Tots els canvis en un únic commit, amb git commit"),
                 ESBORRA))
    comuns(s, 0)
    originals(s, TF, dim={2})
    s.add(edge_h((TX[5], TD), (TX[1], TD), "m") + nd(TX[5], TD, "m"), vis={1, 2})
    ajunta(s, 4, 5, vis={1})
    etiquetes(s, [(TX[1], TD), (TX[5], TD), (TX[5], TD)], [(TX[4], TF)] * 3, ["develop"] * 3, borrada={2})
    return s


def tecnica_no_ff_squash():
    s = tecnica("im", 730, 345, "merge --no-ff i merge --squash",
                (INICI, ("git merge --no-ff develop", "Els canvis de develop passen a feature/A"),
                 ("git merge --squash --ff-only feature/A", "Tots els canvis en un únic commit, amb git commit"),
                 ESBORRA))
    comuns(s, 2)
    originals(s, TF, dim={3})
    s.add(nd(TX[5], TF, "b"), vis={1, 2, 3}, dim={3})
    for aresta in (edge_h((TX[5], TF), (TX[4], TF), "b"), baixada((TX[3], TD), (TX[5], TF), "m")):
        s.add(aresta, vis={1, 2})
        s.add(aresta, vis={2, 3}, dim={3})
    s.add(edge_h((TX[7] - 70, TD), (TX[3], TD), "m") + nd(TX[7] - 70, TD, "m"), vis={2, 3})
    x0, xe, punta = TX[5] + 38, TX[7] - 70, TD + B.HH + 5
    s.add(f'<rect class="agrupa" x="{TX[2] - 38}" y="{TF - 20}" width="{x0 - TX[2] + 38}" height="40" rx="20"/>', vis={2})
    s.add(f'<path class="agrupa-f" d="M{x0},{TF} L{xe - 14},{TF} Q{xe},{TF} {xe},{TF - 14} L{xe},{punta + 8}"/>'
          f'<path class="agrupa-p" d="M{xe},{punta} L{xe - 6.5},{punta + 11} L{xe + 6.5},{punta + 11} Z"/>', vis={2})
    fi = (TX[7] - 70, TD)
    etiquetes(s, [(TX[3], TD), (TX[3], TD), fi, fi], [(TX[4], TF)] + [(TX[5], TF)] * 3,
              ["feature", "feature", "develop", "develop"], borrada={3})
    return s


# el text de cada pas va més gran, perquè estos dibuixos són amples i s'escalen més
EXTRA_CSS.append(", ".join(f'.dg-a[data-esc="{k}"] .dg-svg .n1' for k in ("ir", "in", "is", "im")) + " { font-size: 19px; }")
EXTRA_CSS.append(", ".join(f'.dg-a[data-esc="{k}"] .dg-svg .n2' for k in ("ir", "in", "is", "im")) + " { font-size: 16px; }")


TECNIQUES = [tecnica_rebase_ff(), tecnica_rebase_no_ff(), tecnica_squash(), tecnica_no_ff_squash()]


# ============================================================================ llançament i correcció
def rames(s, branques, head):
    """Etiquetes de branca amb una sola `HEAD`. `branques` = {nom: (lane, {pas: (x, y, davall?, pis)})}.

    Els passos que no apareixen en una branca són els que encara no existeix o ja s'ha eliminat.
    """
    tots = range(s.n + 1)
    pals = {}
    for nom, (lane, pos) in branques.items():
        # les posicions dels passos on no existeix només serveixen per a calcular el moviment
        plena = {p: pos.get(p, pos[min(pos, key=lambda q: abs(q - p))]) for p in tots}
        etiqueta_head(s, pals, nom, lane, plena, vis=set(pos), head={p for p in pos if head[p] == nom})

    def lloc(p):
        x, y, davall, pis = branques[head[p]][1][p]
        return x, y + (68 + 32 * pis) * (1 if davall else -1)
    x0, y0 = lloc(0)
    s.add(tag(x0, y0, "HEAD", "h"), move={p: (lloc(p)[0] - x0, lloc(p)[1] - y0) for p in tots})
    for pal, quan in pals.items():
        # els pals de les branques que no existeixen en eixe pas no es dibuixen
        s.add(pal, vis=quan)


RX = (80, 200, 320, 440, 560)


def escena_llancament():
    s = AV.escena("rel", 5, 270, "Integració d'una branca de llançament")
    Y = 190
    nou = {1, 2, 3, 4}
    for i in range(4):
        lane = "n" if i < 2 else "m"
        s.add((edge_h((RX[i], Y), (RX[i - 1], Y), lane) if i else "") + nd(RX[i], Y, lane),
              recolor={3: "n", 4: "n"} if i >= 2 else None)
    s.add(edge_h((RX[4], Y), (RX[3], Y), "r") + nd(RX[4], Y, "r"), vis=nou, recolor={3: "n", 4: "n"})
    s.add(AV.etiqueta(RX[1], Y + 34, "v1.1.0"))
    s.add(AV.etiqueta(RX[4], Y + 34, "v1.2.0"), vis={3, 4})
    d, f = (RX[3], Y, False), (RX[4], Y, False)
    rames(s, {"main": ("n", {0: (RX[1], Y, False, 0), 1: (RX[1], Y, False, 0), 2: (RX[1], Y, False, 0),
                             3: (*f, 2), 4: (*f, 1)}),
              "develop": ("m", {0: (*d, 0), 1: (*d, 0), 2: (*f, 1), 3: (*f, 1), 4: (*f, 0)}),
              "release/v1.2.0": ("r", {1: (*f, 0), 2: (*f, 0), 3: (*f, 0)})},
          ["develop", "release/v1.2.0", "develop", "main", "main"])
    AV.notes(s, ("Estat inicial", "develop té els canvis de la versió següent"),
             ("git checkout -b release/v1.2.0", "Es prepara el llançament en una branca pròpia"),
             ("git merge --ff-only release/v1.2.0", "develop incorpora els canvis del llançament"),
             ("git merge --ff-only develop", "main avança i s'etiqueta la versió"),
             ("git branch -d release/v1.2.0", "Els commits es conserven en main i develop"))
    return s


def escena_correccio(key="hot"):
    s = AV.escena(key, 5, 375, "Integració d'una branca de correcció")
    Y, YH = 160, 250
    for i in range(4):
        lane = "n" if i < 2 else "m"
        s.add((edge_h((RX[i], Y), (RX[i - 1], Y), lane) if i else "") + nd(RX[i], Y, lane))
    s.add(edge_down((RX[2], YH), RX[1], Y + B.HH + B.GAP, "p") + nd(RX[2], YH, "p"), vis={1, 2, 3, 4})
    s.add(edge_h((RX[4], Y), (RX[3], Y), "m") + edge_merge((RX[2], YH), (RX[4], Y), "p") + nd(RX[4], Y, "m"), vis={3, 4})
    s.add(AV.etiqueta(RX[1] - 48, Y + 34, "v1.2.0"))
    s.add(AV.etiqueta(RX[2], YH - 34, "v1.2.1"), vis={2, 3, 4})
    d, h = (RX[3], Y, False, 0), (RX[2], YH, True)
    m = (RX[1], Y, False, 0)
    rames(s, {"main": ("n", {0: m, 1: m, 2: (*h, 1), 3: (*h, 1), 4: (*h, 0)}),
              "develop": ("m", {0: d, 1: d, 2: d, 3: (RX[4], Y, False, 0), 4: (RX[4], Y, False, 0)}),
              "hotfix/issue-241": ("p", {1: (*h, 0), 2: (*h, 0), 3: (*h, 0)})},
          ["develop", "hotfix/issue-241", "main", "develop", "develop"])
    AV.notes(s, ("Estat inicial", "develop ha avançat des de l'última versió"),
             ("git checkout -b hotfix/issue-241 main", "Es corregeix l'error a partir de main"),
             ("git merge --ff-only hotfix/issue-241", "main avança i s'etiqueta la versió"),
             ("git merge --no-ff hotfix/issue-241", "develop incorpora la correcció amb un commit de fusió"),
             ("git branch -d hotfix/issue-241", "La correcció es conserva en main i develop"))
    return s


# ---------------------------------------------------------------------------- amb `merge --no-ff` (Gitflow)
# `main` dalt, `develop` baix i les branques temporals en la fila del mig. En `develop` no hi ha commits solts.
GX = tuple(range(95, 576, 80))
GM, GT, GD = 150, 250, 340


def colze(src, dst, lane):
    """Del commit `src` al commit de fusió `dst`: primer en horitzontal i després en vertical."""
    (sx, sy), (dx, dy) = src, dst
    sg = 1 if dy > sy else -1
    d = (f"M{sx + B.HW + B.GAP},{sy} L{dx - B.RAD},{sy} Q{dx},{sy} {dx},{sy + B.RAD * sg} "
         f"L{dx},{dy - (B.HH + B.GAP) * sg}")
    return f'<path class="edge e-{lane}" pathLength="100" d="{d}"/>'


def base_gitflow(s, lane_feat):
    """`develop` ix de `main` i ja té una funcionalitat integrada amb un commit de fusió."""
    s.add(nd(GX[0], GM, "n"))
    s.add(edge_down((GX[1], GD), GX[0], GM + B.HH + B.GAP, "m") + nd(GX[1], GD, "m"))
    s.add(edge_up((GX[2], GT), GX[1], GD - B.HH - B.GAP, lane_feat) + nd(GX[2], GT, lane_feat))
    s.add(baixa_a_develop(GX[2], GT, GX[3] - 45, GD, lane_feat))
    s.add(edge_h((GX[3], GD), (GX[1], GD), "m") + nd(GX[3], GD, "m"))


def versio(s, x, nom, vis="all"):
    s.add(AV.etiqueta(x - 48, GM + 34, nom), vis=vis)


def escena_llancament_gitflow():
    s = AV.escena("rgf", 5, 440, "Branca de llançament amb merge --no-ff")
    base_gitflow(s, "b")
    versio(s, GX[0], "v1.1.0")
    r, D, M = (GX[4], GT), (GX[5], GD), (GX[6], GM)
    s.add(edge_up(r, GX[3], GD - B.HH - B.GAP, "r") + nd(*r, "r"), vis={1, 2, 3, 4})
    s.add(edge_h(D, (GX[3], GD), "m") + colze(r, D, "r") + nd(*D, "m"), vis={2, 3, 4})
    s.add(edge_h(M, (GX[0], GM), "n") + colze(r, M, "r") + nd(*M, "n"), vis={3, 4})
    versio(s, M[0], "v1.2.0", vis={3, 4})
    m0, m1 = (GX[0], GM, False, 0), (*M, False, 0)
    d0, d1 = (GX[3], GD, True, 0), (*D, True, 0)
    rames(s, {"main": ("n", {0: m0, 1: m0, 2: m0, 3: m1, 4: m1}),
              "develop": ("m", {0: d0, 1: d0, 2: d1, 3: d1, 4: d1}),
              "release/v1.2.0": ("r", {p: (*r, False, 0) for p in (1, 2, 3)})},
          ["develop", "release/v1.2.0", "develop", "main", "main"])
    AV.notes(s, ("Estat inicial", "develop ja té les funcionalitats de la versió següent"),
             ("git checkout -b release/v1.2.0", "Es prepara el llançament en una branca pròpia"),
             ("git merge --no-ff release/v1.2.0", "develop incorpora els canvis del llançament"),
             ("git merge --no-ff release/v1.2.0", "main els incorpora i s'etiqueta la versió"),
             ("git branch -d release/v1.2.0", "Els commits es conserven en main i develop"))
    return s


def escena_correccio_gitflow():
    s = AV.escena("hgf", 5, 440, "Branca de correcció amb merge --no-ff")
    base_gitflow(s, "b")
    s.add(edge_h((GX[3], GM), (GX[0], GM), "n") + nd(GX[3], GM, "n"))
    versio(s, GX[3], "v1.2.0")
    h, M, D = (GX[4], GT), (GX[5], GM), (GX[6], GD)
    s.add(edge_down(h, GX[3], GM + B.HH + B.GAP, "p") + nd(*h, "p"), vis={1, 2, 3, 4})
    s.add(edge_h(M, (GX[3], GM), "n") + colze(h, M, "p") + nd(*M, "n"), vis={2, 3, 4})
    s.add(edge_h(D, (GX[3], GD), "m") + colze(h, D, "p") + nd(*D, "m"), vis={3, 4})
    versio(s, M[0], "v1.2.1", vis={2, 3, 4})
    m0, m1 = (GX[3], GM, False, 0), (*M, False, 0)
    d0, d1 = (GX[3], GD, True, 0), (*D, True, 0)
    rames(s, {"main": ("n", {0: m0, 1: m0, 2: m1, 3: m1, 4: m1}),
              "develop": ("m", {0: d0, 1: d0, 2: d0, 3: d1, 4: d1}),
              "hotfix/issue-241": ("p", {p: (*h, False, 0) for p in (1, 2, 3)})},
          ["develop", "hotfix/issue-241", "main", "develop", "develop"])
    AV.notes(s, ("Estat inicial", "develop ha avançat des de l'última versió"),
             ("git checkout -b hotfix/issue-241 main", "Es corregeix l'error a partir de main"),
             ("git merge --no-ff hotfix/issue-241", "main incorpora la correcció i s'etiqueta la versió"),
             ("git merge --no-ff hotfix/issue-241", "develop també incorpora la correcció"),
             ("git branch -d hotfix/issue-241", "La correcció es conserva en main i develop"))
    return s


# ---------------------------------------------------------------------------- llançament en cada estratègia lineal
BRANCA = "release/v1.2.0"
ESBORRA_REL = "git branch -d release/v1.2.0"
ETIQUETA_MAIN = ("git merge --ff-only develop", "main avança i s'etiqueta la versió")


def linia(s, xs, y, lanes, recolor=()):
    """Commits en horitzontal. Els de `recolor` passen al color de `main` en els dos últims passos."""
    for i, lane in enumerate(lanes):
        s.add((edge_h((xs[i], y), (xs[i - 1], y), lane) if i else "") + nd(xs[i], y, lane),
              recolor={3: "n", 4: "n"} if i in recolor else None)


def escena_llancament_squash():
    s = AV.escena("rsq", 5, 375, "Llançament amb merge --squash --ff-only")
    X = tuple(range(50, 591, 90))
    Y, YR = 190, 280
    linia(s, X, Y, "nnmm", recolor={2, 3})
    r1, r2, sq = (X[4], YR), (X[5], YR), (X[6], Y)
    for tros in (edge_down(r1, X[3], Y + B.HH + B.GAP, "r") + nd(*r1, "r"), edge_h(r2, r1, "r") + nd(*r2, "r")):
        s.add(tros, vis={1, 2, 3, 4}, dim={4})
    s.add(edge_h(sq, (X[3], Y), "r") + nd(*sq, "r"), vis={2, 3, 4}, recolor={3: "n", 4: "n"})
    x0, punta = r2[0] + 36, Y + B.HH + 5
    verd = 'style="stroke: var(--c-note)"'
    s.add(f'<rect class="agrupa" {verd} x="{r1[0] - 36}" y="{YR - 20}" width="{x0 - r1[0] + 36}" height="40" rx="20"/>', vis={2, 3})
    s.add(f'<path class="agrupa-f" {verd} d="M{x0},{YR} L{sq[0] - 6},{YR} Q{sq[0]},{YR} {sq[0]},{YR - 6} L{sq[0]},{punta + 8}"/>'
          f'<path class="agrupa-p" style="fill: var(--c-note); stroke: var(--c-note)" d="M{sq[0]},{punta} L{sq[0] - 6.5},{punta + 11} L{sq[0] + 6.5},{punta + 11} Z"/>', vis={2, 3})
    s.add(AV.etiqueta(X[1], Y + 34, "v1.1.0"))
    s.add(AV.etiqueta(sq[0] - 48, Y + 34, "v1.2.0"), vis={3, 4})
    d0, d1 = (X[3], Y, False, 0), (*sq, False, 0)
    m0, m1 = (X[1], Y, False, 0), (*sq, False, 1)
    rames(s, {"main": ("n", {0: m0, 1: m0, 2: m0, 3: m1, 4: m1}),
              "develop": ("m", {0: d0, 1: d0, 2: d1, 3: d1, 4: d1}),
              BRANCA: ("r", {p: (*r2, True, 0) for p in (1, 2, 3)})},
          ["develop", BRANCA, "develop", "main", "main"])
    AV.notes(s, ("Estat inicial", "develop té els canvis de la versió següent"),
             ("git checkout -b release/v1.2.0", "Es prepara el llançament amb diversos commits"),
             ("git merge --squash --ff-only release/v1.2.0", "Els canvis arriben a develop en un únic commit"),
             ETIQUETA_MAIN, ("git branch -D release/v1.2.0", "Els commits originals queden orfes"))
    return s


def escena_llancament_rebase_ff():
    s = AV.escena("rff", 5, 375, "Llançament amb rebase i merge --ff-only")
    X = (80, 190, 300, 410, 520)
    Y, YR = 190, 285
    linia(s, X, Y, "nnmm", recolor={2, 3})
    vell, nou = (X[3], YR), (X[4], Y)
    s.add(edge_down(vell, X[2], Y + B.HH + B.GAP, "r") + nd(*vell, "r"), dim={1, 2, 3, 4})
    s.add(edge_h(nou, (X[3], Y), "r") + nd(*nou, "r"), vis={1, 2, 3, 4}, recolor={3: "n", 4: "n"})
    s.add(AV.etiqueta(X[1], Y + 34, "v1.1.0"))
    s.add(AV.etiqueta(nou[0], Y + 34, "v1.2.0"), vis={3, 4})
    d0, m0 = (X[3], Y, False, 0), (X[1], Y, False, 0)
    rames(s, {"main": ("n", {0: m0, 1: m0, 2: m0, 3: (*nou, False, 2), 4: (*nou, False, 1)}),
              "develop": ("m", {0: d0, 1: d0, 2: (*nou, False, 1), 3: (*nou, False, 1), 4: (*nou, False, 0)}),
              BRANCA: ("r", {0: (*vell, True, 0), 1: (*nou, False, 0), 2: (*nou, False, 0), 3: (*nou, False, 0)})},
          [BRANCA, BRANCA, "develop", "main", "main"])
    AV.notes(s, ("Estat inicial", "develop té una correcció posterior a la branca de llançament"),
             ("git rebase develop", "El llançament es torna a aplicar damunt de develop"),
             ("git merge --ff-only release/v1.2.0", "develop avança: la història queda lineal"),
             ETIQUETA_MAIN, (ESBORRA_REL, "Els commits es conserven en main i develop"))
    return s


def escena_llancament_rebase_no_ff():
    s = AV.escena("rnf", 5, 405, "Llançament amb rebase i merge --no-ff")
    X = tuple(range(50, 579, 88))
    U, D, F = 130, 215, 305
    linia(s, X, D, "nnm", recolor={2})
    # des que es va crear la branca de llançament, en develop s'ha integrat una correcció
    s.add(edge_up((X[3], U), X[2], D - B.HH - B.GAP, "b") + nd(X[3], U, "b"))
    s.add(baixa_a_develop(X[3], U, X[4] - 40, D, "b"))
    s.add(edge_h((X[4], D), (X[2], D), "m") + nd(X[4], D, "m"), recolor={3: "n", 4: "n"})
    vell, nou, fusio = (X[3], F), (X[5], U), (X[6], D)
    s.add(edge_down(vell, X[2], D + B.HH + B.GAP, "r") + nd(*vell, "r"), dim={1, 2, 3, 4})
    s.add(edge_up(nou, X[4], D - B.HH - B.GAP, "r") + nd(*nou, "r"), vis={1, 2, 3, 4})
    s.add(baixa_a_develop(nou[0], U, fusio[0] - 38, D, "r"), vis={2, 3, 4})
    s.add(edge_h(fusio, (X[4], D), "m") + nd(*fusio, "m"), vis={2, 3, 4}, recolor={3: "n", 4: "n"})
    s.add(AV.etiqueta(X[1], D - 34, "v1.1.0"))
    s.add(AV.etiqueta(fusio[0] + 14, D - 34, "v1.2.0"), vis={3, 4})
    d0, d1 = (X[4], D, True, 0), (*fusio, True, 0)
    m0, m1 = (X[1], D, True, 0), (*fusio, True, 1)
    rames(s, {"main": ("n", {0: m0, 1: m0, 2: m0, 3: m1, 4: m1}),
              "develop": ("m", {0: d0, 1: d0, 2: d1, 3: d1, 4: d1}),
              BRANCA: ("r", {0: (*vell, True, 0), 1: (*nou, False, 0), 2: (*nou, False, 0), 3: (*nou, False, 0)})},
          [BRANCA, BRANCA, "develop", "main", "main"])
    AV.notes(s, ("Estat inicial", "En develop s'ha integrat una correcció amb un commit de fusió"),
             ("git rebase develop", "El llançament es torna a aplicar damunt de develop"),
             ("git merge --no-ff release/v1.2.0", "Un commit de fusió marca el llançament"),
             ETIQUETA_MAIN, (ESBORRA_REL, "Els commits es conserven en main i develop"))
    return s


VERSIONS = [escena_llancament(), escena_correccio(), escena_llancament_gitflow(), escena_correccio_gitflow(),
            escena_llancament_squash(), escena_correccio("hsq"), escena_correccio("hrf"), escena_correccio("hrn"), escena_llancament_rebase_ff(),
            escena_llancament_rebase_no_ff()]


# ============================================================================ visió general de les estratègies lineals
# Els mateixos passos que en Gitflow. `main` i `develop` comparteixen la mateixa línia de commits, així que
# són etiquetes que avancen; les branques temporals queden davall i cada commit conserva el color d'origen.
EY, EA, EB = 170, 255, 330


def puja(x0, y, xv, lane):
    """D'un commit d'una fila inferior al commit de fusió: puja en `xv` i hi entra en horitzontal."""
    d = (f"M{x0 + B.HW + B.GAP},{y} L{xv - B.RAD},{y} Q{xv},{y} {xv},{y - B.RAD} "
         f"L{xv},{EY + B.RAD} Q{xv},{EY} {xv + B.RAD},{EY}")
    return f'<path class="edge e-{lane}" pathLength="100" d="{d}"/>'


def vista(key, titol, textos):
    s = B.Scene(key, [("", "")] * 6, 900, 395, titol)
    for n, (l1, l2) in enumerate(textos):
        s.note(n, l1, l2, 450, 26)
    return s


def tronc(s, x, ant, lane, vis="all"):
    s.add((edge_h((x, EY), (ant, EY), lane) if ant else "") + nd(x, EY, lane), vis=vis)


def temporal(s, xs, y, base, lane, vis="all", dim=()):
    """Branca temporal que ix del commit `base` del tronc. Cada tros va a part perquè es puga atenuar."""
    s.add(edge_down((xs[0], y), base, EY + B.HH + B.GAP, lane) + nd(xs[0], y, lane), vis=vis, dim=dim)
    for i in range(1, len(xs)):
        s.add(edge_h((xs[i], y), (xs[i - 1], y), lane) + nd(xs[i], y, lane), vis=vis, dim=dim)


def nom_branca(s, x, y, nom, lane, vis):
    s.add(stem(x, y + B.HH + 2, x, y + 24) + tag(x, y + 36, nom, lane), vis=vis)


def punters(s, develop, main):
    """`develop` damunt del tronc i `main`, un pis amunt quan comparteixen commit."""
    pals = {}
    for nom, lane, xs in (("develop", "m", develop), ("main", "n", main)):
        pos = {p: (x, EY, False, 1 if nom == "main" and x == develop[p] else 0) for p, x in enumerate(xs)}
        etiqueta_head(s, pals, nom, lane, pos)
    for pal, quan in pals.items():
        s.add(pal, vis=quan)


def versions(s, v10, v101, costat=-44):
    """`costat` separa v1.0 del seu commit; per la dreta quan per l'esquerra hi puja una fusió."""
    for x, nom, des in ((90 - 44, "v1.1.0", 0), (v10 + costat, "v1.2.0", 3), (v101, "v1.2.1", 5)):
        s.add(AV.etiqueta(x, EY + 30, nom), vis=set(range(des, 6)))


def des_de(n):
    return set(range(n, 6))


TEXT_C = ("feature/C", "Es continua desenvolupant a partir de develop")


def vista_squash(key="esq"):
    s = vista(key, "Branques en l'estratègia amb merge --squash", (
        ("feature/*", "Cada funcionalitat parteix de develop"),
        ("git merge --squash --ff-only feature/*", "Cada funcionalitat és un únic commit en develop"),
        ("release/*", "Es prepara la versió a partir de develop"),
        ("git merge --squash --ff-only release/v1.2.0", "La versió arriba a develop i main avança"),
        TEXT_C, ("hotfix/*", "main i develop avancen fins a la correcció")))
    sa, sb, sr, h = 360, 460, 640, 780
    tronc(s, 90, None, "n")
    tronc(s, sa, 90, "b", des_de(1))
    tronc(s, sb, sa, "b", des_de(1))
    temporal(s, (170, 250), EA, 90, "b", dim=des_de(1))
    temporal(s, (170, 250), EB, 90, "b", dim=des_de(1))
    # abans d'integrar feature/B cal incorporar-li els canvis de develop
    for tros in (edge_h((420, EB), (250, EB), "b") + nd(420, EB, "b"), edge_down((420, EB), sa, EY + B.HH + B.GAP, "m")):
        s.add(tros, vis=des_de(1), dim=des_de(2))
    nom_branca(s, 250, EA, "feature/A", "b", {0})
    nom_branca(s, 250, EB, "feature/B", "b", {0})
    temporal(s, (550,), EA, sb, "r", vis=des_de(2), dim=des_de(3))
    nom_branca(s, 550, EA, "release/v1.2.0", "r", {2})
    tronc(s, sr, sb, "r", des_de(3))
    temporal(s, (710, 780), EB, sr, "b", vis=des_de(4))
    nom_branca(s, 780, EB, "feature/C", "b", des_de(4))
    tronc(s, h, sr, "p", des_de(5))
    punters(s, [90, sb, sb, sr, sr, h], [90, 90, 90, sr, sr, h])
    versions(s, sr, h)
    return s


def vista_rebase_ff(key="erf"):
    s = vista(key, "Branques en l'estratègia amb rebase i merge --ff-only", (
        ("feature/*", "Cada funcionalitat parteix de develop"),
        ("git merge --ff-only feature/*", "Després del rebase, les funcionalitats queden una darrere de l'altra"),
        ("release/*", "Es prepara la versió a partir de develop"),
        ("git merge --ff-only release/v1.2.0", "La versió arriba a develop i main avança"),
        TEXT_C, ("hotfix/*", "main i develop avancen fins a la correcció")))
    a1, a2, b1, b2, r, h = 180, 270, 360, 450, 570, 760
    tronc(s, 90, None, "n")
    temporal(s, (a1, a2), EA, 90, "b", vis={0})                # sense canvis en develop, només avança
    ant = 90
    for x in (a1, a2, b1, b2):
        tronc(s, x, ant, "b", des_de(1))
        ant = x
    temporal(s, (a1, a2), EB, 90, "b", dim=des_de(1))
    nom_branca(s, a2, EA, "feature/A", "b", {0})
    nom_branca(s, a2, EB, "feature/B", "b", {0})
    temporal(s, (r,), EA, b2, "r", vis={2})
    nom_branca(s, r, EA, "release/v1.2.0", "r", {2})
    tronc(s, r, b2, "r", des_de(3))
    temporal(s, (660, 740), EB, r, "b", vis=des_de(4))
    nom_branca(s, 740, EB, "feature/C", "b", des_de(4))
    tronc(s, h, r, "p", des_de(5))
    punters(s, [90, b2, b2, r, r, h], [90, 90, 90, r, r, h])
    versions(s, r, h)
    return s


def vista_rebase_no_ff(key="ern"):
    s = vista(key, "Branques en l'estratègia amb rebase i merge --no-ff", (
        ("feature/*", "Cada funcionalitat parteix de develop"),
        ("git merge --no-ff feature/*", "Després del rebase, cada funcionalitat s'integra amb un commit de fusió"),
        ("release/*", "Es prepara la versió a partir de develop"),
        ("git merge --no-ff release/v1.2.0", "La versió arriba a develop i main avança"),
        TEXT_C, ("hotfix/*", "main i develop avancen fins a la correcció")))
    m1, m2, mr, h = 330, 550, 690, 810

    def fusio(x, ant, lane, origen, des):
        s.add(puja(origen, EA, x - 38, lane), vis=des_de(des))
        s.add(edge_h((x, EY), (ant, EY), "m") + nd(x, EY, "m"), vis=des_de(des))

    tronc(s, 90, None, "n")
    temporal(s, (170, 250), EA, 90, "b")
    temporal(s, (170, 250), EB, 90, "b", dim=des_de(1))
    nom_branca(s, 250, EA, "feature/A", "b", {0})
    nom_branca(s, 250, EB, "feature/B", "b", {0})
    fusio(m1, 90, "b", 250, 1)
    temporal(s, (410, 480), EA, m1, "b", vis=des_de(1))         # feature/B amb la base canviada
    fusio(m2, m1, "b", 480, 1)
    temporal(s, (610,), EA, m2, "r", vis=des_de(2))
    nom_branca(s, 610, EA, "release/v1.2.0", "r", {2})
    fusio(mr, m2, "r", 610, 3)
    temporal(s, (750, 820), EB, mr, "b", vis=des_de(4))
    nom_branca(s, 820, EB, "feature/C", "b", des_de(4))
    tronc(s, h, mr, "p", des_de(5))
    punters(s, [90, m2, m2, mr, mr, h], [90, 90, 90, mr, mr, h])
    versions(s, mr, h, costat=44)
    return s


VISTES = [vista_squash(), vista_rebase_ff(), vista_rebase_no_ff()]
# les mateixes visions generals, repetides en la comparativa (cada inclusió necessita el seu identificador)
VISTES += [escena_gitflow("cgf"), vista_squash("csq"), vista_rebase_ff("crf"), vista_rebase_no_ff("crn")]
EXTRA_CSS.append('.dg-a[data-esc="cgf"] .dg-svg .n1 { font-size: 20px; } .dg-a[data-esc="cgf"] .dg-svg .n2 { font-size: 17px; }')
for k in ("esq", "erf", "ern", "csq", "crf", "crn"):
    EXTRA_CSS.append(f'.dg-a[data-esc="{k}"] .dg-svg .n1 {{ font-size: 20px; }} .dg-a[data-esc="{k}"] .dg-svg .n2 {{ font-size: 17px; }}')


# diagrames sense el text davall
SENSE_PANELL = PROCES + [GITFLOW] + TECNIQUES + VERSIONS + VISTES


SCENES = [escena_main_develop(), escena_feature(), escena_merge_no_ff()] + SENSE_PANELL


PAS_PER_DEFECTE = {"hrf": 3, "hrn": 3, "rsq": 3, "hsq": 3, "rff": 3, "rnf": 3, "rgf": 3, "hgf": 3, "rel": 3, "hot": 3, "enf": 1, "ir": 2, "in": 2, "im": 2, "is": 1}      # abans d'eliminar la branca


def write():
    IMG.mkdir(parents=True, exist_ok=True)
    for s in SCENES:
        # els processos comencen en l'estat inicial; la resta, en l'últim, excepte on interessa mostrar la fusió
        pas = 0 if s in PROCES else PAS_PER_DEFECTE.get(s.key, s.n)
        (IMG / f"escena_{s.key}_{pas}.html").write_text(s.figura(pas).replace("*", "&#42;"), encoding="utf-8")
