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

!!! note "No cal utilitzar tots els tipus de branques."
    Per exemple, en projectes xicotets, potser no cal una branca de desenvolupament `develop`
    ni branques de llançament `release/*`.


## Branques amb un propòsit únic
Les estratègies de ramificació més habituals es basen a crear diferents _tipologies_ de branques,
cadascuna amb un __propòsit concret__ i una sèrie de regles per a crear-les, incorporar-les i eliminar-les:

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


## Branca principal i de desenvolupament
La __branca principal__ és la branca on es troba la versió publicada i estable del projecte.
Normalment s'anomena `main`.

La __branca de desenvolupament__ és la branca on es troba l'estat actual del projecte,
on s'incorporen les funcionalitats noves que ja estan implementades i provades, però que encara
no s'han publicat. Normalment s'anomena `dev`, `develop` o `development`.

--8<-- "docs/apunts/05_estrategies/img/escena_emd_0.html"
/// figure-caption | #figure-main-develop : Branca principal i de desenvolupament.


## Branques de funcionalitat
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


### Integració
Per a integrar les funcionalitats en la branca de desenvolupament `develop`, se segueix un procés
que varia en alguns passos segons la tècnica d'integració, explicada en els apartats següents.
Selecciona un pas de la llista per a vore com canvia el repositori.

=== ":lucide-thumbs-up:{ .text-success title="Opció recomanada" } `merge --squash --ff-only`"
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

=== "`merge --no-ff`"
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

=== "`rebase` + `merge --ff-only`"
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

=== "`rebase` + `merge --no-ff`"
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

!!! tip "Per a evitar conflictes i errors, configura `git pull` perquè només incorpore canvis de manera __directa (_fast-forward_)__."
    ```bash
    git config [--global] pull.ff only
    ```

!!! danger "És possible que, mentre feies aquest procés, altres persones hagen publicat canvis nous en la branca `develop`."
    En aquest cas, la teua branca `develop` no està actualitzada i no es pot publicar.
    Cal tornar la branca `develop` a l'estat del repositori remot i repetir el procés d'integració.

    ```bash
    git checkout develop
    git reset --hard origin/develop
    ```


### `merge --no-ff`
__Gitflow__ és una de les estratègies de ramificació més conegudes i utilitzades en projectes
de desenvolupament de programari. Es basa en la creació de les branques `main`, `develop`,
`feature/*`, `release/*` i `hotfix/*`.

--8<-- "docs/apunts/05_estrategies/img/escena_egf_5.html"
/// figure-caption | #figure-gitflow : Esquema de branques amb Gitflow.

La particularitat d'aquesta estratègia és que __totes les fusions de branques__ es fan amb
`merge --no-ff`, tant les de les branques `feature/*` en `develop` com les de les branques `release/*`
i `hotfix/*`. D'aquesta manera, es conserva la història de cada branca, que s'incorpora amb un
__commit de fusió__.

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

Les característiques d'aquesta opció són:

- __Històric complet__: manté tot l'històric de canvis[^1].
- __Història no lineal__: els _commits_ de fusió fan que la història no siga lineal.
- __Fàcil de revertir__: per a revertir una funcionalitat, només cal revertir un únic _commit_.
- __Difícil de seguir__: en projectes amb moltes funcionalitats, la història pot ser difícil de seguir.


### `rebase` + `merge --ff-only`
Aquesta tècnica es basa a fer un canvi de base (`rebase`) de la branca de funcionalitat
per a després fusionar-la de manera lineal amb `merge --ff-only`.

```bash
git checkout feature/A
git rebase develop
git checkout develop
git merge --ff-only feature/A
```

--8<-- "docs/apunts/05_estrategies/img/escena_ir_2.html"
/// figure-caption | #figure-rebase-merge-ff : Fusió de branques amb `rebase` + `merge --ff-only`.

Les característiques d'aquesta opció són:

- __Històric complet__: manté tot l'històric de canvis[^1].
- __Història lineal__: els _commits_ s'apliquen un darrere de l'altre.
- __Conflictes complicats__: el canvi de base de funcionalitats amb molts _commits_ pot ser complicat
    quan hi ha conflictes.
- __Difícil de revertir__: revertir una funcionalitat no és trivial, ja que cal revertir diversos _commits_.


### `rebase` + `merge --no-ff`
Aquesta tècnica combina les dues anteriors per a aprofitar els avantatges de cadascuna
i, alhora, minimitzar-ne els inconvenients. Consisteix a fer un canvi de base (`rebase`) i, després,
fusionar la branca de funcionalitat amb un __commit de fusió__ mitjançant `merge --no-ff`.

```bash
git checkout feature/A
git rebase develop
git checkout develop
git merge --no-ff feature/A
```

--8<-- "docs/apunts/05_estrategies/img/escena_in_2.html"
/// figure-caption | #figure-rebase-merge-no-ff : Fusió de branques amb `rebase` + `merge --no-ff`.

Les característiques d'aquesta opció són:

- __Històric complet__: manté tot l'històric de canvis[^1].
- __Història semilineal__: la història queda neta i les funcionalitats s'integren una després de l'altra.
- __Fàcil de revertir__: per a revertir una funcionalitat, només cal revertir un únic _commit_.
- __Conflictes complicats__: el canvi de base de funcionalitats amb molts _commits_ pot ser complicat.


### `merge --squash --ff-only`
Aquesta tècnica consisteix a fusionar les branques de funcionalitat amb la branca de desenvolupament `develop`
amb `merge --squash --ff-only`, de manera que tots els _commits_ de la branca de funcionalitat
es fusionen en un __únic _commit___.

!!! recommend "Aquesta és la tècnica d'integració recomanada."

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

Les característiques d'aquesta opció són:

- __Històric parcial__: no manté tot l'històric de canvis[^1].
- __Història lineal__: cada funcionalitat ocupa un únic _commit_ en la branca `develop`.
- __Fàcil de revertir__: per a revertir una funcionalitat, només cal revertir un únic _commit_.
- __Revisió senzilla__: facilita la revisió de codi, ja que tots els canvis es troben en un únic _commit_.
- __Menys soroll__: evita la sobrecàrrega de _commits_ en la branca de desenvolupament `develop`.
- __Llibertat en la branca de funcionalitat__: l'equip de desenvolupament no s'ha de preocupar
    de com queda la història de la branca de funcionalitat i pot fer _micro-commits_,
    ja que desapareixen quan la branca s'esborra després d'integrar-la.

## Branques de llançament
Les __branques de llançament__ són branques temporals que s'utilitzen per a preparar el llançament d'una versió.
Normalment, el seu prefix és `release/`.

Aquestes branques s'utilitzen per a fer tasques específiques de preparació del llançament, com ara:

- __Versió__: actualitzar la versió del projecte.
- __Configuració__: preparar paràmetres de configuració específics per al llançament.

!!! tip "Si el teu projecte no necessita tasques específiques per a preparar el llançament, pots prescindir d'aquestes branques i fusionar directament la branca de desenvolupament `develop` amb la branca principal `main`."

En aquestes branques es treballa de la mateixa manera que en qualsevol branca de funcionalitat.
L'única diferència és que també cal integrar els canvis en la __branca principal__.
El flux de treball amb aquestes branques és el següent:

1. Es creen a partir de la branca de desenvolupament `develop`.
2. Es fan les tasques de preparació del llançament.
3. S'integren els canvis en la branca de desenvolupament `develop`.
4. S'integren els canvis en la branca principal `main`.

!!! info "La integració de la branca `release/*` en `main` i `develop` depén de la tècnica d'integració triada."

![Branques de llançament](img/release.light.png#only-light)
![Branques de llançament](img/release.dark.png#only-dark)
/// figure-caption | #figure-release : Branques de llançament.


## Branques de correcció
Les __branques de correcció__ són branques temporals que s'utilitzen per a corregir errors crítics
en el codi estable del projecte, quan la correcció no pot esperar a la versió següent.
Normalment, el seu prefix és `hotfix/`.

!!! danger "Aquestes branques només s'han d'utilitzar per a corregir errors crítics que afecten la versió publicada del projecte i que s'han de corregir immediatament."
    Aquestes branques poden dificultar el flux de treball, sobretot si es vol mantindre
    una __història lineal__ del projecte.

El flux de treball amb aquestes branques és el següent:

1. Es creen a partir de la branca principal `main`.
2. Es fan les correccions necessàries.
3. S'integren els canvis en la branca de desenvolupament `develop`.
4. S'integren els canvis en la branca principal `main`.

![Branques de correcció](img/hotfix.light.png#only-light)
![Branques de correcció](img/hotfix.dark.png#only-dark)
/// figure-caption | #figure-hotfix : Branques de correcció.

[^1]: Segons el punt de vista, mantindre l'històric de tots els _commits_ pot ser un avantatge o un inconvenient.


## Bibliografia
/// html | div.spell-ignore
- [:lucide-external-link: 6. Control de Versiones Avanzado](https://logongas.es/doku.php?id=clase:daw:daw:2eval:tema06) per Lorenzo González Gascón
- [:lucide-external-link: War of the Git Flows](https://dev.to/scottshipp/war-of-the-git-flows-3ec2) – Dev.to
- [:lucide-external-link: Gitflow: A successful Git branching model](https://nvie.com/posts/a-successful-git-branching-model/) per Vincent Driessen
- [:lucide-external-link: OneFlow](https://www.endoflineblog.com/oneflow-a-git-branching-model-and-workflow) per Adam Ruka
- [:lucide-external-link: Trunk Based Development](https://trunkbaseddevelopment.com/)
///
