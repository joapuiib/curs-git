---
template: document.html
title: "Cherry-pick"
icon: lucide/book-open
alias: cherrypick
comments: true
tags:
    - git cherry-pick
---

## Aplicar un _commit_ concret (`git cherry-pick`)
L'ordre `git cherry-pick` permet aplicar els canvis d'un _commit_ concret sobre la branca actual.

Aquesta ordre és útil, per exemple, si has fet un canvi en una branca equivocada i vols copiar-lo
a la branca correcta sense haver de fusionar les branques.

La sintaxi és la següent:

```bash
git cherry-pick <ref>
```

- `<ref>`: referència del _commit_ que es vol aplicar.

!!! docs "Documentació oficial: [:lucide-external-link: `git cherry-pick`](https://git-scm.com/docs/git-cherry-pick) – :simple-git: Git"

/// html | div.dgp-llista[data-diagrama=escena-acp-1 data-base="0"]

1. __Estat inicial.__
    El _commit_ __Menjar: pa__ s'ha fet per error en la branca `begudes`.
2. __`git cherry-pick`.__
    Des de la branca `menjar`, es copia el _commit_. La còpia té un _hash_ diferent i l'original continua en `begudes`.
///

--8<-- "docs/apunts/04_avancat/img/cherrypick/escena_acp_1.html"
/// figure-caption | #figure-cherrypick : Funcionament de `git cherry-pick`.

??? prep "Preparació del repositori"
    Per a aquest exemple, es crea un repositori nou que emmagatzema begudes i menjars
    en els fitxers corresponents.

    !load_file "avancat/stdout/cherrypick/setup_cherrypick.sh"

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/cherrypick/setup_cherrypick.txt"
    ```

    !!! danger "Crea el repositori __en una carpeta independent__ per evitar problemes amb els altres exemples i exercicis."

??? example "Exemple: `git cherry-pick`"
    S'ha creat per error el _commit_ __Menjar: pa__ en la branca `begudes`, en lloc de la branca `menjar`.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/cherrypick/prep_cherrypick.txt"
    ```

    Es copia aquest _commit_ a la branca `menjar`.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/cherrypick/cherrypick.txt"
    ```

    Finalment, s'esborra el _commit_ de la branca `begudes`.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/cherrypick/post_cherrypick.txt"
    ```

    S'observa que el _commit_ ara només es troba en la branca `menjar`.

### Resolució de conflictes en un `cherry-pick`
Aquesta acció pot generar conflictes si els canvis que es volen aplicar afecten parts dels fitxers
que s'han modificat en la branca actual. En aquest cas, el repositori passa a l'estat `CHERRY-PICKING`
i cal resoldre els conflictes manualment, de la mateixa manera que en una
[[branques#resolucio-de-conflictes|fusió de branques (`merge`)]].

??? example "Exemple: Resolució de conflictes en `git cherry-pick`"
    S'ha creat de nou per error el _commit_ __Menjar: taronges__ en la branca `begudes`,
    en lloc de la branca `menjar`.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/cherrypick/prep_conflictes.txt"
    ```

    Es copia aquest _commit_ a la branca `menjar`, però ara hi ha conflictes,
    ja que el fitxer `menjar.txt` s'ha modificat en les dues branques.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/cherrypick/conflictes.txt"
    ```

    1. S'edita manualment el fitxer per a eliminar els marcadors de conflicte i deixar el contingut desitjat.

    Finalment, s'esborra el _commit_ de la branca `begudes`.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/cherrypick/post_conflictes.txt"
    ```
