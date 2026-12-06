---
template: slides.html
title: "Transparències: Branques"
icon: lucide/presentation
alias: branques-slides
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

# Branques

### Introducció a Git i GitHub Actions

---

## Crear branques

--8<-- "docs/apunts/02_branques/img/escena_cr_diapo.html"

---

## Canviar de branca

--8<-- "docs/apunts/02_branques/img/escena_sw_diapo.html"

---

## Fer canvis en una branca

--8<-- "docs/apunts/02_branques/img/escena_cc_diapo.html"

---

## Eliminar una branca

--8<-- "docs/apunts/02_branques/img/escena_del_diapo.html"

---

## Fusió directa de branques

--8<-- "docs/apunts/02_branques/img/escena_ff_diapo.html"

---

## Fusió de branques divergents

--8<-- "docs/apunts/02_branques/img/escena_dv_diapo.html"

---

## Resolució de conflictes

```text
<<<<<<< HEAD
Contingut de la branca actual
=======
Contingut de la branca a fusionar
>>>>>>> branca_a_fusionar
```

---

## Canvi de base

--8<-- "docs/apunts/02_branques/img/rebase_diapo.html"
