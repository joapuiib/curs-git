---
template: slides.html
title: "Transparències: Estratègies de ramificació"
icon: lucide/presentation
alias: estrategies-slides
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

# Estratègies de ramificació

#### Introducció a Git i GitHub Actions

---

## Objectius

- Proporcionar un flux de treball clar i coherent.
- Facilitar la col·laboració entre les persones de l'equip.
- Facilitar la revisió i integració de canvis.

---

## Branques amb propòsit

- Branca principal: `main`
- Branca de desenvolupament: `develop`
- Branques de funcionalitat: `feature/...`, `fix/...`
- Branques de llançament: `release/...`
- Branques de correcció: `hotfix/...`

---

## Branca principal i de desenvolupament

--8<-- "docs/apunts/05_estrategies/img/escena_emd_diapo.html"

---

## Branques de funcionalitat

--8<-- "docs/apunts/05_estrategies/img/escena_eft_diapo.html"

---

## `merge --no-ff`

--8<-- "docs/apunts/05_estrategies/img/escena_enf_diapo.html"

---

## `rebase + merge --ff-only`

--8<-- "docs/apunts/05_estrategies/img/escena_ir_diapo.html"

---

## `rebase + merge --no-ff`

--8<-- "docs/apunts/05_estrategies/img/escena_in_diapo.html"

---

<!-- .slide: data-transition="fade-out" -->
## `merge --squash`

--8<-- "docs/apunts/05_estrategies/img/escena_is_diapo.html"

--

<!-- .slide: data-transition="fade" -->
## `merge --no-ff + merge --squash`

--8<-- "docs/apunts/05_estrategies/img/escena_im_diapo.html"

---

## Branques de llançament

--8<-- "docs/apunts/05_estrategies/img/escena_rel_diapo.html"

---

## Branques de correcció

--8<-- "docs/apunts/05_estrategies/img/escena_hot_diapo.html"
