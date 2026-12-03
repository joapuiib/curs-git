---
template: document.html
title: "Exercici: Introducció a Git"
icon: material/pencil-outline
alias: introduccio-exercici
---

## Objectius
Aquest exercici permet practicar el flux de treball bàsic d'un repositori local de Git.
En acabar, has de saber:

- Crear i inicialitzar un repositori de Git localment.
- Afegir fitxers al repositori local.
- Confirmar canvis en el repositori local.
- Consultar l'estat del repositori local.
- Consultar la història de canvis del repositori local.
- Aplicar les configuracions bàsiques de Git.


## Lliurament
No es requereix el lliurament d'aquest exercici per a la certificació del curs.


## Exercici
Fes els passos següents en ordre. L'objectiu és observar com canvia l'estat dels fitxers
en cada fase del flux de treball.

/// git-terminal | Exercici: Introducció a Git
    id: introduccio
    repo: ~/bloc1_exercici
__Practica aquest exercici en el simulador de Git__

Escriu les ordres en la terminal del navegador. Cada pas es marca automàticament quan el repositori arriba a l'estat que demana l'enunciat.

!!! warning "El simulador no substitueix un entorn de treball real. Et pot servir per fer l'exercici, però aprendràs més si el fas en el teu ordinador, amb Git i les teues ferramentes habituals."
///

!!! important "Comprova l'estat del repositori amb `git status` i `git diff` després de cada pas per entendre en quins estats es poden trobar el repositori i els fitxers."

!!! danger "Crea el repositori __en una carpeta independent__ per evitar problemes amb els altres exemples i exercicis."

1. Crea un directori anomenat `bloc1_exercici` en la teua carpeta de treball.

    ///> check | exists()

1. Inicialitza un repositori de Git en aquest directori.

    ///> check | repo()

1. Crea un fitxer anomenat `llibres.txt` i afig tres llibres que t'agraden, un en cada línia.

    ///> check | lines('llibres.txt') >= 3
    ///# error | !file('llibres.txt') && files('*.txt').length > 0 # Hi ha fitxers `.txt` en el directori, però cap s'anomena `llibres.txt`. Comprova el nom: Git distingeix les majúscules de les minúscules.

1. Fes un primer _commit_. Tria un missatge significatiu.

    ///> check | inTree('HEAD', 'llibres.txt')
    ///# error | commits() >= 1 && !inTree('HEAD', 'llibres.txt') # El _commit_ no inclou `llibres.txt`. Afig el fitxer a l'àrea de preparació amb `git add llibres.txt` i torna a fer el _commit_.

1. Afig un altre llibre a `llibres.txt`, en una línia nova.

    ///> check | lines('llibres.txt') >= 4 || commits() >= 2
    ///# error | commits() < 2 && lines('llibres.txt') < 3 # `llibres.txt` té menys llibres que abans. En aquest pas no cal esborrar-ne cap: torna a escriure els que has eliminat i afig-ne un de nou.

1. Fes un segon _commit_.

    ///> check | commits() >= 2

1. Crea un fitxer anomenat `musica.txt` i afig tres cançons que t'agraden, una en cada línia.

    ///> check | lines('musica.txt') >= 3

1. Crea un fitxer anomenat `pelicules.txt` i afig tres pel·lícules que t'agraden, una en cada línia.

    ///> check | lines('pelicules.txt') >= 3

1. Fes un tercer _commit_ que només incloga el fitxer `musica.txt`.

    ///> check | commitWith('musica.txt')
    /// error | inTree('HEAD', 'pelicules.txt')
    El _commit_ també inclou `pelicules.txt`. Per corregir-ho:

    1. Desfés el _commit_ amb `git reset --soft HEAD~1`.
    1. Trau `pelicules.txt` de l'àrea de preparació amb `git restore --staged pelicules.txt`.
    1. Torna a fer el _commit_.
    ///

1. Crea un fitxer anomenat `series.txt` i afig tres sèries que t'agraden, una en cada línia.

    ///> check | lines('series.txt') >= 3

1. Fes un quart _commit_ que incloga els fitxers `pelicules.txt` i `series.txt`.

    ///> check | commitWith('pelicules.txt', 'series.txt')
    /// error | inTree('HEAD', 'pelicules.txt') !== inTree('HEAD', 'series.txt')
    L'últim _commit_ només inclou un dels dos fitxers. Per corregir-ho:

    1. Desfés el _commit_ amb `git reset --soft HEAD~1`.
    1. Afig l'altre fitxer a l'àrea de preparació amb `git add`.
    1. Torna a fer el _commit_.
    ///

1. Modifica el fitxer `llibres.txt` per a eliminar un dels llibres.

    ///> check | dirty('llibres.txt') || commits() >= 5
    ///# error | !file('llibres.txt') && commits() < 5 # Has eliminat el fitxer `llibres.txt` sencer, no un dels llibres. Recupera'l amb `git restore --staged --worktree llibres.txt` i esborra només una línia.

1. Fes un cinqué _commit_.

    ///> check | commits() >= 5 && !dirty('llibres.txt')

1. Modifica el fitxer `pelicules.txt` per a afegir una pel·lícula en una línia nova.

    ///> check | modified('pelicules.txt')
    ///# error | staged('pelicules.txt') # Has afegit el canvi a l'àrea de preparació, però en aquest pas ha de quedar sense preparar. Trau-lo amb `git restore --staged pelicules.txt`.
    ///# error | changes('HEAD', 'pelicules.txt') # Has confirmat el canvi en un _commit_. Desfés-lo amb `git reset HEAD~1`: el canvi tornarà al directori de treball.

1. Sense modificar el fitxer manualment, descarta el canvi de `pelicules.txt` amb una ordre de Git.

    ///> check | !dirty('pelicules.txt') && !changes('HEAD', 'pelicules.txt')
    ///# error | staged('pelicules.txt') # El canvi és en l'àrea de preparació, i `git restore pelicules.txt` només descarta els canvis sense preparar. Trau-lo primer amb `git restore --staged pelicules.txt`.
    ///# error | changes('HEAD', 'pelicules.txt') # Has confirmat el canvi en un _commit_. Desfés-lo amb `git reset HEAD~1` i, després, descarta'l amb `git restore pelicules.txt`.

1. Afig el fitxer `{data}.log` amb qualsevol contingut, on `{data}` és la data actual en format `YYYYMMDD`.

    ///> check | files('*.log').some((f) => /^\d{8}\.log$/.test(f))
    ///# error | files('*.log').length > 0 && !files('*.log').some((f) => /^\d{8}\.log$/.test(f)) # El nom del fitxer ha de seguir el format `YYYYMMDD.log`, sense guions ni espais: per exemple, `20250115.log`.

1. Configura el repositori perquè ignore els fitxers amb extensió `.log`.

    ///> check | files('*.log').some((f) => ignored(f))
    ///# error | file('gitignore') || file('gitignore.txt') || file('.gitignore.txt') # El fitxer s'ha d'anomenar exactament `.gitignore`, amb el punt inicial i sense extensió.
    ///# error | files('*.log').some((f) => tracked(f)) # Ja has afegit el fitxer `.log` amb `git add`, i Git no ignora els fitxers que ja segueix. Trau-lo de l'índex amb `git rm --cached` seguit del nom del fitxer.

1. Fes un _commit_ amb aquesta configuració.

    ///> check | tracked('.gitignore') && !dirty('.gitignore') && files('*.log').some((f) => ignored(f))

1. Crea la carpeta `tmp` i copia tots els fitxers de text a aquesta carpeta.

    ///> check | ['llibres', 'musica', 'pelicules', 'series'].every((f) => file(`tmp/${f}.txt`))

1. Configura el repositori perquè ignore la carpeta `tmp`.

    ///> check | ignored('tmp')
    ///# error | ['llibres', 'musica', 'pelicules', 'series'].some((f) => tracked(`tmp/${f}.txt`)) # Ja has afegit la carpeta `tmp` amb `git add`, i Git no ignora els fitxers que ja segueix. Trau-la de l'índex amb `git rm -r --cached tmp`.

1. Fes un _commit_ amb aquesta configuració.

    ///> check | ignored('tmp') && !dirty('.gitignore')

1. Comprova la història de canvis del repositori.


## Estat final
En acabar l'exercici, l'històric del repositori ha de tindre una estructura semblant a aquesta:

```shellconsole
jpuigcerver@fp:~/bloc1_exercici (main) $ git lg
* 21c0f2b - (10 minutes ago) Commit del pas 21 - Joan Puigcerver (HEAD -> main)
* 4b0f1a2 - (10 minutes ago) Commit del pas 18 - Joan Puigcerver
* bd1f2a4 - (10 minutes ago) Commit del pas 13 - Joan Puigcerver
* 1fb0c3d - (10 minutes ago) Commit del pas 11 - Joan Puigcerver
* 2c4f3a1 - (10 minutes ago) Commit del pas 9 - Joan Puigcerver
* c9fc6c8 - (10 minutes ago) Commit del pas 6 - Joan Puigcerver
* 8e70293 - (10 minutes ago) Commit del pas 4 - Joan Puigcerver
```

!!! important "Tria un missatge significatiu i descriptiu per a cada _commit_, no com els de l'exemple."


## Errors més comuns
A continuació es recullen els errors que apareixen amb més freqüència en aquest exercici.

### Ignorar el directori `tmp` com `/tmp`
No és ben bé un error, però convé conéixer els diferents patrons que es poden utilitzar
per a ignorar el directori `tmp`, ja que no tots tenen el mateix efecte:

- __`tmp`__: ignora qualsevol fitxer o directori anomenat `tmp` en qualsevol lloc del repositori.
- __`/tmp`__: ignora el fitxer o directori `tmp` que es troba en la carpeta arrel del repositori.
- __`tmp/`__: ignora qualsevol directori `tmp`, en qualsevol lloc del repositori.
- __`/tmp/`__: ignora el directori `tmp` que es troba en la carpeta arrel del repositori.

### Triar missatges poc significatius
Els missatges de _commit_ han de descriure de manera significativa cada canvi,
perquè l'historial siga útil quan calga revisar-lo. Alguns exemples de missatges poc significatius són:

- _Primer commit_, _Segon commit_...
- _Canvis_, _Modificacions_, _Actualització_...
- _Commit del pas X_.

### Repositoris en OneDrive o equivalents
Si utilitzes OneDrive, Google Drive o qualsevol altre servei de sincronització de fitxers,
és recomanable crear el repositori fora d'aquestes carpetes.

Aquests serveis intenten sincronitzar qualsevol canvi del __Directori de treball__,
també quan es navega per les diferents versions del repositori (`git switch` o `git checkout`),
que es veuen a partir del [[branques-index]]. Això pot provocar conflictes i fitxers duplicats.


## Bibliografia
- Basat en l'exercici de la sessió 1 del curs
    [:octicons-link-external-16: Gestió de la tasca docent amb GitHub](https://github.com/pedroprieto/curso-github)
    de Pedro Prieto.
