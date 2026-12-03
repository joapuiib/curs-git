---
template: document.html
title: "Exercici: Branques"
icon: material/pencil-outline
alias: branques-exercici
---

## Objectius
Aquest exercici permet practicar el treball amb branques. En acabar, has de saber:

- Crear i eliminar branques.
- Fer canvis en una branca.
- Canviar de branca.
- Fusionar branques.
- Canviar la base d'una branca.
- Resoldre conflictes en la fusió de branques.
- Resoldre conflictes en el canvi de base d'una branca.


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

- __En el teu ordinador__: comprimeix la carpeta `bloc2_exercici` en format `.zip` o `.tgz`.
- __En el simulador__: descarrega el repositori amb el botó :material-download: de la terminal.


## Exercici
Fes els passos següents en ordre. L'objectiu és observar com evoluciona la història del
repositori quan crees, fusiones i canvies la base de les branques.

/// git-terminal | Exercici: Branques
    id: branques
    repo: ~/bloc2_exercici
__Practica aquest exercici en el simulador de Git__

Escriu les ordres en la terminal del navegador. Cada pas es marca automàticament quan el repositori arriba a l'estat que demana l'enunciat.

!!! warning "El simulador no substitueix un entorn de treball real. Et pot servir per fer l'exercici, però aprendràs més si el fas en el teu ordinador, amb Git i les teues ferramentes habituals."
///

### Inicialització
!!! important annotate "Comprova l'estat del repositori amb `git status` i `git lga` (1) després de cada ordre per entendre els diferents estats dels fitxers."

1. Revisa [[introduccio#historic-de-canvis-git-log]] per vore la configuració de l'àlies `git lga`.

!!! danger "Crea el repositori __en una carpeta independent__ per evitar problemes amb els altres exemples i exercicis."


1. Crea un directori anomenat `bloc2_exercici` en la teua carpeta de treball.

    ///> check | exists()

1. Inicialitza un repositori de Git en aquest directori.

    ///> check | repo()

1. Reanomena la branca principal a `main`.

    ///> check | onBranch('main') && !branch('master')
    ///# error | branch('main') && branch('master') # Has creat una branca `main` nova en lloc de reanomenar `master`. Canvia a `master` amb `git switch master`, esborra `main` amb `git branch -D main` i reanomena la branca amb `git branch -m main`.

1. Crea un fitxer anomenat `llibres.txt` i afig tres llibres que t'agraden, un en cada línia.

    ///> check | lines('llibres.txt') >= 3

1. Fes un primer _commit_. Tria un missatge significatiu.

    ///> check | inTree('HEAD', 'llibres.txt')
    ///# error | commits() >= 1 && !inTree('HEAD', 'llibres.txt') # El _commit_ no inclou `llibres.txt`. Afig el fitxer a l'àrea de preparació amb `git add llibres.txt` i torna a fer el _commit_.


### Fusió directa
1. Crea una branca anomenada `musica` i situa't en aquesta branca.

    ///> check | onBranch('musica')
    ///# error | branch('musica') && !onBranch('musica') # Has creat la branca `musica`, però no hi has canviat. Canvia a la branca amb `git switch musica`.

1. Crea un fitxer anomenat `musica.txt` i afig tres cançons que t'agraden, una en cada línia.

    ///> check | lines('musica.txt') >= 3

1. Fes un _commit_ en aquesta branca.

    ///> check | changedSince('musica', 'main', 'musica.txt')
    /// error | ahead('main', 'musica') > 0
    Has fet el _commit_ en la branca `main`, i no en `musica`. Per moure'l a la branca correcta:

    1. Apunta la branca `musica` a aquest _commit_ amb `git branch -f musica`.
    1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
    1. Canvia a la branca `musica` amb `git switch musica`.
    ///

1. Incorpora els canvis de `musica` a la branca `main` amb una fusió.

    ///> check | onBranch('main') && includes('main', 'musica')

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Fusió de branques divergents
1. Des de la branca `main`, crea les branques `mes-llibres` i `mes-musica`.

    ///> check | branch('mes-llibres') && branch('mes-musica')

1. Des de la branca `mes-llibres`:
    1. Afig un llibre a `llibres.txt`, en una línia nova.

        ///> check | onBranch('mes-llibres') && dirty('llibres.txt') || changedSince('mes-llibres', 'main', 'llibres.txt')
        ///# error | onBranch('main') && dirty('llibres.txt') # Estàs modificant `llibres.txt` en la branca `main`. Canvia a la branca `mes-llibres` amb `git switch mes-llibres`: els canvis sense confirmar es mantenen en el directori de treball.

    1. Fes un _commit_.

        ///> check | changedSince('mes-llibres', 'main', 'llibres.txt')
        /// error | ahead('main', 'mes-llibres') > 0
        Has fet el _commit_ en la branca `main`, i no en `mes-llibres`. Per moure'l a la branca correcta:

        1. Apunta la branca `mes-llibres` a aquest _commit_ amb `git branch -f mes-llibres`.
        1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
        1. Canvia a la branca `mes-llibres` amb `git switch mes-llibres`.
        ///

1. Des de la branca `mes-musica`:
    1. Afig una cançó a `musica.txt`, en una línia nova.

        ///> check | onBranch('mes-musica') && dirty('musica.txt') || changedSince('mes-musica', 'main', 'musica.txt')
        ///# error | onBranch('main') && dirty('musica.txt') # Estàs modificant `musica.txt` en la branca `main`. Canvia a la branca `mes-musica` amb `git switch mes-musica`: els canvis sense confirmar es mantenen en el directori de treball.

    1. Fes un _commit_.

        ///> check | changedSince('mes-musica', 'main', 'musica.txt')
        /// error | ahead('main', 'mes-musica') > 0
        Has fet el _commit_ en la branca `main`, i no en `mes-musica`. Per moure'l a la branca correcta:

        1. Apunta la branca `mes-musica` a aquest _commit_ amb `git branch -f mes-musica`.
        1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
        1. Canvia a la branca `mes-musica` amb `git switch mes-musica`.
        ///

1. Incorpora els canvis de `mes-llibres` a la branca `main` amb una fusió.

    ///> check | includes('main', 'mes-llibres')

1. Incorpora els canvis de `mes-musica` a la branca `main` amb una fusió.

    ///> check | includes('main', 'mes-musica') && isMerge('main')
    ///# error | includes('mes-musica', 'mes-llibres') && !includes('main', 'mes-musica') # Has fusionat `main` en la branca `mes-musica`, i no al revés. Canvia a la branca `main` amb `git switch main` i fusiona-la amb `git merge mes-musica`.

!!! info "La primera fusió hauria de ser [directa][directa] i la segona [amb un _commit_ de fusió][merge-commit]."

[directa]: ./branques.md#fusio-directa
[merge-commit]: ./branques.md#fusio-de-branques-divergents

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Resolució de conflictes en la fusió
1. Des de la branca `main`, crea les branques `llibres-ciencia-ficcio` i `llibres-fantasia`.

    ///> check | branch('llibres-ciencia-ficcio') && branch('llibres-fantasia')

1. Des de la branca `llibres-ciencia-ficcio`:
    1. Afig un llibre de ciència-ficció a `llibres.txt`, en una línia nova.

        ///> check | onBranch('llibres-ciencia-ficcio') && dirty('llibres.txt') || changedSince('llibres-ciencia-ficcio', 'main', 'llibres.txt')
        ///# error | onBranch('main') && dirty('llibres.txt') # Estàs modificant `llibres.txt` en la branca `main`. Canvia a la branca `llibres-ciencia-ficcio` amb `git switch llibres-ciencia-ficcio`: els canvis sense confirmar es mantenen en el directori de treball.

    1. Fes un _commit_.

        ///> check | changedSince('llibres-ciencia-ficcio', 'main', 'llibres.txt')
        /// error | ahead('main', 'llibres-ciencia-ficcio') > 0
        Has fet el _commit_ en la branca `main`, i no en `llibres-ciencia-ficcio`. Per moure'l a la branca correcta:

        1. Apunta la branca `llibres-ciencia-ficcio` a aquest _commit_ amb `git branch -f llibres-ciencia-ficcio`.
        1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
        1. Canvia a la branca `llibres-ciencia-ficcio` amb `git switch llibres-ciencia-ficcio`.
        ///

1. Des de la branca `llibres-fantasia`:
    1. Afig un llibre de fantasia a `llibres.txt`, en una línia nova.

        ///> check | onBranch('llibres-fantasia') && dirty('llibres.txt') || changedSince('llibres-fantasia', 'main', 'llibres.txt')
        ///# error | onBranch('main') && dirty('llibres.txt') # Estàs modificant `llibres.txt` en la branca `main`. Canvia a la branca `llibres-fantasia` amb `git switch llibres-fantasia`: els canvis sense confirmar es mantenen en el directori de treball.

    1. Fes un _commit_.

        ///> check | changedSince('llibres-fantasia', 'main', 'llibres.txt')
        /// error | ahead('main', 'llibres-fantasia') > 0
        Has fet el _commit_ en la branca `main`, i no en `llibres-fantasia`. Per moure'l a la branca correcta:

        1. Apunta la branca `llibres-fantasia` a aquest _commit_ amb `git branch -f llibres-fantasia`.
        1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
        1. Canvia a la branca `llibres-fantasia` amb `git switch llibres-fantasia`.
        ///

1. Incorpora els canvis de `llibres-ciencia-ficcio` a la branca `main` amb una fusió.

    ///> check | includes('main', 'llibres-ciencia-ficcio')

1. Incorpora els canvis de `llibres-fantasia` a la branca `main` amb una fusió.

    ///> check | includes('main', 'llibres-fantasia') && isMerge('main')
    ///# error | includes('llibres-fantasia', 'llibres-ciencia-ficcio') && !includes('main', 'llibres-fantasia') # Has fusionat `main` en la branca `llibres-fantasia`, i no al revés. Canvia a la branca `main` amb `git switch main` i fusiona-la amb `git merge llibres-fantasia`.

!!! docs "Documenta els conflictes que s'han generat i com els has resolt."

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Eliminació d'una branca
1. Des de la branca `main`, crea una branca anomenada `series`.

    ///> check | branch('series')

1. Des de la branca `main`, crea una branca anomenada `pelicules`.

    ///> check | branch('pelicules')

1. Des de la branca `series`:
    1. Afig una sèrie a `series.txt`, en una línia nova.

        ///> check | onBranch('series') && file('series.txt') || changedSince('series', 'main', 'series.txt')
        ///# error | onBranch('main') && dirty('series.txt') # Estàs modificant `series.txt` en la branca `main`. Canvia a la branca `series` amb `git switch series`: els canvis sense confirmar es mantenen en el directori de treball.

    1. Fes un _commit_.

        ///> check | changedSince('series', 'main', 'series.txt')
        /// error | ahead('main', 'series') > 0
        Has fet el _commit_ en la branca `main`, i no en `series`. Per moure'l a la branca correcta:

        1. Apunta la branca `series` a aquest _commit_ amb `git branch -f series`.
        1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
        1. Canvia a la branca `series` amb `git switch series`.
        ///

1. Elimina la branca `pelicules`.

    ///> check | !branch('pelicules')

1. Elimina la branca `series`.

    ///> check | !branch('series')

!!! question "Què ha passat amb el _commit_ de la branca `series`?"

!!! docs "Documenta l'estat del repositori amb `git lga` abans i després de l'eliminació de les branques."

### Canvi de base d'una branca
1. Des de la branca `main`, crea una branca anomenada `series`.

    ///> check | branch('series')

1. Des de la branca `main`, crea una branca anomenada `pelicules`.

    ///> check | branch('pelicules')

1. Des de la branca `series`:
    1. Afig una sèrie a `series.txt`, en una línia nova.

        ///> check | onBranch('series') && file('series.txt') || changedSince('series', 'main', 'series.txt')
        ///# error | onBranch('main') && dirty('series.txt') # Estàs modificant `series.txt` en la branca `main`. Canvia a la branca `series` amb `git switch series`: els canvis sense confirmar es mantenen en el directori de treball.

    1. Fes un _commit_.

        ///> check | changedSince('series', 'main', 'series.txt')
        /// error | ahead('main', 'series') > 0
        Has fet el _commit_ en la branca `main`, i no en `series`. Per moure'l a la branca correcta:

        1. Apunta la branca `series` a aquest _commit_ amb `git branch -f series`.
        1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
        1. Canvia a la branca `series` amb `git switch series`.
        ///

1. Des de la branca `pelicules`:
    1. Afig una pel·lícula a `pelicules.txt`, en una línia nova.

        ///> check | onBranch('pelicules') && file('pelicules.txt') || changedSince('pelicules', 'main', 'pelicules.txt')
        ///# error | onBranch('main') && dirty('pelicules.txt') # Estàs modificant `pelicules.txt` en la branca `main`. Canvia a la branca `pelicules` amb `git switch pelicules`: els canvis sense confirmar es mantenen en el directori de treball.

    1. Fes un _commit_.

        ///> check | changedSince('pelicules', 'main', 'pelicules.txt')
        /// error | ahead('main', 'pelicules') > 0
        Has fet el _commit_ en la branca `main`, i no en `pelicules`. Per moure'l a la branca correcta:

        1. Apunta la branca `pelicules` a aquest _commit_ amb `git branch -f pelicules`.
        1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
        1. Canvia a la branca `pelicules` amb `git switch pelicules`.
        ///

1. Incorpora els canvis de la branca `pelicules` a la branca `main` amb una fusió.

    ///> check | includes('main', 'pelicules')

1. Canvia la base de la branca `series` a la branca `main`.

    ///> check | includes('series', 'pelicules') && linear('series', 'main') && !rebasing()
    ///# error | isMerge('series') # Has fusionat `main` en `series` en lloc de canviar-ne la base. Desfés la fusió amb `git reset --hard HEAD~1` i canvia la base amb `git rebase main`.

1. Incorpora els canvis de la branca `series` a la branca `main` amb una fusió.

    ///> check | same('main', 'series')
    ///# error | includes('main', 'series') && !same('main', 'series') # La fusió ha creat un _commit_ de fusió, però després del canvi de base ha de ser directa. Desfés-la amb `git reset --hard HEAD~1` i torna a fusionar amb `git merge --ff-only series`.

!!! info "Aquest procés és el que cal seguir per fusionar branques divergents d'una manera que la història siga lineal."

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."

### Resolució de conflictes en el canvi de base
1. Des de la branca `main`, crea les branques `series-accio` i `series-drama`.

    ///> check | branch('series-accio') && branch('series-drama')

1. Des de la branca `series-accio`:
    1. Afig una sèrie d'acció a `series.txt`, en una línia nova.

        ///> check | onBranch('series-accio') && dirty('series.txt') || changedSince('series-accio', 'main', 'series.txt')
        ///# error | onBranch('main') && dirty('series.txt') # Estàs modificant `series.txt` en la branca `main`. Canvia a la branca `series-accio` amb `git switch series-accio`: els canvis sense confirmar es mantenen en el directori de treball.

    1. Fes un _commit_.

        ///> check | changedSince('series-accio', 'main', 'series.txt')
        /// error | ahead('main', 'series-accio') > 0
        Has fet el _commit_ en la branca `main`, i no en `series-accio`. Per moure'l a la branca correcta:

        1. Apunta la branca `series-accio` a aquest _commit_ amb `git branch -f series-accio`.
        1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
        1. Canvia a la branca `series-accio` amb `git switch series-accio`.
        ///

1. Des de la branca `series-drama`:
    1. Afig una sèrie de drama a `series.txt`, en una línia nova.

        ///> check | onBranch('series-drama') && dirty('series.txt') || changedSince('series-drama', 'main', 'series.txt')
        ///# error | onBranch('main') && dirty('series.txt') # Estàs modificant `series.txt` en la branca `main`. Canvia a la branca `series-drama` amb `git switch series-drama`: els canvis sense confirmar es mantenen en el directori de treball.

    1. Fes un _commit_.

        ///> check | changedSince('series-drama', 'main', 'series.txt')
        /// error | ahead('main', 'series-drama') > 0
        Has fet el _commit_ en la branca `main`, i no en `series-drama`. Per moure'l a la branca correcta:

        1. Apunta la branca `series-drama` a aquest _commit_ amb `git branch -f series-drama`.
        1. Torna `main` al _commit_ anterior amb `git reset --hard HEAD~1`.
        1. Canvia a la branca `series-drama` amb `git switch series-drama`.
        ///

1. Incorpora els canvis de la branca `series-accio` a la branca `main` amb una fusió.

    ///> check | includes('main', 'series-accio')

1. Canvia la base de la branca `series-drama` a la branca `main`.

    ///> check | includes('series-drama', 'series-accio') && linear('series-drama', 'main') && !rebasing()
    ///# error | merging() # Estàs fent una fusió, no un canvi de base. Cancel·la-la amb `git merge --abort` i canvia la base amb `git rebase main`.
    ///# error | isMerge('series-drama') # Has fusionat `main` en `series-drama` en lloc de canviar-ne la base. Desfés la fusió amb `git reset --hard HEAD~1` i canvia la base amb `git rebase main`.

    !!! docs "Documenta els conflictes que s'han generat i com els has resolt."

1. Incorpora els canvis de la branca `series-drama` a la branca `main` amb una fusió.

    ///> check | same('main', 'series-drama')
    ///# error | includes('main', 'series-drama') && !same('main', 'series-drama') # La fusió ha creat un _commit_ de fusió, però després del canvi de base ha de ser directa. Desfés-la amb `git reset --hard HEAD~1` i torna a fusionar amb `git merge --ff-only series-drama`.

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."

## Estat final
En acabar l'exercici, l'històric del repositori ha de tindre una estructura semblant a aquesta:

```shellconsole
jpuigcerver@fp:~/bloc2_exercici (main) $ git lga
* bdbd567 - (7 hours ago) Sèries drama - Joan Puigcerver (HEAD -> main, series-drama) # Canvi de base amb conflictes
* f8eda6f - (7 hours ago) Sèries acció - Joan Puigcerver (series-accio)
* 1f3b706 - (7 hours ago) Sèries - Joan Puigcerver (series) # Canvi de base
* 560f17e - (7 hours ago) Pel·lícules - Joan Puigcerver (pelicules)
*   64746f4 - (8 hours ago) Fusió de branques divergents amb conflictes - Joan Puigcerver # Resolució de conflictes
|\  
| * 94da3f8 - (8 hours ago) Llibres fantasia - Joan Puigcerver (llibres-fantasia)
* | 766f3af - (8 hours ago) Llibres ciència ficció - Joan Puigcerver (llibres-ciencia-ficcio)
|/  
*   c9ffd43 - (9 hours ago) Fusió de branques divergents - Joan Puigcerver # Fusió de branques divergents
|\  
| * 7193d82 - (9 hours ago) Més música - Joan Puigcerver (mes-musica)
* | 01e1b0b - (9 hours ago) Més llibres - Joan Puigcerver (mes-llibres)
|/  
* 7d7907b - (9 hours ago) Música - Joan Puigcerver (musica) # Fusió directa
* 54d8e87 - (9 hours ago) Llibres - Joan Puigcerver
```

!!! important "Tria un missatge significatiu i descriptiu per a cada _commit_."


## Errors més comuns
A continuació es recullen els errors que apareixen amb més freqüència en aquest exercici.
Tots dos tenen el mateix origen: confondre quina és la branca actual i quina la branca indicada en l'ordre.

### Fer la fusió (`merge`) en sentit contrari
La fusió sempre incorpora els canvis sobre la branca actual. Per tant, per a incorporar els canvis
de la branca `A` en la branca `main`, cal situar-se en la branca `main` i executar `git merge A`.

```shellconsole
jpuigcerver@fp:~/bloc2_exercici (A) $ git commit -m "Canvis a la branca A"
jpuigcerver@fp:~/bloc2_exercici (A) $ git checkout main
jpuigcerver@fp:~/bloc2_exercici (main) $ git lga
* 7d7907b - (9 hours ago) Canvis a la branca A - Joan Puigcerver (A)
* 54d8e87 - (9 hours ago) Commit anterior - Joan Puigcerver (HEAD -> main)
jpuigcerver@fp:~/bloc2_exercici (main) $ git merge A
jpuigcerver@fp:~/bloc2_exercici (main) $ git lga
* 7d7907b - (9 hours ago) Canvis a la branca A - Joan Puigcerver (HEAD -> main, A)
* 54d8e87 - (9 hours ago) Commit anterior - Joan Puigcerver
```

### Fer el canvi de base (`rebase`) en sentit contrari
El canvi de base mou la branca actual sobre la branca indicada. Per tant, per a canviar la base
de la branca `B` a la branca `main`, cal situar-se en la branca `B` i executar `git rebase main`.

```shellconsole
jpuigcerver@fp:~/bloc2_exercici (B) $ git commit -m "Canvis a la branca B"
jpuigcerver@fp:~/bloc2_exercici (B) $ git lga
* 7d7907b - (9 hours ago) Canvis a la branca A - Joan Puigcerver (main, A)
| * 3c5e1d9 - (9 hours ago) Canvis a la branca B - Joan Puigcerver (HEAD -> B)
|/
* 54d8e87 - (9 hours ago) Commit anterior - Joan Puigcerver
jpuigcerver@fp:~/bloc2_exercici (B) $ git rebase main
Successfully rebased and updated refs/heads/B.
jpuigcerver@fp:~/bloc2_exercici (B) $ git lga
* 734fc2a - (9 hours ago) Canvis a la branca B - Joan Puigcerver (HEAD -> B)
* 7d7907b - (9 hours ago) Canvis a la branca A - Joan Puigcerver (main, A)
* 54d8e87 - (9 hours ago) Commit anterior - Joan Puigcerver
```

Després del canvi de base, la branca `B` ja es pot fusionar en `main` amb una fusió directa.
