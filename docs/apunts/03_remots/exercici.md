---
template: document.html
title: "Exercici: Remots"
icon: material/pencil-outline
alias: remots-exercici
---

## Objectius
Aquest exercici permet practicar el treball amb repositoris remots. En acabar, has de saber:

- Crear un repositori remot a [:simple-github: GitHub](https://github.com).
- Configurar un repositori remot.
- Associar una branca local a una branca remota.
- Publicar els canvis d'una branca en el repositori remot.
- Sincronitzar l'estat dels repositoris local i remot.
- Incorporar canvis d'una branca remota en una branca local.
- Clonar un repositori remot.
- Eliminar una branca remota.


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
L'exercici simula el treball de dues persones sobre el mateix repositori remot,
cadascuna amb el seu repositori local.

Pots fer aquest exercici en el teu ordinador o en el __simulador de Git__ d'aquesta pàgina,
una terminal que s'executa en el navegador. El simulador inclou un GitHub simulat i, després de
cada ordre, comprova els repositoris `~/bloc3_exercici` i `~/bloc3_exercici_clone` i el
repositori remot, i marca els passos que ja has completat.

<div class="gitsim" data-id="remots" data-repo="~/bloc3_exercici" data-repos="clone=~/bloc3_exercici_clone;github=/srv/github.com/alumne/bloc3_exercici.git" data-title="Exercici: Remots"></div>

!!! warning "El simulador només admet les ordres de Git més habituals i guarda els fitxers en el navegador. Per lliurar el repositori, descarrega'l amb el botó :material-download: de la terminal."

!!! important annotate "Comprova l'estat del repositori amb `git status` i `git lga` (1) després de cada ordre per entendre els diferents estats dels fitxers."

1. Revisa [[introduccio#historic-de-canvis-git-log]] per vore la configuració de l'àlies `git lga`.

### Creació del repositori remot
1. Crea un compte a [:simple-github: GitHub](https://github.com), si encara no en tens.
2. Crea un repositori remot anomenat `bloc3_exercici` completament __buit__,
    sense cap fitxer (`README.md`, `LICENSE`, `.gitignore`, etc.). <i data-check="github.repo()"></i>

!!! tip "En el simulador, GitHub també és simulat i no cal crear cap compte:"
    - Crea el repositori remot amb `gh repo create bloc3_exercici`. La seua URL és
        `https://github.com/alumne/bloc3_exercici.git`.
    - Consulta els fitxers i les branques del repositori remot amb `gh repo view bloc3_exercici`.

### Creació del repositori local

!!! danger "Crea el nou repositori __en una carpeta independent__ per evitar problemes amb els exemples i exercicis anteriors."

1. Crea un directori anomenat `bloc3_exercici` en la teua carpeta de treball. <i data-check="exists()"></i>
1. Inicialitza un repositori de Git en aquest directori. <i data-check="repo()"></i>
1. Crea un fitxer anomenat `llibres.txt` i afig tres llibres que t'agraden. <i data-check="lines('llibres.txt') >= 3"></i>
1. Fes un primer _commit_. <i data-check="inTree('HEAD', 'llibres.txt')"></i>
1. Reanomena la branca principal a `main`. <i data-check="onBranch('main') && !branch('master')"></i>


### Enllaç amb el repositori remot
1. Configura el repositori local per a afegir com a `origin` el repositori remot creat anteriorment. <i data-check="remoteIs('origin', 'alumne/bloc3_exercici')"></i>
1. Publica la branca `main` al repositori remot, associant-la a la branca `origin/main`
    del repositori remot. <i data-check="upstream('main') === 'origin/main' && github.oid('main') === oid('main')"></i>

!!! tip "Comprova a [:simple-github: GitHub](https://github.com) que el repositori remot conté el fitxer `llibres.txt`."


### Clonació del repositori remot
!!! danger "Clona el repositori __en una carpeta independent__ per evitar problemes amb els exemples i exercicis anteriors."

1. Clona el repositori remot a un directori anomenat
    `bloc3_exercici_clone` en la teua carpeta de treball. <i data-check="clone.remoteIs('origin', 'alumne/bloc3_exercici')"></i>
1. Comprova que el directori `bloc3_exercici_clone` conté el fitxer
    `llibres.txt`. <i data-check="clone.file('llibres.txt')"></i>
1. Configura el repositori clonat per a fer _commits_ amb l'usuari següent: <i data-check="clone.config('user.name') === 'Brian' && clone.config('user.email') === 'brian.cohen@example.com'"></i>
    ```bash
    git config user.name "Brian"
    git config user.email "brian.cohen@example.com"
    ```


### Publicació de canvis
!!! important "A partir d'aquest punt, treballaràs amb els dos repositoris locals: `bloc3_exercici` i `bloc3_exercici_clone`."
    Et recomane obrir cada directori a una finestra de :material-microsoft-visual-studio-code: Visual Studio Code
    diferent o utilitzar dues terminals per a treballar amb els dos repositoris alhora.

Des del repositori `bloc3_exercici_clone`:

1. Afig la pel·lícula __La vida de Brian__ al fitxer `pelicules.txt`. <i data-check="clone.contains('pelicules.txt', 'Brian')"></i>
1. Fes un _commit_. <i data-check="clone.inTree('main', 'pelicules.txt')"></i>
1. Publica la branca `main` al repositori remot. <i data-check="github.inTree('main', 'pelicules.txt')"></i>

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Incorporació de canvis amb fusió directa

Des del repositori `bloc3_exercici`:

1. Sincronitza el repositori local amb el repositori remot amb `git fetch`. <i data-check="inTree('origin/main', 'pelicules.txt')"></i>
1. Observa el `log` de canvis.
1. Incorpora els canvis de la branca `origin/main` a la branca `main` local. <i data-check="inTree('main', 'pelicules.txt')"></i>


### Incorporació de canvis amb fusió de branques divergents

Des del repositori `bloc3_exercici`:

1. Afig una pel·lícula a `pelicules.txt`. <i data-check="lines('pelicules.txt') >= 2 || commits('main') >= 3"></i>
1. Fes un _commit_. <i data-check="commits('main') >= 3"></i>
1. Publica la branca `main` al repositori remot. <i data-check="github.commits('main') >= 3 && github.includes('main', oid('main'))"></i>

Des del repositori `bloc3_exercici_clone`:

1. Afig la pel·lícula __Monty Python and the Holy Grail__ al fitxer `pelicules.txt`. <i data-check="clone.contains('pelicules.txt', 'Monty Python') || clone.commits('main') >= 3"></i>
1. Fes un _commit_. <i data-check="clone.commits('main') >= 3"></i>
1. Intenta publicar la branca `main` al repositori remot.

    !!! question "Per què no pots publicar la branca `main` al repositori remot?"

1. Incorpora els canvis de la branca `origin/main` a la branca `main` local. <i data-check="clone.merging() || clone.merges('main') >= 1"></i>
1. Resol els conflictes que puguen aparéixer. <i data-check="clone.merges('main') >= 1"></i>
1. Publica la branca `main` al repositori remot. <i data-check="github.merges('main') >= 1"></i>

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Incorporació de canvis amb canvi de base

Des del repositori `bloc3_exercici`:

1. Incorpora els canvis de la branca `origin/main` a la branca `main` local. <i data-check="merges('main') >= 1"></i>
1. Afig una altra pel·lícula a `pelicules.txt`. <i data-check="dirty('pelicules.txt') || commits('main') >= 6"></i>
1. Fes un _commit_. <i data-check="commits('main') >= 6"></i>
1. Publica la branca `main` al repositori remot. <i data-check="github.commits('main') >= 6"></i>

Des del repositori `bloc3_exercici_clone`:

1. Sincronitza el repositori local amb el repositori remot (`git fetch`). <i data-check="clone.commits('origin/main') >= 6"></i>
1. Afig la pel·lícula __El sentit de la vida__ al fitxer `pelicules.txt`. <i data-check="clone.contains('pelicules.txt', 'sentit de la vida') || clone.commits('main') >= 6"></i>
1. Fes un _commit_. <i data-check="clone.commits('main') >= 6"></i>
1. Incorpora els canvis de la branca `origin/main` a la branca `main` local
    amb un __canvi de base__. <i data-check="clone.rebasing() || clone.commits('main') >= 7 && clone.merges('main') === 1"></i>
1. Resol els conflictes que puguen aparéixer. <i data-check="!clone.rebasing() && clone.commits('main') >= 7 && clone.merges('main') === 1"></i>
1. Publica la branca `main` al repositori remot. <i data-check="github.commits('main') >= 7"></i>

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Branques i remots

Des del repositori `bloc3_exercici`:

1. Incorpora els canvis de la branca `origin/main` a la branca `main` local. <i data-check="commits('main') >= 7"></i>
1. Crea una branca anomenada `musica`. <i data-check="branch('musica') || inTree('main', 'musica.txt')"></i>
1. Afig una cançó a `musica.txt`. <i data-check="file('musica.txt')"></i>
1. Fes un _commit_. <i data-check="inTree('musica', 'musica.txt') || inTree('main', 'musica.txt')"></i>
1. Publica la branca `musica` al repositori remot. <i data-check="github.branch('musica') || github.inTree('main', 'musica.txt')"></i>
1. Comprova que la branca `musica` està publicada al repositori remot.
1. Fusiona la branca `musica` amb la branca `main`. <i data-check="inTree('main', 'musica.txt')"></i>
1. Publica la branca `main` al repositori remot. <i data-check="github.inTree('main', 'musica.txt')"></i>
1. Elimina la branca local `musica`. <i data-check="!branch('musica')"></i>
1. Elimina la branca remota `musica`. <i data-check="!github.branch('musica')"></i>
    
!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


## Estat final
En acabar l'exercici, l'històric del repositori ha de tindre una estructura semblant a aquesta:

```shellconsole
jpuigcerver@fp:~/bloc3_exercici (main) $ git lga
* 3a2009a - (53 seconds ago) Afegida música - Joan Puigcerver (HEAD -> main, origin/main) # Branca musica fusionada i eliminada
* 5959e77 - (2 minutes ago) Pel·lícula: El sentit de la vida - Brian # Incorporació de canvis amb canvi de base
* 93cc993 - (2 minutes ago) Afegida altra pel·lícula - Joan Puigcerver
*   aabc7af - (3 minutes ago) Merge branch 'origin/main' into main - Brian # Incorporació de canvis amb branques divergents
|\  
| * 378c837 - (4 minutes ago) Afegida pel·lícula - Joan Puigcerver
* | 6c947d7 - (3 minutes ago) Pel·lícula: Holy Grail - Brian
|/  
* a014035 - (6 minutes ago) Pel·lícula: La vida de Brian - Brian # Incorporació de canvis
* f4fdd0f - (8 minutes ago) Afegits llibres - Joan Puigcerver
```


## Errors més comuns
A continuació es recullen els errors que apareixen amb més freqüència en aquest exercici.

### No incorporar els canvis remots amb un canvi de base
Executar directament `git pull` crea un __commit de fusió__, i la història del repositori deixa de ser lineal
(vegeu [:material-book-open-variant: Remots - Incorporació de canvis][pull-rebase]).

[pull-rebase]: remots.md#git-pull-rebase

### Concloure el `rebase` amb un _commit_
Després de resoldre els conflictes d'un `rebase`, cal concloure el procés amb `git add`
i `git rebase --continue` (vegeu
[:material-book-open-variant: Branques - Resolució de conflictes en un canvi de base][rebase]).

[rebase]: ../02_branques/branques.md#resolucio-de-conflictes-en-un-canvi-de-base

!!! failure "Fer `git add` i `git commit` en lloc de `git rebase --continue` crea un _commit_ nou sense cap branca associada."
    ```shellconsole
    jpuigcerver@fp:~/bloc3_exercici (main) $ git lga
    * 1abc468 - (2 minutes ago) Pel·lícula: El sentit de la vida - Brian (HEAD) # Commit sense branca associada
    * 93cc993 - (2 minutes ago) Afegida altra pel·lícula - Joan Puigcerver (origin/main) # Canvis en el remot 'origin/main'
    | * 5959e77 - (2 minutes ago) Pel·lícula: El sentit de la vida - Brian (main) # Canvis locals 'main'
    |/
    * aabc7af - (3 minutes ago) Merge branch 'origin/main' into main - Brian
    ```


## :material-rocket-launch-outline:{ style="color: var(--md-admonition-color--extension)" } Ampliacions

Si has acabat l'exercici, pots aprofundir amb aquesta proposta:

- Configura `git pull` perquè només permeta incorporar els canvis amb una
    [:material-book-open-variant: fusió directa][fusio-directa]. Després, comprova'n el funcionament
    executant `git pull` en una situació que requerisca una fusió de branques divergents.

[fusio-directa]: ../02_branques/branques.md#fusio-directa
