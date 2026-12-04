---
template: document.html
title: "Exercici: Git avançat"
icon: material/pencil-outline
alias: avancat-exercici
---

## Objectius
Aquest exercici permet practicar les ordres avançades de Git. En acabar, has de saber:

- Eliminar _commits_ de la història d'una branca.
- Modificar l'últim _commit_, tant els canvis com el missatge.
- Copiar _commits_ d'una branca a una altra.
- Fusionar una branca en un sol _commit_.
- Desfer els canvis d'un _commit_ sense modificar la història.
- Crear etiquetes anotades.


## Lliurament
No es requereix el lliurament d'aquest exercici per a la certificació del curs.


## Exercici
L'exercici parteix d'un repositori amb una història desordenada, plena de fusions entre branques.
Fes les tasques següents en ordre per a deixar-la neta: cada tasca mostra l'estat al qual ha
d'arribar el repositori.

```shellconsole
--8<-- "docs/files/avancat/stdout/exercici/estructura_inicial.txt"
```

??? prep "Preparació del repositori inicial"
    Pots executar l'_script_ següent per a obtindre el repositori inicial:

    !load_file "avancat/stdout/exercici/setup_exercici_avancat.sh"

/// git-terminal | Exercici: Git avançat
    id: avancat
    repo: ~/git_avancat_exercici
    files: ~/setup_exercici_avancat.sh=../../../files/avancat/stdout/exercici/setup_exercici_avancat.sh
__Practica aquest exercici en el simulador de Git__

Escriu les ordres en la terminal del navegador. Cada pas es marca automàticament quan el repositori arriba a l'estat que demana l'enunciat.

!!! warning "El simulador no substitueix un entorn de treball real. Et pot servir per fer l'exercici, però aprendràs més si el fas en el teu ordinador, amb Git i les teues ferramentes habituals."
///

!!! danger "Crea el repositori __en una carpeta independent__ per evitar problemes amb els altres exemples i exercicis."

!!! tip "En el simulador, l'_script_ de preparació ja és en la carpeta personal: executa'l amb `bash setup_exercici_avancat.sh`."

1. Prepara el repositori inicial `git_avancat_exercici` amb l'_script_ de preparació.

    ///> check | branch('canvi/A') && merges('canvis') === 3


### Desfer les fusions
1. Utilitza les ordres avançades de Git per a modificar la història del repositori
    perquè quede com es mostra a continuació.

    ///> check | !isMerge('canvi/B') && !isMerge('canvi/C') && !isMerge('canvis') && message('canvi/B') === 'Canvi B' && message('canvi/C') === 'Canvi C' && message('canvis') === 'Canvis' && commits('main') === 1
    ///# error | ['canvi/B', 'canvi/C', 'canvis'].some((b) => message(b).startsWith('Revert')) # `git revert` afig un _commit_ nou que desfà els canvis, però aquesta tasca demana eliminar el _commit_ de fusió de la història. Elimina tots dos _commits_ amb `git reset --hard HEAD~2`.
    ///# error | ['canvi/B', 'canvi/C', 'canvis'].some((b) => message(b) === 'Commit inicial') # Alguna branca ha perdut el seu _commit_ propi: has eliminat massa _commits_. Des d'eixa branca, recupera l'estat anterior amb `git reset --hard ORIG_HEAD` i elimina només el _commit_ de fusió amb `git reset --hard HEAD~1`.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_reset.txt"
    ```

### Corregir un missatge
1. Canvia el missatge del _commit_ __`canviA`__ per __`Canvi A`__.

    ///> check | message('canvi/A') === 'Canvi A' && commits('canvi/A') === 2
    ///# error | ['main', 'canvi/B', 'canvi/C', 'canvis'].some((b) => message(b) === 'Canvi A') # Has canviat el missatge del _commit_ d'una altra branca. Canvia a eixa branca i restaura el missatge original amb `git commit --amend -m`. Després, canvia a la branca `canvi/A` i torna a canviar el missatge.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_amend.txt"
    ```

### Copiar els canvis
1. Copia els continguts dels _commits_ __`Canvi A`__, __`Canvi B`__ i __`Canvi C`__ a la branca `canvis`.

    ///> check | message('canvis') === 'Canvi C' && message('canvis~1') === 'Canvi B' && message('canvis~2') === 'Canvi A' && message('canvis~3') === 'Canvis' && merges('canvis') === 0
    ///# error | merging() # Estàs fent una fusió, però cal copiar els _commits_ amb `git cherry-pick`. Cancel·la-la amb `git merge --abort`.
    ///# error | merges('canvis') > 0 # Has fusionat les branques en `canvis`, però cal copiar els _commits_ amb `git cherry-pick`. Desfés la fusió amb `git reset --hard ORIG_HEAD` i torna-ho a fer.
    ///# error | ['Canvi A', 'Canvi B', 'Canvi C'].includes(message('main')) # Has copiat els _commits_ en la branca `main`, però cal fer-ho en `canvis`. Fes clic en la icona del pas 3 per tornar-hi i repeteix la còpia des de la branca `canvis`.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_cherrypick.txt"
    ```

1. Elimina les branques `canvi/A`, `canvi/B` i `canvi/C`.

    ///> check | !branch('canvi/A') && !branch('canvi/B') && !branch('canvi/C')

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_cherrypick_eliminar_branques.txt"
    ```

### Integrar els canvis en `main`
1. Fusiona la branca `canvis` en la branca `main` amb un sol _commit_.

    ///> check | commits('main') === 2 && !isMerge('main') && blob('main', 'README.md') === blob('canvis', 'README.md')
    ///# error | isMerge('main') # Has fusionat amb un _commit_ de fusió, però cal un sol _commit_ amb els canvis. Desfés la fusió amb `git reset --hard HEAD~1` i fusiona amb `git merge --squash canvis`.
    ///# error | same('main', 'canvis') # La fusió ha sigut directa i `main` conté tots els _commits_ de `canvis`. Desfés-la amb `git reset --hard ORIG_HEAD` i fusiona amb `git merge --squash canvis`.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_squash.txt"
    ```

1. Elimina la branca `canvis`.

    ///> check | !branch('canvis') && commits('main') === 2

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_squash_eliminar_branques.txt"
    ```

### Desfer un canvi publicat
1. En la branca `main`, afig la línia `- Canvi D` al fitxer `README.md` i fes un _commit_.

    ///> check | commits('main') === 3 && contains('README.md', 'Canvi D') && !dirty('README.md')

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_canvi_d.txt"
    ```

1. Suposa que ja has publicat la branca `main` i que altres persones l'han descarregada.
    Desfés el _commit_ anterior sense modificar la història.

    ///> check | commits('main') === 4 && message('main').startsWith('Revert') && blob('main', 'README.md') === blob('main~2', 'README.md')
    ///# error | commits('main') < 3 # Has eliminat el _commit_ de la història, però altres persones ja el tenen. Recupera'l amb `git reset --hard ORIG_HEAD` i desfés-lo amb un _commit_ nou.

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_revert.txt"
    ```

    !!! question "Per què en aquest cas no és adequat eliminar el _commit_ de la història?"

### Marcar l'estat final
1. Crea en l'últim _commit_ de `main` una etiqueta anotada amb el nom `GitAvançat` i el missatge següent:

    ///> check | same('GitAvançat', 'main') && tagMessage('GitAvançat').startsWith('Estat final')
    ///# error | tag('GitAvançat') && !tagMessage('GitAvançat') # L'etiqueta `GitAvançat` no és anotada. Esborra-la amb `git tag -d GitAvançat` i torna-la a crear amb `git tag -a`.
    ///# error | !!tagMessage('GitAvançat') && !tagMessage('GitAvançat').startsWith('Estat final') # El missatge de l'etiqueta no és el que indica l'enunciat. Esborra-la amb `git tag -d GitAvançat` i torna-la a crear amb `git tag -a GitAvançat -m`.
    ///# error | tag('GitAvançat') && !same('GitAvançat', 'main') # L'etiqueta `GitAvançat` no apunta a l'últim _commit_ de `main`. Esborra-la amb `git tag -d GitAvançat` i torna-la a crear des de la branca `main`.

    ```text
    Estat final després de l'exercici de Git avançat
    ```

## Estat final
En acabar l'exercici, l'històric del repositori ha de tindre una estructura semblant a aquesta:

```shellconsole
--8<-- "docs/files/avancat/stdout/exercici/estructura_final.txt"
```


## Errors més comuns
A continuació es recullen els errors que apareixen amb més freqüència en aquest exercici.

### Eliminar les branques amb `git branch -d`
Després de copiar els _commits_ amb `git cherry-pick` o de fusionar-los amb `git merge --squash`,
Git no permet eliminar les branques amb `git branch -d`. Les còpies són _commits_ nous, amb un
identificador diferent, i per a Git els _commits_ originals encara no s'han fusionat enlloc.

Com que els canvis ja estan en la branca de destinació, pots eliminar-les amb `git branch -D`.

### Desfer un canvi publicat amb `git reset`
`git reset` elimina els _commits_ de la història de la branca. Si la branca ja s'ha publicat,
la història local i la remota deixen de coincidir, i la resta de persones que l'han descarregada
han de corregir el seu repositori a mà.

`git revert`, en canvi, afig un _commit_ nou que desfà els canvis, de manera que la història
publicada no canvia (vegeu [[revert]]).
