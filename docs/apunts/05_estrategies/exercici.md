---
template: document.html
title: "Exercici: Estratègies de ramificació"
icon: lucide/pencil
alias: estrategies-exercici
---

## Objectius
Aquest exercici permet aplicar una estratègia de ramificació en un projecte. En acabar, has de saber:

- Organitzar un repositori amb una branca principal, una de desenvolupament i branques de funcionalitat.
- Integrar una branca de funcionalitat en un únic _commit_.
- Resoldre els conflictes que apareixen en integrar diverses branques de funcionalitat.


## Lliurament
Per a lliurar aquest exercici, has de pujar dues coses: els passos que has fet, documentats en
un PDF o en un vídeo, i el repositori de Git resultant.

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

El repositori es lliura de manera diferent segons on hages fet l'exercici:

- __En el teu ordinador__: comprimeix la carpeta `bloc5_exercici` en format `.zip` o `.tgz`.
- __En el simulador__: descarrega el repositori amb el botó :material-download: de la terminal.


## Enunciat
Crea un repositori de Git per a guardar les teues pel·lícules i sèries preferides.

Per a mantindre l'ordre en el repositori, utilitza una estratègia de ramificació amb les branques següents:

- __Branca principal__: `main`.
- __Branca de desenvolupament__: `develop` o `dev`.
- __Branques de funcionalitat__: `feature/*` o `feat/*`.

Per a integrar les branques de funcionalitat en la branca de desenvolupament,
utilitza la tècnica [__`merge --squash --ff-only`__][merge-squash].

[merge-squash]: estrategies.md#merge-squash-ff-only

### Tasca
Fes els passos següents en ordre. L'objectiu és observar com queda la història de `develop`
quan cada funcionalitat s'integra en un únic _commit_.

/// git-terminal | Exercici: Estratègies de ramificació
    id: estrategies
    repo: ~/bloc5_exercici
__Practica aquest exercici en el simulador de Git__

Escriu les ordres en la terminal del navegador. Cada pas es marca automàticament quan el repositori arriba a l'estat que demana l'enunciat.

!!! warning "El simulador no substitueix un entorn de treball real. Et pot servir per fer l'exercici, però aprendràs més si el fas en el teu ordinador, amb Git i les teues ferramentes habituals."
///

1. Crea un repositori de Git anomenat `bloc5_exercici`.

    ///> check | repo()

2. Crea un fitxer `README.md` amb la descripció que vulgues del teu repositori.

    ///> check | file('README.md')

3. Crea un primer _commit_ amb el fitxer `README.md`.

    ///> check | inTree('HEAD', 'README.md')
    ///# error | commits() >= 1 && !inTree('HEAD', 'README.md') # El _commit_ no inclou `README.md`. Afig el fitxer a l'àrea de preparació amb `git add README.md` i torna a fer el _commit_.

4. Crea una branca `develop` a partir de la branca `main`.

    ///> check | branch('develop') || branch('dev')

5. Crea les branques de funcionalitat següents:

    ///> check | branches().filter((b) => /^feat(ure)?\/pelicules-/.test(b)).length >= 2 && branches().filter((b) => /^feat(ure)?\/series-/.test(b)).length >= 2
    ///# error | branches().some((b) => /^features?[-_]/.test(b) || b.startsWith('features/')) # Els noms de les branques de funcionalitat han de començar per `feature/`. Reanomena-les amb `git branch -m <nom-actual> <nom-nou>`.

    - `feature/pelicules-genere-1`
    - `feature/pelicules-genere-2`
    - `feature/series-genere-3`
    - `feature/series-genere-4`

    > Substitueix `genere-N` per un gènere de pel·lícules o sèries que t'agrade.

    !!! docs "Documenta l'estat del repositori amb `git lga` quan hages creat cada branca de funcionalitat."

6. En la branca `feature/pelicules-genere-1`, afig com a mínim dues pel·lícules del gènere
    triat al fitxer `pelicules.txt`, una en cada línia.

    ///> check | branches().filter((b) => /^feat(ure)?\/pelicules-/.test(b) && ahead(b, (branch('dev') ? 'dev' : 'develop')) >= 2).length >= 1
    ///# error | ahead((branch('dev') ? 'dev' : 'develop'), 'main') > 0 # Has fet _commits_ en la branca `develop`, però en aquest pas només es fan en les branques de funcionalitat. Des de `develop`, elimina'ls amb `git reset --hard main` i fes-los en la branca que toca.
    ///# error | ahead('main', (branch('dev') ? 'dev' : 'develop')) > 0 # Has fet _commits_ en la branca `main`, però en aquest pas només es fan en les branques de funcionalitat. Des de `main`, elimina'ls amb `git reset --hard develop` i fes-los en la branca que toca.

    > Cada pel·lícula ha d'estar en un :lucide-git-commit-horizontal: _commit_ diferent.

7. Fes el mateix en la branca `feature/pelicules-genere-2`, amb pel·lícules del seu gènere.

    ///> check | branches().filter((b) => /^feat(ure)?\/pelicules-/.test(b) && ahead(b, (branch('dev') ? 'dev' : 'develop')) >= 2).length >= 2
    ///# error | ahead((branch('dev') ? 'dev' : 'develop'), 'main') > 0 # Has fet _commits_ en la branca `develop`, però en aquest pas només es fan en les branques de funcionalitat. Des de `develop`, elimina'ls amb `git reset --hard main` i fes-los en la branca que toca.
    ///# error | ahead('main', (branch('dev') ? 'dev' : 'develop')) > 0 # Has fet _commits_ en la branca `main`, però en aquest pas només es fan en les branques de funcionalitat. Des de `main`, elimina'ls amb `git reset --hard develop` i fes-los en la branca que toca.

8. En la branca `feature/series-genere-3`, afig com a mínim dues sèries del gènere triat
    al fitxer `series.txt`, una en cada línia.

    ///> check | branches().filter((b) => /^feat(ure)?\/series-/.test(b) && ahead(b, (branch('dev') ? 'dev' : 'develop')) >= 2).length >= 1
    ///# error | ahead((branch('dev') ? 'dev' : 'develop'), 'main') > 0 # Has fet _commits_ en la branca `develop`, però en aquest pas només es fan en les branques de funcionalitat. Des de `develop`, elimina'ls amb `git reset --hard main` i fes-los en la branca que toca.
    ///# error | ahead('main', (branch('dev') ? 'dev' : 'develop')) > 0 # Has fet _commits_ en la branca `main`, però en aquest pas només es fan en les branques de funcionalitat. Des de `main`, elimina'ls amb `git reset --hard develop` i fes-los en la branca que toca.

    > Cada sèrie ha d'estar en un :lucide-git-commit-horizontal: _commit_ diferent.

9. Fes el mateix en la branca `feature/series-genere-4`, amb sèries del seu gènere.

    ///> check | branches().filter((b) => /^feat(ure)?\/series-/.test(b) && ahead(b, (branch('dev') ? 'dev' : 'develop')) >= 2).length >= 2
    ///# error | ahead((branch('dev') ? 'dev' : 'develop'), 'main') > 0 # Has fet _commits_ en la branca `develop`, però en aquest pas només es fan en les branques de funcionalitat. Des de `develop`, elimina'ls amb `git reset --hard main` i fes-los en la branca que toca.
    ///# error | ahead('main', (branch('dev') ? 'dev' : 'develop')) > 0 # Has fet _commits_ en la branca `main`, però en aquest pas només es fan en les branques de funcionalitat. Des de `main`, elimina'ls amb `git reset --hard develop` i fes-los en la branca que toca.

    !!! docs "Documenta l'estat del repositori amb `git lga` abans de començar les integracions i després de cadascuna."

10. Integra la branca `feature/pelicules-genere-1` en `develop` amb la tècnica
    [__`merge --squash --ff-only`__][merge-squash]. Després, elimina la branca.

    ///> check | commits((branch('dev') ? 'dev' : 'develop')) >= 2 && merges((branch('dev') ? 'dev' : 'develop')) === 0 && inTree((branch('dev') ? 'dev' : 'develop'), 'pelicules.txt') && branches().filter((b) => /^feat(ure)?\/pelicules-/.test(b)).length === 1
    ///# error | merges((branch('dev') ? 'dev' : 'develop')) > 0 # La branca `develop` té un _commit_ de fusió: integra les branques amb `git merge --squash`, no amb `git merge`. Fes clic en la icona del pas 9 per tornar-hi i repeteix la integració.
    ///# error | branches().filter((b) => /^feat(ure)?\//.test(b)).some((b) => includes((branch('dev') ? 'dev' : 'develop'), b)) # La branca `develop` conté els _commits_ d'una branca de funcionalitat: l'has integrada sense `--squash`. Fes clic en la icona del pas 9 per tornar-hi i repeteix la integració.

    > El missatge del _commit_ d'integració ha d'indicar la funcionalitat: «Pel·lícules de _gènere_».

11. Fes el mateix amb la branca `feature/pelicules-genere-2`.

    ///> check | commits((branch('dev') ? 'dev' : 'develop')) >= 3 && merges((branch('dev') ? 'dev' : 'develop')) === 0 && !branches().some((b) => /^feat(ure)?\/pelicules-/.test(b))
    ///# error | merges((branch('dev') ? 'dev' : 'develop')) > 0 # La branca `develop` té un _commit_ de fusió: integra les branques amb `git merge --squash`, no amb `git merge`. Fes clic en la icona del pas 10 per tornar-hi i repeteix la integració.
    ///# error | branches().filter((b) => /^feat(ure)?\//.test(b)).some((b) => includes((branch('dev') ? 'dev' : 'develop'), b)) # La branca `develop` conté els _commits_ d'una branca de funcionalitat: l'has integrada sense `--squash`. Fes clic en la icona del pas 10 per tornar-hi i repeteix la integració.

12. Fes el mateix amb la branca `feature/series-genere-3`.

    ///> check | commits((branch('dev') ? 'dev' : 'develop')) >= 4 && merges((branch('dev') ? 'dev' : 'develop')) === 0 && inTree((branch('dev') ? 'dev' : 'develop'), 'series.txt') && branches().filter((b) => /^feat(ure)?\/series-/.test(b)).length === 1
    ///# error | merges((branch('dev') ? 'dev' : 'develop')) > 0 # La branca `develop` té un _commit_ de fusió: integra les branques amb `git merge --squash`, no amb `git merge`. Fes clic en la icona del pas 11 per tornar-hi i repeteix la integració.
    ///# error | branches().filter((b) => /^feat(ure)?\//.test(b)).some((b) => includes((branch('dev') ? 'dev' : 'develop'), b)) # La branca `develop` conté els _commits_ d'una branca de funcionalitat: l'has integrada sense `--squash`. Fes clic en la icona del pas 11 per tornar-hi i repeteix la integració.

13. Fes el mateix amb la branca `feature/series-genere-4`.

    ///> check | commits((branch('dev') ? 'dev' : 'develop')) >= 5 && merges((branch('dev') ? 'dev' : 'develop')) === 0 && !branches().some((b) => /^feat(ure)?\//.test(b))
    ///# error | merges((branch('dev') ? 'dev' : 'develop')) > 0 # La branca `develop` té un _commit_ de fusió: integra les branques amb `git merge --squash`, no amb `git merge`. Fes clic en la icona del pas 12 per tornar-hi i repeteix la integració.
    ///# error | branches().filter((b) => /^feat(ure)?\//.test(b)).some((b) => includes((branch('dev') ? 'dev' : 'develop'), b)) # La branca `develop` conté els _commits_ d'una branca de funcionalitat: l'has integrada sense `--squash`. Fes clic en la icona del pas 12 per tornar-hi i repeteix la integració.

14. Publica els canvis en la branca principal `main`.

    ///> check | same('main', (branch('dev') ? 'dev' : 'develop')) && commits('main') >= 5
    ///# error | isMerge('main') # Has publicat els canvis amb un _commit_ de fusió, però ha de ser una fusió directa. Desfés-la amb `git reset --hard HEAD~1` i fusiona amb `git merge --ff-only develop`.

## Estat final
En acabar l'exercici, l'històric del repositori ha de tindre una estructura semblant a aquesta:

```shellconsole
jpuigcerver@fp:~/bloc5_exercici (main) $ git lga
* 2c075dd - (1 second ago) Sèries del gènere 4 - Joan Puigcerver (HEAD -> main, develop)
* f9152dc - (1 second ago) Sèries del gènere 3 - Joan Puigcerver
* b7bf0a5 - (2 seconds ago) Pel·lícules del gènere 2 - Joan Puigcerver
* 2bc4029 - (3 seconds ago) Pel·lícules del gènere 1 - Joan Puigcerver
* ec0e2bd - (5 seconds ago) Commit inicial - Joan Puigcerver
```

## :lucide-rocket:{ style="color: var(--md-admonition-color--extension)" } Ampliacions

Si has acabat l'exercici, pots aprofundir amb aquesta proposta, que no és necessària per a superar l'activitat:

- Repeteix l'exercici amb altres tècniques per a integrar les branques de funcionalitat
    en la branca de desenvolupament:
    [`merge --no-ff`][merge-no-ff], [`rebase` + `merge --ff-only`][rebase-merge-ff-only]
    i [`rebase` + `merge --no-ff`][rebase-merge-no-ff].
    Quina tècnica t'agrada més i per què?

[merge-no-ff]: estrategies.md#merge-no-ff
[rebase-merge-ff-only]: estrategies.md#rebase-merge-ff-only
[rebase-merge-no-ff]: estrategies.md#rebase-merge-no-ff
