---
template: document.html
title: "Estratègies de ramificació"
icon: lucide/book-open
alias: estrategies
comments: true
tags:
    - gitflow
    - develop
    - feature
    - release
    - hotfix
---

## Introducció
Quan es treballa en un projecte, sobretot si participen moltes persones, és imprescindible adoptar
una metodologia de treball que facilite la gestió i el desenvolupament del projecte.

Si, a més, s'utilitza __:simple-git: Git__ com a sistema de control de versions, cal una
__estratègia de ramificació__: un conjunt de regles i pautes que defineixen
__el flux de treball amb branques__. Els objectius d'una estratègia de ramificació són:

- __Claredat__: proporciona un flux de treball clar i coherent per a gestionar els canvis del codi.
- __Desenvolupament paral·lel__: permet treballar en diverses funcionalitats alhora.
- __Col·laboració__: facilita la col·laboració entre les persones de l'equip.
- __Estabilitat__: ajuda a mantindre un codi estable i preparat per a posar-lo en producció.
- __Ordre__: manté una història del projecte ordenada i coherent.

A més, les estratègies de ramificació es poden combinar amb altres ferramentes,
com ara les [[pull-requests]], que es presenten en el [[projectes-index]].

No obstant això, utilitzar una estratègia de ramificació pot suposar una sobrecàrrega
en projectes xicotets o amb poques persones. És important adaptar la metodologia a les necessitats
del projecte i no seguir-la de manera estricta si no aporta valor afegit.


## Tipus de branques
Les estratègies de ramificació es basen a crear diferents _tipologies_ de branques, cadascuna amb
un __propòsit concret__ i unes regles per a crear-les, integrar-les i eliminar-les.

- __[Branca principal](#branca-principal-i-de-desenvolupament) (`main`)__: branca on es troba
    la __versió estable__ del projecte.

- __[Branca de desenvolupament](#branca-principal-i-de-desenvolupament) (`development`, `develop`, `dev`)__:
    branca on es troba l'estat actual del projecte, on s'incorporen les funcionalitats acabades i provades.

    - En un primer moment, es crea a partir de la branca `main`.
    - S'utilitza per a integrar les branques de funcionalitat `feature/*`, de manera que va avançant
        respecte de la branca `main`.
    - Es fusiona amb la branca `main` quan es prepara una nova versió del projecte.

- __[Branques de funcionalitat](#branques-de-funcionalitat) (`feature/*`, `feat/*`, `fix/*`...)__:
    per a cada funcionalitat nova es crea una branca independent, on es programa i es prova.

    - Es creen a partir de la branca `develop`.
    - Es fusionen amb la branca `develop` una vegada acabades.
    - Es poden eliminar després d'integrar-les.
    - El prefix de les branques es pot adaptar per a indicar el tipus de funcionalitat.

- __[Branques de llançament](#branques-de-llancament) (`release/*`)__: branques on es preparen
    els canvis per a publicar una nova versió del projecte.

    - Es creen a partir de la branca `develop`.
    - Es fusionen amb les branques `develop` i `main` una vegada acabades.
    - Es poden eliminar una vegada fusionades.
    - Normalment, es crea una __:lucide-tag: etiqueta__ amb la versió publicada.

- __[Branques de correcció](#branques-de-correccio) (`hotfix/*`)__: branques per a corregir errors
    crítics en la versió publicada del projecte.

    - Es creen a partir de la branca `main`.
    - Es fusionen amb les branques `develop` i `main` una vegada acabades.

La següent taula resumeix d'on ix cada branca i on s'integra.

| Branca | Es crea a partir de | S'integra en | S'elimina |
| --- | --- | --- | --- |
| [Principal](#branca-principal-i-de-desenvolupament) (`main`) | – | – | No |
| [Desenvolupament](#branca-principal-i-de-desenvolupament) (`develop`) | `main` | `main` | No |
| [Funcionalitat](#branques-de-funcionalitat) (`feature/*`) | `develop` | `develop` | Sí |
| [Llançament](#branques-de-llancament) (`release/*`) | `develop` | `develop` i `main` | Sí |
| [Correcció](#branques-de-correccio) (`hotfix/*`) | `main` | `main` i `develop` | Sí |
/// table-caption | #taula-tipus-branques : Tipus de branques.

!!! note "No cal utilitzar tots els tipus de branques."
    Per exemple, en projectes xicotets, potser no cal una branca de desenvolupament `develop`
    ni branques de llançament `release/*`.

### Branca principal i de desenvolupament
La __branca principal__ és la branca on es troba la versió publicada i estable del projecte.
Normalment s'anomena `main`.

La __branca de desenvolupament__ és la branca on es troba l'estat actual del projecte,
on s'incorporen les funcionalitats noves que ja estan implementades i provades, però que encara
no s'han publicat. Normalment s'anomena `dev`, `develop` o `development`.

--8<-- "docs/apunts/05_estrategies/img/escena_emd_0.html"
/// figure-caption | #figure-main-develop : Branca principal i de desenvolupament.


### Branques de funcionalitat
Les __branques de funcionalitat__ són les branques on cada persona de l'equip fa les seues contribucions,
de manera __paral·lela i independent__ de la resta.

Normalment, s'utilitza un prefix comú per a identificar aquestes branques. El més habitual és `feature/`,
seguit del nom de la funcionalitat. No obstant això, el prefix pot variar, fins i tot per a indicar
el tipus de funcionalitat o la naturalesa dels canvis: `feat/`, `feature/`, `fix/`, `bugfix/`, `enhancement/`...

--8<-- "docs/apunts/05_estrategies/img/escena_eft_0.html"
/// figure-caption | #figure-feature : Branques de funcionalitat.

El flux de treball amb aquestes branques és el següent:

1. Es creen a partir de la branca `develop`.

    > En la [@figure-feature] s'observa que totes les branques `feature/`
    > s'han creat a partir de la branca `develop`, però no necessàriament en el mateix punt.

2. [S'integren](#integracio) en la branca `develop` una vegada s'han implementat i provat els canvis.
3. Es poden eliminar després d'integrar-les.


!!! recommend "Recomanacions i bones pràctiques"
    - Utilitza noms descriptius i coherents, que indiquen clarament el propòsit i el contingut de les branques,
        i evita els noms genèrics o massa concrets.

    - Incorpora els canvis de `develop` de manera regular.

        > És preferible mantindre les branques de funcionalitat actualitzades amb els canvis del projecte
        > per a evitar resolucions de conflictes enormes en el moment d'integrar-les.


### Branques de llançament
Les __branques de llançament__ són branques temporals que s'utilitzen per a preparar el llançament d'una versió.
Normalment, el seu prefix és `release/`.

Aquestes branques s'utilitzen per a fer tasques específiques de preparació del llançament, com ara:

- __Versió__: actualitzar la versió del projecte.
- __Configuració__: preparar paràmetres de configuració específics per al llançament.

!!! tip "Si el teu projecte no necessita tasques específiques per a preparar el llançament, pots prescindir d'aquestes branques i fusionar directament la branca de desenvolupament `develop` amb la branca principal `main`."

El flux de treball amb aquestes branques és el següent:

1. Es creen a partir de la branca de desenvolupament `develop`.
2. Es fan les tasques de preparació del llançament.
3. [S'integren](#integracio) en les branques `develop` i `main`.
4. Es crea una __:lucide-tag: etiqueta__ amb la versió publicada.
5. Es poden eliminar després d'integrar-les.

--8<-- "docs/apunts/05_estrategies/img/escena_rel_3.html"
/// figure-caption | #figure-release : Branques de llançament.


### Branques de correcció
Les __branques de correcció__ són branques temporals que s'utilitzen per a corregir errors crítics
en el codi estable del projecte, quan la correcció no pot esperar a la versió següent.
Normalment, el seu prefix és `hotfix/`.

!!! danger "Aquestes branques només s'han d'utilitzar per a corregir errors crítics que afecten la versió publicada del projecte i que s'han de corregir immediatament."
    Aquestes branques poden dificultar el flux de treball, sobretot si es vol mantindre
    una __història lineal__ del projecte.

El flux de treball amb aquestes branques és el següent:

1. Es creen a partir de la branca principal `main`.
2. Es fan les correccions necessàries.
3. [S'integren](#integracio) en les branques `main` i `develop`.
4. Es poden eliminar després d'integrar-les.

--8<-- "docs/apunts/05_estrategies/img/escena_hot_3.html"
/// figure-caption | #figure-hotfix : Branques de correcció.


## Estratègies de ramificació { #integracio }
En aquesta secció es presenten quatre estratègies, que es diferencien en la manera d'__integrar__
les branques, és a dir, d'incorporar els canvis d'una branca en una altra.

### Procés general
Siga quina siga l'estratègia, per a integrar una branca d'origen en una branca de destí
se segueixen els passos següents:

1. __Actualitza la branca de destí__ amb els canvis del repositori remot.
2. __Actualitza la branca d'origen__ amb els canvis de la branca de destí.
3. __Integra__ la branca d'origen en la branca de destí.
4. __Publica__ la branca de destí.
5. __Elimina__ la branca d'origen, si és temporal.

!!! tip "Per a evitar conflictes i errors, configura `git pull` perquè només incorpore canvis de manera __directa (_fast-forward_)__."
    ```bash
    git config [--global] pull.ff only
    ```

!!! danger "És possible que, mentre feies aquest procés, altres persones hagen publicat canvis nous en la branca `develop`."
    En aquest cas, la teua branca `develop` no està actualitzada i no es pot publicar.
    Cal tornar la branca `develop` a l'estat del repositori remot i repetir el procés d'integració.

    ```bash
    git checkout develop
    git fetch
    git reset --hard origin/develop
    ```

    L'ordre `reset` descarta el _commit_ d'integració local, que es torna a crear en repetir el procés.


### `merge --no-ff` { #merge-no-ff }
__Gitflow__ és una de les estratègies de ramificació més conegudes i utilitzades en projectes
de desenvolupament de programari. Es basa en la creació de les branques `main`, `develop`,
`feature/*`, `release/*` i `hotfix/*`.

La particularitat d'aquesta estratègia és que __totes les fusions de branques__ es fan amb
`merge --no-ff`, tant les de les branques `feature/*` en `develop` com les de les branques `release/*`
i `hotfix/*`. D'aquesta manera, es conserva la història de cada branca, que s'incorpora amb un
__commit de fusió__.

--8<-- "docs/apunts/05_estrategies/img/escena_egf_5.html"
/// figure-caption | #figure-gitflow : Esquema de branques amb Gitflow.

Les característiques d'aquesta estratègia són:

- __Històric complet__: manté tot l'històric de canvis[^1].
- __Història no lineal__: els _commits_ de fusió fan que la història no siga lineal.
- __Fàcil de revertir__: per a revertir una funcionalitat, només cal revertir un únic _commit_.
- __Difícil de seguir__: en projectes amb moltes funcionalitats, la història pot ser difícil de seguir.

#### Funcionalitats { #funcionalitats-no-ff }
```bash
git checkout develop
git merge --no-ff feature/A
```

/// html | div.dgp-llista[data-diagrama=escena-enf-1 data-base="0"]

1. __Estat inicial.__
    `develop` i `feature/A` han avançat per separat des del mateix _commit_.
2. __`git merge --no-ff feature/A`.__
    Es crea un _commit_ de fusió en `develop` que manté la branca visible en la història.
3. __`git branch -D feature/A`.__
    S'elimina la branca, però els seus _commits_ es conserven en la història de `develop`.
///

--8<-- "docs/apunts/05_estrategies/img/escena_enf_1.html"
/// figure-caption | #figure-merge-no-ff : Fusió de branques amb `merge --no-ff`.

??? example "Exemple: Integració d'una funcionalitat, pas a pas"
    Selecciona un pas de la llista per a vore com canvia el repositori.

    /// html | div.dgp-llista[data-diagrama=escena-eim-0 data-base="0"]

    1. __Estat inicial.__
        La branca `develop` té nous canvis en el repositori remot.

    2. __Actualitza `develop`.__
        Es descarrega el _commit_ nou i la branca local avança fins a `origin/develop`.

        ```bash
        git checkout develop
        git pull --ff-only
        ```

    3. __Actualitza `feature/A`.__
        No és necessari, però es recomana per a mantindre la branca actualitzada. Els canvis nous de `develop` s'incorporen amb un _commit_ de fusió.

        ```bash
        git checkout feature/A
        git merge --no-ff develop
        ```

    4. __Integra la funcionalitat.__
        Un _commit_ de fusió manté la branca visible en la història.

        ```bash
        git checkout develop
        git merge --no-ff feature/A
        ```

    5. __Publica els canvis.__
        La branca `develop` del remot avança.

        ```bash
        git push
        ```

    6. __Elimina la branca.__
        S'elimina del repositori local i del remot. Els seus _commits_ es conserven en la història de `develop`.

        ```bash
        git branch -D feature/A
        git push -d origin feature/A
        ```

    ///

    --8<-- "docs/apunts/05_estrategies/img/escena_eim_0.html"

#### Llançaments { #llancaments-no-ff }
La branca `release/*` es fusiona en `develop` i en `main` amb un _commit_ de fusió.

```bash
git checkout develop
git merge --no-ff release/v1.2.0

git checkout main
git merge --no-ff release/v1.2.0
git tag -a v1.2.0 -m "Versió 1.2.0"

# Elimina la branca temporal
git branch -d release/v1.2.0
```

--8<-- "docs/apunts/05_estrategies/img/escena_rgf_3.html"
/// figure-caption | #figure-gitflow-release : Branca de llançament amb `merge --no-ff`.

#### Correccions { #correccions-no-ff }
La branca `hotfix/*` es fusiona en `main` i en `develop` amb un _commit_ de fusió.

```bash
git checkout main
git merge --no-ff hotfix/issue-241
git tag -a v1.2.1 -m "Versió 1.2.1"

git checkout develop
git merge --no-ff hotfix/issue-241

# Elimina la branca temporal
git branch -d hotfix/issue-241
```

--8<-- "docs/apunts/05_estrategies/img/escena_hgf_3.html"
/// figure-caption | #figure-gitflow-hotfix : Branca de correcció amb `merge --no-ff`.


### `merge --squash --ff-only` { #merge-squash-ff-only }
Aquesta estratègia consisteix a integrar les branques de funcionalitat i de llançament amb
`merge --squash --ff-only`, de manera que tots els _commits_ de cada branca es fusionen en un
__únic _commit___.

!!! recommend "Aquesta és l'estratègia recomanada."

--8<-- "docs/apunts/05_estrategies/img/escena_esq_5.html"
/// figure-caption | #figure-estrategia-squash : Esquema de branques amb `merge --squash --ff-only`.

Les característiques d'aquesta estratègia són:

- __Històric parcial__: no manté tot l'històric de canvis[^1].
- __Història lineal__: cada funcionalitat ocupa un únic _commit_ en la branca `develop`.
- __Fàcil de revertir__: per a revertir una funcionalitat, només cal revertir un únic _commit_.
- __Revisió senzilla__: facilita la revisió de codi, ja que tots els canvis es troben en un únic _commit_.
- __Menys soroll__: evita la sobrecàrrega de _commits_ en la branca de desenvolupament `develop`.
- __Llibertat en la branca de funcionalitat__: l'equip de desenvolupament no s'ha de preocupar
    de com queda la història de la branca de funcionalitat i pot fer _micro-commits_,
    ja que desapareixen quan la branca s'esborra després d'integrar-la.

#### Funcionalitats { #funcionalitats-squash }
```bash
git checkout develop
git merge --squash --ff-only feature/A
git commit -m <missatge>
```

--8<-- "docs/apunts/05_estrategies/img/escena_is_1.html"
/// figure-caption | #figure-merge-squash : Fusió de branques amb `merge --squash --ff-only`.

Si la branca de funcionalitat no està actualitzada respecte de la branca de desenvolupament,
es considera una bona pràctica integrar primer els canvis de `develop` en la branca de funcionalitat.
A més, en aquest procés es poden resoldre els conflictes, si n'hi ha.
Per a fer aquesta integració, es recomana utilitzar `git merge --no-ff`:

```bash
git checkout feature/A
git merge --no-ff develop
git checkout develop
git merge --squash --ff-only feature/A
git commit -m <missatge>
```

--8<-- "docs/apunts/05_estrategies/img/escena_im_2.html"
/// figure-caption | #figure-merge-no-ff-squash : Fusió de branques amb `merge --no-ff` + `merge --squash --ff-only`.

Com que la branca de funcionalitat s'elimina després de la fusió,
no importa si la seua història queda neta o no.

??? example "Exemple: Integració d'una funcionalitat, pas a pas"
    Selecciona un pas de la llista per a vore com canvia el repositori.

    /// html | div.dgp-llista[data-diagrama=escena-eis-0 data-base="0"]

    1. __Estat inicial.__
        La branca `develop` té nous canvis en el repositori remot.

    2. __Actualitza `develop`.__
        Es descarrega el _commit_ nou i la branca local avança fins a `origin/develop`.

        ```bash
        git checkout develop
        git pull --ff-only
        ```

    3. __Actualitza `feature/A`.__
        Els canvis nous de `develop` s'incorporen amb un _commit_ de fusió.

        ```bash
        git checkout feature/A
        git merge --no-ff develop
        ```

    4. __Integra la funcionalitat.__
        Tots els canvis de la funcionalitat queden en un únic _commit_ nou.

        ```bash
        git checkout develop
        git merge --squash --ff-only feature/A
        git commit
        ```

    5. __Publica els canvis.__
        La branca `develop` del remot avança.

        ```bash
        git push
        ```

    6. __Elimina la branca.__
        S'elimina del repositori local i del remot. Els seus _commits_ queden __orfes__, ja que els canvis estan en el _commit_ nou.

        ```bash
        git branch -D feature/A
        git push -d origin feature/A
        ```

    ///

    --8<-- "docs/apunts/05_estrategies/img/escena_eis_0.html"

#### Llançaments { #llancaments-squash }
La branca `release/*` s'integra primer en `develop` com qualsevol funcionalitat i, després,
`main` avança de manera directa fins a `develop`.

Perquè la fusió amb `--squash --ff-only` siga possible, la branca `release/*` ha d'estar actualitzada.
Si `develop` ha avançat, primer cal incorporar-ne els canvis:

```bash
git checkout release/v1.2.0
git merge --no-ff develop
```

Després, s'integra el llançament:

```bash
git checkout develop
git merge --squash --ff-only release/v1.2.0
git commit

git checkout main
git merge --ff-only develop
git tag -a v1.2.0 -m "Versió 1.2.0"

# Elimina la branca temporal
git branch -D release/v1.2.0
```

--8<-- "docs/apunts/05_estrategies/img/escena_rsq_3.html"
/// figure-caption | #figure-squash-release : Branca de llançament amb `merge --squash --ff-only`.

!!! warning "En avançar `main` fins a `develop`, es publica tot el que conté `develop`."
    Per tant, mentre es prepara el llançament, no s'han d'integrar en `develop` funcionalitats
    que no hagen d'eixir en eixa versió. Això s'aplica a totes les estratègies lineals i semilineals.

#### Correccions { #correccions-squash }
En cada branca s'intenta fer una fusió directa i, si no és possible, es crea un _commit_ de fusió.
Normalment, `main` pot avançar de manera directa, però `develop` no, perquè ja té canvis nous.

```bash
git checkout main
git merge --ff-only hotfix/issue-241 || git merge --no-ff hotfix/issue-241 # (1)!
git tag -a v1.2.1 -m "Versió 1.2.1"

git checkout develop
git merge --ff-only hotfix/issue-241 || git merge --no-ff hotfix/issue-241

# Elimina la branca temporal
git branch -d hotfix/issue-241
```

1. L'operador `||` executa la segona ordre només si la primera falla, és a dir,
    quan no és possible fer la fusió directa.

El _commit_ de fusió en `develop` trenca puntualment la linealitat, però `main` continua sent
un antecessor de `develop`. Per això, el llançament següent encara es pot fer amb `--ff-only`.

--8<-- "docs/apunts/05_estrategies/img/escena_hsq_3.html"
/// figure-caption | #figure-squash-hotfix : Branca de correcció en les estratègies lineals i semilineal.



### `rebase` + `merge --ff-only` { #rebase-merge-ff-only }
Aquesta estratègia es basa a fer un canvi de base (`rebase`) de la branca de funcionalitat
per a després fusionar-la de manera lineal amb `merge --ff-only`.

--8<-- "docs/apunts/05_estrategies/img/escena_erf_5.html"
/// figure-caption | #figure-estrategia-rebase-ff : Esquema de branques amb `rebase` + `merge --ff-only`.

Les característiques d'aquesta estratègia són:

- __Històric complet__: manté tot l'històric de canvis[^1].
- __Història lineal__: els _commits_ s'apliquen un darrere de l'altre.
- __Conflictes complicats__: el canvi de base de funcionalitats amb molts _commits_ pot ser complicat
    quan hi ha conflictes.
- __Difícil de revertir__: revertir una funcionalitat no és trivial, ja que cal revertir diversos _commits_.

#### Funcionalitats { #funcionalitats-rebase-ff }
```bash
git checkout feature/A
git rebase develop
git checkout develop
git merge --ff-only feature/A
```

--8<-- "docs/apunts/05_estrategies/img/escena_ir_2.html"
/// figure-caption | #figure-rebase-merge-ff : Fusió de branques amb `rebase` + `merge --ff-only`.

??? example "Exemple: Integració d'una funcionalitat, pas a pas"
    Selecciona un pas de la llista per a vore com canvia el repositori.

    /// html | div.dgp-llista[data-diagrama=escena-eir-0 data-base="0"]

    1. __Estat inicial.__
        La branca `develop` té nous canvis en el repositori remot.

    2. __Actualitza `develop`.__
        Es descarrega el _commit_ nou i la branca local avança fins a `origin/develop`.

        ```bash
        git checkout develop
        git pull --ff-only
        ```

    3. __Actualitza `feature/A`.__
        Els _commits_ de la funcionalitat es tornen a aplicar damunt de `develop`.

        ```bash
        git checkout feature/A
        git rebase develop
        ```

    4. __Integra la funcionalitat.__
        `develop` avança fins a `feature/A`, sense crear cap _commit_.

        ```bash
        git checkout develop
        git merge --ff-only feature/A
        ```

    5. __Publica els canvis.__
        La branca `develop` del remot avança.

        ```bash
        git push
        ```

    6. __Elimina la branca.__
        S'elimina del repositori local i del remot. Els seus _commits_ es conserven en la història de `develop`.

        ```bash
        git branch -D feature/A
        git push -d origin feature/A
        ```

    ///

    --8<-- "docs/apunts/05_estrategies/img/escena_eir_0.html"

#### Llançaments { #llancaments-rebase-ff }
La branca `release/*` s'integra primer en `develop` com qualsevol funcionalitat i, després,
`main` avança de manera directa fins a `develop`.

```bash
git checkout release/v1.2.0
git rebase develop

git checkout develop
git merge --ff-only release/v1.2.0

git checkout main
git merge --ff-only develop
git tag -a v1.2.0 -m "Versió 1.2.0"

# Elimina la branca temporal
git branch -d release/v1.2.0
```

--8<-- "docs/apunts/05_estrategies/img/escena_rff_3.html"
/// figure-caption | #figure-rebase-ff-release : Branca de llançament amb `rebase` + `merge --ff-only`.

#### Correccions { #correccions-rebase-ff }
Les branques `hotfix/*` s'integren igual que
[amb `merge --squash --ff-only`](#correccions-squash): es fa una fusió directa si és possible
i, si no, es crea un _commit_ de fusió.

--8<-- "docs/apunts/05_estrategies/img/escena_hrf_3.html"
/// figure-caption | #figure-rebase-ff-hotfix : Branca de correcció amb `rebase` + `merge --ff-only`.

### `rebase` + `merge --no-ff` { #rebase-merge-no-ff }
Aquesta estratègia combina `rebase` i `merge --no-ff` per a aprofitar els avantatges de cadascuna
i, alhora, minimitzar-ne els inconvenients. Consisteix a fer un canvi de base (`rebase`) i, després,
fusionar la branca de funcionalitat amb un __commit de fusió__ mitjançant `merge --no-ff`.

--8<-- "docs/apunts/05_estrategies/img/escena_ern_5.html"
/// figure-caption | #figure-estrategia-rebase-no-ff : Esquema de branques amb `rebase` + `merge --no-ff`.

Les característiques d'aquesta estratègia són:

- __Històric complet__: manté tot l'històric de canvis[^1].
- __Història semilineal__: la història queda neta i les funcionalitats s'integren una després de l'altra.
- __Fàcil de revertir__: per a revertir una funcionalitat, només cal revertir un únic _commit_.
- __Conflictes complicats__: el canvi de base de funcionalitats amb molts _commits_ pot ser complicat.

#### Funcionalitats { #funcionalitats-rebase-no-ff }
```bash
git checkout feature/A
git rebase develop
git checkout develop
git merge --no-ff feature/A
```

--8<-- "docs/apunts/05_estrategies/img/escena_in_2.html"
/// figure-caption | #figure-rebase-merge-no-ff : Fusió de branques amb `rebase` + `merge --no-ff`.

??? example "Exemple: Integració d'una funcionalitat, pas a pas"
    Selecciona un pas de la llista per a vore com canvia el repositori.

    /// html | div.dgp-llista[data-diagrama=escena-ein-0 data-base="0"]

    1. __Estat inicial.__
        La branca `develop` té nous canvis en el repositori remot.

    2. __Actualitza `develop`.__
        Es descarrega el _commit_ nou i la branca local avança fins a `origin/develop`.

        ```bash
        git checkout develop
        git pull --ff-only
        ```

    3. __Actualitza `feature/A`.__
        Els _commits_ de la funcionalitat es tornen a aplicar damunt de `develop`.

        ```bash
        git checkout feature/A
        git rebase develop
        ```

    4. __Integra la funcionalitat.__
        Un _commit_ de fusió marca on s'integra la funcionalitat.

        ```bash
        git checkout develop
        git merge --no-ff feature/A
        ```

    5. __Publica els canvis.__
        La branca `develop` del remot avança.

        ```bash
        git push
        ```

    6. __Elimina la branca.__
        S'elimina del repositori local i del remot. Els seus _commits_ es conserven en la història de `develop`.

        ```bash
        git branch -D feature/A
        git push -d origin feature/A
        ```

    ///

    --8<-- "docs/apunts/05_estrategies/img/escena_ein_0.html"

#### Llançaments { #llancaments-rebase-no-ff }
La branca `release/*` s'integra primer en `develop` com qualsevol funcionalitat i, després,
`main` avança de manera directa fins a `develop`.

```bash
git checkout release/v1.2.0
git rebase develop

git checkout develop
git merge --no-ff release/v1.2.0

git checkout main
git merge --ff-only develop
git tag -a v1.2.0 -m "Versió 1.2.0"

# Elimina la branca temporal
git branch -d release/v1.2.0
```

--8<-- "docs/apunts/05_estrategies/img/escena_rnf_3.html"
/// figure-caption | #figure-rebase-no-ff-release : Branca de llançament amb `rebase` + `merge --no-ff`.

#### Correccions { #correccions-rebase-no-ff }
Les branques `hotfix/*` s'integren igual que
[amb `merge --squash --ff-only`](#correccions-squash): es fa una fusió directa si és possible
i, si no, es crea un _commit_ de fusió.

--8<-- "docs/apunts/05_estrategies/img/escena_hrn_3.html"
/// figure-caption | #figure-rebase-no-ff-hotfix : Branca de correcció amb `rebase` + `merge --no-ff`.

### Comparativa
Les quatre estratègies es diferencien, sobretot, en la forma de la història i en la facilitat
per a revertir una funcionalitat.

| Estratègia | Història | Manté tots els _commits_[^1] | Revertir una funcionalitat |
| --- | --- | --- | --- |
| `merge --no-ff` | No lineal | Sí | Un _commit_ |
| `merge --squash --ff-only` | Lineal | No | Un _commit_ |
| `rebase` + `merge --ff-only` | Lineal | Sí | Diversos _commits_ |
| `rebase` + `merge --no-ff` | Semilineal | Sí | Un _commit_ |
/// table-caption | #taula-comparativa : Comparativa de les estratègies de ramificació.

Els diagrames següents mostren el mateix flux de treball amb cada estratègia, per a poder comparar
la història que genera cadascuna.

=== "`merge --no-ff`"
    --8<-- "docs/apunts/05_estrategies/img/escena_cgf_5.html"

=== "`merge --squash --ff-only`"
    --8<-- "docs/apunts/05_estrategies/img/escena_csq_5.html"

=== "`rebase` + `merge --ff-only`"
    --8<-- "docs/apunts/05_estrategies/img/escena_crf_5.html"

=== "`rebase` + `merge --no-ff`"
    --8<-- "docs/apunts/05_estrategies/img/escena_crn_5.html"


[^1]: Segons el punt de vista, mantindre l'històric de tots els _commits_ pot ser un avantatge o un inconvenient.


## Bibliografia
/// html | div.spell-ignore
- [:lucide-external-link: 6. Control de Versiones Avanzado](https://logongas.es/doku.php?id=clase:daw:daw:2eval:tema06) per Lorenzo González Gascón
- [:lucide-external-link: War of the Git Flows](https://dev.to/scottshipp/war-of-the-git-flows-3ec2) – Dev.to
- [:lucide-external-link: Gitflow: A successful Git branching model](https://nvie.com/posts/a-successful-git-branching-model/) per Vincent Driessen
- [:lucide-external-link: OneFlow](https://www.endoflineblog.com/oneflow-a-git-branching-model-and-workflow) per Adam Ruka
- [:lucide-external-link: Trunk Based Development](https://trunkbaseddevelopment.com/)
///
