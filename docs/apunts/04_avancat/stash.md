---
template: document.html
title: "Reserva de canvis (stash)"
icon: lucide/book-open
alias: stash
comments: true
tags:
    - stash
---

La __reserva de canvis__ (`stash`) és un magatzem de Git que permet guardar temporalment
els canvis que encara no es volen confirmar (_commit_).

Aquesta funció és útil quan cal fer alguna acció de Git que, d'altra manera,
faria perdre els canvis del __Directori de treball__. Per exemple:

- __Canviar de branca__: si la branca de destí modifica els mateixos fitxers.
- __Incorporar canvis d'una altra branca__: amb `merge`, `rebase` o `pull`.

La reserva de canvis permet guardar aquests canvis temporalment i recuperar-los
més avant, quan siga necessari.

??? prep "Preparació del repositori"
    S'inicialitza un repositori amb canvis en el fitxer `README.md` i una branca addicional,
    `altres_canvis`, on s'han fet canvis en el mateix fitxer.

    !load_file "avancat/stdout/stash/setup_stash.sh"

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/stash/setup_stash.txt"
    ```

    !!! danger "Crea el repositori __en una carpeta independent__ per evitar problemes amb els altres exemples i exercicis."

??? question "Per què és útil `git stash`?"
    Suposa que treballes en la branca principal `main` i has fet canvis en el fitxer `README.md`.
    Aquests canvis es troben en el __Directori de treball__ i encara no s'han confirmat (_commit_).

    En aquest moment, decideixes canviar a una altra branca. Si aquesta operació modifica
    la mateixa part dels fitxers on has fet canvis, Git ho impedeix perquè no els perdes.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/stash/perque_es_util.txt"
    ```

    El missatge d'error recomana dues opcions:

    - __Confirmar els canvis__ (_commit_): permet canviar de branca sense problemes,
        però potser encara no vols confirmar-los.
    - __Guardar els canvis__ de manera temporal amb l'ordre `git stash`.

## Crear una reserva de canvis
L'ordre `git stash` guarda els canvis del __Directori de treball__ en una reserva
i deixa el directori net:

```bash
git stash [-m <missatge>]
```

- `[-m <missatge>]`: (opcional) missatge que identifica els canvis guardats.

!!! docs "Documentació oficial de :simple-git: Git"
    - [:lucide-external-link: `git stash`](https://git-scm.com/docs/git-stash)
    - [:lucide-external-link: Capítol 7.3 Git Tools – Stashing and Cleaning](https://git-scm.com/book/en/v2/Git-Tools-Stashing-and-Cleaning)
        – [:simple-git: Pro Git Book](https://git-scm.com/book/en/v2)

Els canvis s'emmagatzemen temporalment en una __pila__, de manera que:

- Els canvis nous es guarden en la primera posició de la pila, amb l'índex 0: `stash@{0}`.
    Així, els canvis més recents es troben en la part superior de la pila i són més fàcils d'accedir,
    ja que la majoria d'ordres `stash` treballen per defecte amb `stash@{0}`.

- L'índex dels canvis que ja hi havia en la pila s'incrementa en 1.

/// html | div.dgp-llista[data-diagrama=escena-ast-1 data-base="0"]

1. __Canvis pendents.__
    El fitxer `README.md` té canvis i la pila de reserves està buida.
2. __`git stash`.__
    Els canvis es guarden en `stash@{0}` i el __Directori de treball__ queda net.
///

--8<-- "docs/apunts/04_avancat/img/stash/escena_ast_1.html"
/// figure-caption | #figure-single-stash : Reserva de canvis amb una única entrada.

/// html | div.dgp-llista[data-diagrama=escena-asm-1 data-base="0"]

1. __Reserves existents.__
    La pila ja té dues reserves i hi ha canvis nous.
2. __`git stash`.__
    La reserva nova ocupa `stash@{0}` i l'índex de les anteriors s'incrementa.
///

--8<-- "docs/apunts/04_avancat/img/stash/escena_asm_1.html"
/// figure-caption | #figure-stash : Reserva de canvis amb entrades existents.


??? example "Exemple: Crear una reserva de canvis"
    Es guarden els canvis amb `git stash` i es canvia de branca.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/stash/stash.txt"
    ```

    S'observa que els canvis ja no es troben en el __Directori de treball__
    i que ara es pot canviar de branca sense problemes.


??? example "Exemple: Crear diverses reserves de canvis"
    Es creen dues reserves més, amb els canvis B i C.

    1. __Canvi B__:

        ```shellconsole
        --8<-- "docs/files/avancat/stdout/stash/canvi_b.txt"
        ```

    2. __Canvi C__:

        ```shellconsole
        --8<-- "docs/files/avancat/stdout/stash/canvi_c.txt"
        ```

    Es pot comprovar que l'índex dels canvis anteriors s'incrementa amb cada reserva nova.

## Mostrar les reserves de canvis
Per a mostrar les reserves existents, s'utilitza l'ordre:

```bash
git stash list
```

Aquesta ordre mostra una llista amb les reserves existents, identificades per l'índex
i pel missatge associat.

??? example "Exemple: Mostrar les reserves de canvis"
    Les reserves creades en els exemples anteriors es poden llistar.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/stash/llista.txt"
    ```

    La reserva més recent, `Canvi C`, ocupa la posició `stash@{0}`.


## Mostrar els canvis d'una reserva
Els canvis guardats en una reserva es poden consultar amb l'acció `show`,
que mostra els fitxers modificats:

```bash
git stash show [-p] [<index>]
```

- `[-p]`: (opcional) mostra els canvis (`diff`) en lloc de només els fitxers modificats.
- `[<index>]`: (opcional) índex de la reserva que es vol consultar. Per defecte, `stash@{0}`.

??? example "Exemple: Mostrar els canvis d'una reserva"
    Per veure què conté cada reserva, es consulten els seus canvis.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/stash/mostrar.txt"
    ```

    Cada reserva conté una línia diferent afegida al fitxer `README.md`.

## Recuperar els canvis
Els canvis reservats es poden recuperar amb l'acció `apply`, que els aplica en el __Directori de treball__:

```bash
git stash apply [<index>]
```

- `[<index>]`: (opcional) índex de la reserva que es vol aplicar. Per defecte, `stash@{0}`.

/// html | div.dgp-llista[data-diagrama=escena-asa-1 data-base="0"]

1. __Estat inicial.__
    El __Directori de treball__ està net i la pila té tres reserves.
2. __`git stash apply`.__
    S'apliquen els canvis de `stash@{0}`, que continua en la pila.
///

--8<-- "docs/apunts/04_avancat/img/stash/escena_asa_1.html"
/// figure-caption | #figure-apply : Recuperar canvis amb `stash apply`.

??? example "Exemple: Recuperar els canvis amb `apply`"
    S'apliquen els canvis de la reserva més recent.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/stash/apply.txt"
    ```

L'acció `apply` manté la reserva en la pila. Si, a més, es vol esborrar la reserva després
d'aplicar-la, s'utilitza l'acció `pop`:

```bash
git stash pop [<index>]
```

- `[<index>]`: (opcional) índex de la reserva que es vol aplicar i esborrar. Per defecte, `stash@{0}`.

/// html | div.dgp-llista[data-diagrama=escena-asp-1 data-base="0"]

1. __Estat inicial.__
    El __Directori de treball__ està net i la pila té tres reserves.
2. __`git stash pop`.__
    S'apliquen els canvis de `stash@{0}` i la reserva s'esborra de la pila.
///

--8<-- "docs/apunts/04_avancat/img/stash/escena_asp_1.html"
/// figure-caption | #figure-pop : Recuperar canvis i esborrar la reserva amb `stash pop`.

??? example "Exemple: Recuperar els canvis amb `pop`"
    S'apliquen els canvis de la reserva més recent i s'esborra la reserva.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/stash/pop.txt"
    ```

    1. Es descarten els canvis del __Directori de treball__ de l'exemple anterior.

## Descartar els canvis
Una reserva es pot eliminar de la pila amb l'acció `drop`:

```bash
git stash drop [<index>]
```

- `[<index>]`: (opcional) índex de la reserva que es vol descartar. Per defecte, `stash@{0}`.

/// html | div.dgp-llista[data-diagrama=escena-asd-1 data-base="0"]

1. __Estat inicial.__
    El __Directori de treball__ està net i la pila té tres reserves.
2. __`git stash drop`.__
    La reserva `stash@{0}` s'esborra de la pila __sense aplicar-ne els canvis__. Les reserves que queden es renumeren.
///

--8<-- "docs/apunts/04_avancat/img/stash/escena_asd_1.html"
/// figure-caption | #figure-drop : Descartar una reserva amb `stash drop`.

??? example "Exemple: Descartar els canvis"
    Es descarta la reserva més recent.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/stash/drop.txt"
    ```

    La reserva descartada desapareix de la llista i l'índex de la resta es redueix en 1.
