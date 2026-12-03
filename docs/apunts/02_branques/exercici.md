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

En qualsevol cas, lliura també la carpeta amb el repositori de Git que has creat durant l'exercici,
comprimida en format `.zip` o `.tgz`.


## Exercici
Pots fer aquest exercici en el teu ordinador o en el __simulador de Git__ d'aquesta pàgina,
una terminal que s'executa en el navegador. Després de cada ordre, el simulador comprova
l'estat del repositori `~/bloc2_exercici` i marca els passos que ja has completat.

<div class="gitsim" data-id="branques" data-repo="~/bloc2_exercici" data-title="Exercici: Branques"></div>

!!! warning "El simulador només admet les ordres de Git més habituals i guarda els fitxers en el navegador. Per lliurar el repositori, descarrega'l amb el botó :material-download: de la terminal."

### Inicialització
!!! important annotate "Comprova l'estat del repositori amb `git status` i `git lga` (1) després de cada ordre per entendre els diferents estats dels fitxers."

1. Revisa [[introduccio#historic-de-canvis-git-log]] per vore la configuració de l'àlies `git lga`.

!!! danger "Crea el nou repositori __en una carpeta independent__ per evitar problemes amb els exemples i exercicis anteriors."


1. Crea un directori anomenat `bloc2_exercici` en la teua carpeta de treball. <i data-check="exists()"></i>
1. Inicialitza un repositori de Git en aquest directori. <i data-check="repo()"></i>
1. Crea un fitxer anomenat `llibres.txt` i afig tres llibres que t'agraden. <i data-check="lines('llibres.txt') >= 3"></i>
1. Fes un primer _commit_. Tria un missatge significatiu. <i data-check="inTree('HEAD', 'llibres.txt')"></i>
1. Reanomena la branca principal a `main`. <i data-check="onBranch('main') && !branch('master')"></i>


### Fusió directa
1. Crea una branca anomenada `musica` i situa't en aquesta branca. <i data-check="onBranch('musica')"></i>
1. Crea un fitxer anomenat `musica.txt` i afig tres cançons que t'agraden. <i data-check="lines('musica.txt') >= 3"></i>
1. Fes un _commit_ en aquesta branca. <i data-check="changedSince('musica', 'main', 'musica.txt')"></i>
1. Incorpora els canvis de `musica` a la branca `main` amb una fusió. <i data-check="onBranch('main') && includes('main', 'musica')"></i>

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Fusió de branques divergents
1. Des de la branca `main`, crea les branques `mes-llibres` i `mes-musica`. <i data-check="branch('mes-llibres') && branch('mes-musica')"></i>
1. Des de la branca `mes-llibres`:
    1. Afig un llibre a `llibres.txt`. <i data-check="onBranch('mes-llibres') && dirty('llibres.txt') || changedSince('mes-llibres', 'main', 'llibres.txt')"></i>
    1. Fes un _commit_. <i data-check="changedSince('mes-llibres', 'main', 'llibres.txt')"></i>
1. Des de la branca `mes-musica`:
    1. Afig una cançó a `musica.txt`. <i data-check="onBranch('mes-musica') && dirty('musica.txt') || changedSince('mes-musica', 'main', 'musica.txt')"></i>
    1. Fes un _commit_. <i data-check="changedSince('mes-musica', 'main', 'musica.txt')"></i>

1. Incorpora els canvis de `mes-llibres` a la branca `main` amb una fusió. <i data-check="includes('main', 'mes-llibres')"></i>
1. Incorpora els canvis de `mes-musica` a la branca `main` amb una fusió. <i data-check="includes('main', 'mes-musica') && isMerge('main')"></i>

!!! info "La primera fusió hauria de ser [directa][directa] i la segona [amb un _commit_ de fusió][merge-commit]."

[directa]: ./branques.md#fusio-directa
[merge-commit]: ./branques.md#fusio-de-branques-divergents

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Resolució de conflictes en la fusió
1. Des de la branca `main`, crea les branques `llibres-ciencia-ficcio` i `llibres-fantasia`. <i data-check="branch('llibres-ciencia-ficcio') && branch('llibres-fantasia')"></i>
1. Des de la branca `llibres-ciencia-ficcio`:
    1. Afig un llibre de ciència-ficció a `llibres.txt`. <i data-check="onBranch('llibres-ciencia-ficcio') && dirty('llibres.txt') || changedSince('llibres-ciencia-ficcio', 'main', 'llibres.txt')"></i>
    1. Fes un _commit_. <i data-check="changedSince('llibres-ciencia-ficcio', 'main', 'llibres.txt')"></i>
1. Des de la branca `llibres-fantasia`:
    1. Afig un llibre de fantasia a `llibres.txt`. <i data-check="onBranch('llibres-fantasia') && dirty('llibres.txt') || changedSince('llibres-fantasia', 'main', 'llibres.txt')"></i>
    1. Fes un _commit_. <i data-check="changedSince('llibres-fantasia', 'main', 'llibres.txt')"></i>
1. Incorpora els canvis de `llibres-ciencia-ficcio` a la branca `main` amb una fusió. <i data-check="includes('main', 'llibres-ciencia-ficcio')"></i>
1. Incorpora els canvis de `llibres-fantasia` a la branca `main` amb una fusió. <i data-check="includes('main', 'llibres-fantasia') && isMerge('main')"></i>

!!! docs "Documenta els conflictes que s'han generat i com els has resolt."

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Eliminació d'una branca
1. Des de la branca `main`, crea una branca anomenada `series`. <i data-check="branch('series')"></i>
1. Des de la branca `main`, crea una branca anomenada `pelicules`. <i data-check="branch('pelicules')"></i>
1. Des de la branca `series`:
    1. Afig una sèrie a `series.txt`. <i data-check="onBranch('series') && file('series.txt') || changedSince('series', 'main', 'series.txt')"></i>
    1. Fes un _commit_. <i data-check="changedSince('series', 'main', 'series.txt')"></i>
1. Elimina la branca `pelicules`. <i data-check="!branch('pelicules')"></i>
1. Elimina la branca `series`. <i data-check="!branch('series')"></i>

!!! question "Què ha passat amb el _commit_ de la branca `series`?"

!!! docs "Documenta l'estat del repositori amb `git lga` abans i després de l'eliminació de les branques."

### Canvi de base d'una branca
1. Des de la branca `main`, crea una branca anomenada `series`. <i data-check="branch('series')"></i>
1. Des de la branca `main`, crea una branca anomenada `pelicules`. <i data-check="branch('pelicules')"></i>
1. Des de la branca `series`:
    1. Afig una sèrie a `series.txt`. <i data-check="onBranch('series') && file('series.txt') || changedSince('series', 'main', 'series.txt')"></i>
    1. Fes un _commit_. <i data-check="changedSince('series', 'main', 'series.txt')"></i>
1. Des de la branca `pelicules`:
    1. Afig una pel·lícula a `pelicules.txt`. <i data-check="onBranch('pelicules') && file('pelicules.txt') || changedSince('pelicules', 'main', 'pelicules.txt')"></i>
    1. Fes un _commit_. <i data-check="changedSince('pelicules', 'main', 'pelicules.txt')"></i>
1. Incorpora els canvis de la branca `pelicules` a la branca `main` amb una fusió. <i data-check="includes('main', 'pelicules')"></i>
1. Canvia la base de la branca `series` a la branca `main`. <i data-check="includes('series', 'pelicules') && linear('series', 'main') && !rebasing()"></i>
1. Incorpora els canvis de la branca `series` a la branca `main` amb una fusió. <i data-check="same('main', 'series')"></i>

!!! info "Aquest procés és el que cal seguir per fusionar branques divergents d'una manera que la història siga lineal."

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."

### Resolució de conflictes en el canvi de base
1. Des de la branca `main`, crea les branques `series-accio` i `series-drama`. <i data-check="branch('series-accio') && branch('series-drama')"></i>
1. Des de la branca `series-accio`:
    1. Afig una sèrie d'acció a `series.txt`. <i data-check="onBranch('series-accio') && dirty('series.txt') || changedSince('series-accio', 'main', 'series.txt')"></i>
    1. Fes un _commit_. <i data-check="changedSince('series-accio', 'main', 'series.txt')"></i>
1. Des de la branca `series-drama`:
    1. Afig una sèrie de drama a `series.txt`. <i data-check="onBranch('series-drama') && dirty('series.txt') || changedSince('series-drama', 'main', 'series.txt')"></i>
    1. Fes un _commit_. <i data-check="changedSince('series-drama', 'main', 'series.txt')"></i>
1. Incorpora els canvis de la branca `series-accio` a la branca `main` amb una fusió. <i data-check="includes('main', 'series-accio')"></i>
1. Canvia la base de la branca `series-drama` a la branca `main`. <i data-check="includes('series-drama', 'series-accio') && linear('series-drama', 'main') && !rebasing()"></i>

    !!! docs "Documenta els conflictes que s'han generat i com els has resolt."

1. Incorpora els canvis de la branca `series-drama` a la branca `main` amb una fusió. <i data-check="same('main', 'series-drama')"></i>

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
