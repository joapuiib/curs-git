---
template: document.html
title: "Exercici: Estratègies de ramificació"
icon: material/pencil-outline
alias: estrategies-exercici
---

## Objectius
Aquest exercici permet aplicar una estratègia de ramificació en un projecte. En acabar, has de saber:

- Distingir les diferents estratègies de ramificació.
- Aplicar les diferents estratègies de ramificació.
- Identificar els principals avantatges i inconvenients de cada estratègia de ramificació.
- Identificar i solucionar els problemes associats a cada estratègia de ramificació.


## Lliurament
Per a lliurar aquest exercici, tria una de les opcions següents:

=== "Document PDF"
    Documenta els passos realitzats en un document de text.

    - Inclou captures de pantalla amb els passos realitzats i els resultats obtinguts.

        > És recomanable mostrar l'estat del repositori amb `git status` o `git lga`.

        > Retalla les captures de pantalla per mostrar només la informació rellevant.

    - Lliura el document en format __PDF__.

=== "Vídeo de la pantalla"
    Una vegada acabat l'exercici, grava un vídeo de la pantalla on mostres i expliques
    els passos realitzats i el resultat final.

    > No cal que aparegues en el vídeo, només la pantalla.

    - La durada __màxima__ del vídeo és de 10 minuts.

    !!! important "No esborres les branques de funcionalitat durant l'exercici, per a poder mostrar-les en el vídeo."

En qualsevol cas, lliura també la carpeta amb el repositori de Git que has creat durant l'exercici,
comprimida en format `.zip` o `.tgz`.


## Enunciat
Crea un repositori de Git per a guardar les teues pel·lícules i sèries preferides.

Per a mantindre l'ordre en el repositori, utilitza una estratègia de ramificació amb les branques següents:

- __Branca principal__: `main`.
- __Branca de desenvolupament__: `develop`.
- __Branques de funcionalitat__: `feature/*`.

Per a integrar les branques de funcionalitat en la branca de desenvolupament,
utilitza la tècnica [__`merge --squash --ff-only`__][merge-squash].

[merge-squash]: estrategies.md#merge-squash-ff-only

### Tasca
Pots fer aquest exercici en el teu ordinador o en el __simulador de Git__ d'aquesta pàgina,
una terminal que s'executa en el navegador. Després de cada ordre, el simulador comprova
l'estat del repositori `~/bloc5_exercici` i marca els passos que ja has completat.

/// git-terminal | Exercici: Estratègies de ramificació
    id: estrategies
    repo: ~/bloc5_exercici
///

!!! warning "El simulador només admet les ordres de Git més habituals i guarda els fitxers en el navegador. Per lliurar el repositori, descarrega'l amb el botó :material-download: de la terminal."

1. Crea un repositori de Git anomenat `bloc5_exercici`.

    ///> check | repo()

2. Crea un fitxer `README.md` amb la descripció que vulgues del teu repositori.

    ///> check | file('README.md')

3. Crea un primer _commit_ amb el fitxer `README.md`.

    ///> check | inTree('HEAD', 'README.md')
    ///# error | commits() >= 1 && !inTree('HEAD', 'README.md') # El _commit_ no inclou `README.md`. Afig el fitxer a l'àrea de preparació amb `git add README.md` i torna a fer el _commit_.

4. Crea una branca `develop` a partir de la branca `main`.

    ///> check | branch('develop')

5. Crea les branques de funcionalitat següents:

    ///> check | branches().filter((b) => b.startsWith('feature/pelicules-')).length >= 2 && branches().filter((b) => b.startsWith('feature/series-')).length >= 2
    ///# error | branches().some((b) => /^features?[-_]/.test(b) || b.startsWith('features/')) # Els noms de les branques de funcionalitat han de començar per `feature/`. Reanomena-les amb `git branch -m <nom-actual> <nom-nou>`.

    - `feature/pelicules-genere-1`
    - `feature/pelicules-genere-2`
    - `feature/series-genere-3`
    - `feature/series-genere-4`

    > Substitueix `genere-N` per un gènere de pel·lícules o sèries que t'agrade.

6. En cada branca de funcionalitat, afig tants elements del tipus i del gènere de la branca com vulgues.

    ///> check | branches().filter((b) => b.startsWith('feature/')).length >= 4 && branches().filter((b) => b.startsWith('feature/')).every((b) => ahead(b, 'develop') >= 2)
    ///# error | ahead('develop', 'main') > 0 # Has fet _commits_ en la branca `develop`, però en aquest pas només es fan en les branques de funcionalitat. Des de `develop`, elimina'ls amb `git reset --hard main` i fes-los en la branca que toca.
    ///# error | ahead('main', 'develop') > 0 # Has fet _commits_ en la branca `main`, però en aquest pas només es fan en les branques de funcionalitat. Des de `main`, elimina'ls amb `git reset --hard develop` i fes-los en la branca que toca.

    === "`feature/pelicules-genere-N`"
        - Afig, com a mínim, dues pel·lícules del gènere triat al fitxer `pelicules.txt`.
        - Cada pel·lícula ha d'estar en un :octicons-git-commit-16: _commit_ diferent.

    === "`feature/series-genere-N`"
        - Afig, com a mínim, dues sèries del gènere triat al fitxer `series.txt`.
        - Cada sèrie ha d'estar en un :octicons-git-commit-16: _commit_ diferent.

    !!! docs "Mostra l'estat del repositori amb `git lga` amb totes les branques de funcionalitat."

7. Integra les branques de funcionalitat en la branca `develop` amb la tècnica
    [__`merge --squash --ff-only`__][merge-squash].

    ///> check | merges('develop') === 0 && commits('develop') >= 5 && inTree('develop', 'pelicules.txt') && inTree('develop', 'series.txt')
    ///# error | merges('develop') > 0 # La branca `develop` té un _commit_ de fusió: integra les branques amb `git merge --squash`, no amb `git merge`. Fes clic en la icona del pas 6 per tornar-hi i repeteix la integració.
    ///# error | branches().filter((b) => b.startsWith('feature/')).some((b) => includes('develop', b)) # La branca `develop` conté els _commits_ d'una branca de funcionalitat: l'has integrada sense `--squash`. Fes clic en la icona del pas 6 per tornar-hi i repeteix la integració.

    !!! notice "Recorda actualitzar les branques de funcionalitat amb la branca de desenvolupament amb `git merge --no-ff` abans d'integrar-les."

    !!! docs "Mostra l'estat del repositori amb `git lga` després de cada integració, abans i després d'esborrar la branca de funcionalitat."

8. Publica els canvis en la branca principal `main`.

    ///> check | same('main', 'develop') && commits('main') >= 5
    ///# error | isMerge('main') # Has publicat els canvis amb un _commit_ de fusió, però ha de ser una fusió directa. Desfés-la amb `git reset --hard HEAD~1` i fusiona amb `git merge --ff-only develop`.

    !!! docs "Mostra l'estat del repositori amb `git lga`."

## Estat final
En acabar l'exercici, i després d'eliminar les branques de funcionalitat,
l'històric del repositori ha de tindre una estructura semblant a aquesta:

```shellconsole
jpuigcerver@fp:~/bloc5_exercici (main) $ git lga
* 2c075dd - (1 second ago) Sèries del gènere 4 - Joan Puigcerver (HEAD -> main, develop)
* f9152dc - (1 second ago) Sèries del gènere 3 - Joan Puigcerver
* b7bf0a5 - (2 seconds ago) Pel·lícules del gènere 2 - Joan Puigcerver
* 2bc4029 - (3 seconds ago) Pel·lícules del gènere 1 - Joan Puigcerver
* ec0e2bd - (5 seconds ago) Commit inicial - Joan Puigcerver
```

## :material-rocket-launch-outline:{ style="color: var(--md-admonition-color--extension)" } Ampliacions

Si has acabat l'exercici, pots aprofundir amb aquesta proposta, que no és necessària per a superar l'activitat:

- Repeteix l'exercici amb altres tècniques per a integrar les branques de funcionalitat
    en la branca de desenvolupament:
    [`merge --no-ff`][merge-no-ff], [`rebase` + `merge --ff-only`][rebase-merge-ff-only]
    i [`rebase` + `merge --no-ff`][rebase-merge-no-ff].
    Quina tècnica t'agrada més i per què?

[merge-no-ff]: estrategies.md#merge-no-ff
[rebase-merge-ff-only]: estrategies.md#rebase-merge-ff-only
[rebase-merge-no-ff]: estrategies.md#rebase-merge-no-ff
