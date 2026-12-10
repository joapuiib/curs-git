---
template: slides.html
title: "Transparències: Remots"
icon: lucide/presentation
alias: remots-slides
transition: fade
---

<div class="slide-header-logos">
{% include "img/ministeri.svg" %}
{% include "img/fse.svg" %}
{% include "img/conselleria.svg" %}
{% include "img/fpcv_cefire.svg" %}
</div>

<style>
.slide-header-logos {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 1rem;
    margin-bottom: 2rem;
}

.slide-header-logos svg,
.slide-header-logos img {
    max-height: 2.5rem;
}
</style>

# Remots

#### Introducció a Git i GitHub Actions

---

## Repositori remot

--8<-- "docs/apunts/01_introduccio/img/escena_i1c_diapo.html"

---

## Desenvolupament distribuït

--8<-- "docs/apunts/03_remots/img/escena_rd_diapo.html"

---

## Afegir un repositori remot

```bash
git remote add origin <url>
```

- (_HTTPS_) Personal Access Token (PAT)
- (_SSH_) Clau SSH

---

## Vincular el remot

--8<-- "docs/apunts/03_remots/img/escena_rma_diapo.html"

---

## Associació de branques locals i remotes

```bash
git push [-u | --set-upstream] origin <branca>
```

- _Upstream_ = remot + branca remota, per a cada branca local
- `git push` i `git pull` sense arguments
- `git branch -vv` mostra l'_upstream_ de cada branca

---

## Publicar una branca

--8<-- "docs/apunts/03_remots/img/escena_rmp_diapo.html"

---

## Clonar un repositori

```bash
git clone <url> [<directori>]
```

--8<-- "docs/apunts/03_remots/img/escena_rc_diapo.html"

---

## Sincronitzar els canvis

```bash
git fetch [--prune] [<remot>]
```

--8<-- "docs/apunts/03_remots/img/escena_rmf_diapo.html"

---

## Integració de canvis

```bash
git pull [--ff-only | --no-ff | --rebase] [<remot> [<branca>]]
```

--8<-- "docs/apunts/03_remots/img/escena_rml_diapo.html"

---

## Integració amb un _commit_ de fusió

```bash
git pull --no-ff [<remot> [<branca>]]
```

--8<-- "docs/apunts/03_remots/img/escena_rnf_diapo.html"

---

## Integració amb un canvi de base

```bash
git pull --rebase [<remot> [<branca>]]
```

--8<-- "docs/apunts/03_remots/img/escena_rrb_diapo.html"
