---
template: slides.html
title: "Transparències: Remots"
icon: lucide/presentation
alias: remots-slides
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

![Estructura d'un repositori local i remot](../01_introduccio/img/components.light.png){ .r-stretch }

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

---

## Clonar el repositori

--8<-- "docs/apunts/03_remots/img/escena_rc_diapo.html"

---

## Sincronitzar els canvis

--8<-- "docs/apunts/03_remots/img/escena_rmf_diapo.html"

---

## Integració de canvis

```bash
git pull [--rebase]
```

---

## Integrar els canvis

--8<-- "docs/apunts/03_remots/img/escena_rml_diapo.html"
