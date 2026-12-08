---
template: document.html
title: "Exercici: Remots"
icon: lucide/pencil
alias: remots-exercici
---

## Objectius
Aquest exercici permet practicar el treball amb repositoris remots. En acabar, has de saber:

- Configurar l'autenticació amb GitHub.
- Crear un repositori remot a [:simple-github: GitHub](https://github.com).
- Configurar un repositori remot.
- Associar una branca local a una branca remota.
- Publicar els canvis d'una branca en el repositori remot.
- Sincronitzar l'estat dels repositoris local i remot.
- Incorporar canvis d'una branca remota en una branca local.
- Clonar un repositori remot.
- Eliminar una branca remota.


## Lliurament
Per a lliurar aquest exercici, has de pujar dues coses: els passos que has fet, documentats en
un PDF o en un vídeo, i els repositoris de Git resultants.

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

Els repositoris es lliuren de manera diferent segons on hages fet l'exercici:

- __En el teu ordinador__: comprimeix les carpetes `bloc3_exercici` i `bloc3_exercici_clone`
    en format `.zip` o `.tgz`.
- __En el simulador__: descarrega els repositoris amb el botó :material-download: de la terminal.


## Exercici
L'exercici simula el treball de dues persones sobre el mateix repositori remot,
cadascuna amb el seu repositori local.

/// git-terminal | Exercici: Remots
    id: remots
    repo: ~/bloc3_exercici
    repos: clone=~/bloc3_exercici_clone;github=/srv/github.com/alumne/bloc3_exercici.git
__Practica aquest exercici en el simulador de Git__

Escriu les ordres en la terminal del navegador. Cada pas es marca automàticament quan el repositori arriba a l'estat que demana l'enunciat.

!!! warning "El simulador no substitueix un entorn de treball real. Et pot servir per fer l'exercici, però aprendràs més si el fas en el teu ordinador, amb Git i les teues ferramentes habituals."
///

### Autenticació a GitHub
Abans de publicar canvis, cal que GitHub puga comprovar la teua identitat.

1. Crea un compte a [:simple-github: GitHub](https://github.com), si encara no en tens.
1. Configura l'autenticació amb __un__ dels mètodes següents
    (vegeu [[auth|Mètodes d'autenticació a GitHub]]):

    === "GitHub CLI amb HTTPS"
        Inicia la sessió, tria el protocol __HTTPS__ i accepta que Git utilitze les teues credencials.

        ```bash
        gh auth login
        ```

    === "GitHub CLI amb SSH"
        Inicia la sessió i tria el protocol __SSH__. L'ordre pot crear la clau i afegir-la al teu compte.

        ```bash
        gh auth login
        ```

    === "Clau SSH manual"
        Genera la clau i afig la part __pública__ al teu compte de GitHub.

        ```bash
        ssh-keygen -t ed25519 -C "correu@example.com"
        ```

        En el simulador no hi ha pàgina web: inicia la sessió amb `gh auth login` i registra
        la clau amb `gh ssh-key add ~/.ssh/id_ed25519.pub`.

    ///> check | file('../.config/gh/hosts.yml') && contains('../.gitconfig', 'gh auth git-credential') || github.contains('../../alumne.keys', content('../.ssh/id_ed25519.pub').trim() || '?') || github.contains('../../alumne.keys', content('../.ssh/id_rsa.pub').trim() || '?')

1. Comprova l'autenticació amb `gh auth status`, si utilitzes HTTPS,
    o amb `ssh -T git@github.com`, si utilitzes SSH.

!!! important "Utilitza en tot l'exercici les URL del protocol que has configurat."
    - __HTTPS__: `https://github.com/<usuari>/bloc3_exercici.git`
    - __SSH__: `git@github.com:<usuari>/bloc3_exercici.git`


### Creació del repositori remot
1. Crea un repositori remot anomenat `bloc3_exercici` completament __buit__,
    sense cap fitxer (`README.md`, `LICENSE`, `.gitignore`, etc.).

    ///> check | github.repo()

!!! info "El simulador també simula GitHub"
    - No és necessari crear un compte de GitHub. El teu usuari és `alumne`.
    - Les claus SSH i l'inici de sessió són simulats: configura també
        [[auth|l'autenticació real del teu dispositiu]].
    - Pots crear el repositori remot amb `gh repo create bloc3_exercici --public`.
        Aquesta ordre requereix haver iniciat la sessió amb `gh auth login`.
    - Pots consultar els fitxers i les branques del repositori remot amb `gh repo view bloc3_exercici`.

### Creació del repositori local

!!! danger "Crea el repositori __en una carpeta independent__ per evitar problemes amb els altres exemples i exercicis."

1. Crea un directori anomenat `bloc3_exercici` en la teua carpeta de treball.

    ///> check | exists()

1. Inicialitza un repositori de Git en aquest directori.

    ///> check | repo()

1. Crea un fitxer anomenat `llibres.txt` i afig tres llibres que t'agraden, un en cada línia.

    ///> check | lines('llibres.txt') >= 3

1. Fes un primer _commit_.

    ///> check | inTree('HEAD', 'llibres.txt')
    ///# error | commits() >= 1 && !inTree('HEAD', 'llibres.txt') # El _commit_ no inclou `llibres.txt`. Afig el fitxer a l'àrea de preparació amb `git add llibres.txt` i torna a fer el _commit_.

1. Reanomena la branca principal a `main`.

    ///> check | onBranch('main') && !branch('master')


### Enllaç amb el repositori remot
1. Configura el repositori local per a afegir com a `origin` el repositori remot creat anteriorment.

    ///> check | remoteIs('origin', 'alumne/bloc3_exercici')
    ///# error | !!remoteUrl('origin') && !remoteIs('origin', 'alumne/bloc3_exercici') # El remot `origin` apunta a una altra URL. Corregeix-la amb `git remote set-url origin <url>`.

1. Publica la branca `main` al repositori remot, associant-la a la branca `origin/main`
    del repositori remot.

    ///> check | upstream('main') === 'origin/main' && github.oid('main') === oid('main')
    ///# error | !!oid('main') && github.oid('main') === oid('main') && upstream('main') !== 'origin/main' # Has publicat la branca `main`, però no l'has associada a `origin/main`. Associa-la amb `git push -u origin main`.

!!! tip "Comprova a [:simple-github: GitHub](https://github.com) que el repositori remot conté el fitxer `llibres.txt`."


### Clonació del repositori remot
!!! danger "Clona el repositori __en una carpeta independent__ per evitar problemes amb els altres exemples i exercicis."

1. Clona el repositori remot a un directori anomenat
    `bloc3_exercici_clone` en la teua carpeta de treball.

    ///> check | clone.remoteIs('origin', 'alumne/bloc3_exercici')
    ///# error | dir('bloc3_exercici') || dir('bloc3_exercici_clone') # Has clonat el repositori dins del directori `bloc3_exercici`. Esborra la còpia amb `rm -rf` i torna a clonar des de la carpeta de treball (`cd ..`).

1. Comprova que el directori `bloc3_exercici_clone` conté el fitxer
    `llibres.txt`.

    ///> check | clone.file('llibres.txt')

1. Configura el repositori clonat per a fer _commits_ amb l'usuari següent:
    ```bash
    git config user.name "Brian"
    git config user.email "brian.cohen@example.com"
    ```

    ///> check | clone.config('user.name') === 'Brian' && clone.config('user.email') === 'brian.cohen@example.com'
    /// error | config('user.name') === 'Brian' || config('user.email') === 'brian.cohen@example.com'
    L'usuari `Brian` també s'aplica en `bloc3_exercici`: l'has configurat amb `--global` o en el repositori que no toca. Per corregir-ho:

    1. Torna a configurar el teu usuari global amb `git config --global user.name` i `git config --global user.email`.
    1. Configura l'usuari `Brian` des de `bloc3_exercici_clone`, sense `--global`.
    ///


### Publicació de canvis
!!! important "A partir d'aquest punt, treballaràs amb els dos repositoris locals: `bloc3_exercici` i `bloc3_exercici_clone`."
    Et recomane obrir cada directori a una finestra de :material-microsoft-visual-studio-code: Visual Studio Code
    diferent o utilitzar dues terminals per a treballar amb els dos repositoris alhora.

Des del repositori `bloc3_exercici_clone`:

1. Afig la pel·lícula __La vida de Brian__ al fitxer `pelicules.txt`.

    ///> check | clone.contains('pelicules.txt', 'Brian')
    /// error | contains('pelicules.txt', 'Brian')
    Has afegit la pel·lícula en `bloc3_exercici`, però aquest apartat es fa des de `bloc3_exercici_clone`. Per corregir-ho:

    1. Desfés el canvi en `bloc3_exercici`: esborra el fitxer amb `rm pelicules.txt` o, si ja has fet el _commit_, desfés-lo amb `git reset --hard HEAD~1`.
    1. Canvia al repositori clonat amb `cd ../bloc3_exercici_clone`.
    ///

1. Fes un _commit_.

    ///> check | clone.inTree('main', 'pelicules.txt')

1. Publica la branca `main` al repositori remot.

    ///> check | github.inTree('main', 'pelicules.txt')

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Incorporació de canvis amb fusió directa

Des del repositori `bloc3_exercici`:

1. Sincronitza el repositori local amb el repositori remot amb `git fetch`.

    ///> check | inTree('origin/main', 'pelicules.txt')

1. Observa el `log` de canvis.
1. Incorpora els canvis de la branca `origin/main` a la branca `main` local.

    ///> check | inTree('main', 'pelicules.txt')


### Incorporació de canvis amb fusió de branques divergents

Des del repositori `bloc3_exercici`:

1. Afig una pel·lícula a `pelicules.txt`, en una línia nova.

    ///> check | lines('pelicules.txt') >= 2 || commits('main') >= 3

1. Fes un _commit_.

    ///> check | commits('main') >= 3

1. Publica la branca `main` al repositori remot.

    ///> check | github.commits('main') >= 3 && github.includes('main', oid('main'))

Des del repositori `bloc3_exercici_clone`:

1. Afig la pel·lícula __Monty Python and the Holy Grail__ al fitxer `pelicules.txt`.

    ///> check | clone.contains('pelicules.txt', 'Monty Python') || clone.commits('main') >= 3

1. Fes un _commit_.

    ///> check | clone.commits('main') >= 3

1. Intenta publicar la branca `main` al repositori remot.

    !!! question "Per què no pots publicar la branca `main` al repositori remot?"

1. Incorpora els canvis de la branca `origin/main` a la branca `main` local.

    ///> check | clone.merging() || clone.merges('main') >= 1
    ///# error | clone.rebasing() || clone.merges('main') === 0 && clone.includes('main', github.oid('main')) # Has incorporat els canvis amb un canvi de base, però en aquest apartat cal fer-ho amb una fusió. Cancel·la'l amb `git rebase --abort` o, si ja l'has acabat, fes clic en la icona d'un pas anterior per tornar-hi. Després, fusiona amb `git pull --no-rebase`.

1. Resol els conflictes que puguen aparéixer.

    ///> check | clone.merges('main') >= 1

1. Publica la branca `main` al repositori remot.

    ///> check | github.merges('main') >= 1

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Incorporació de canvis amb canvi de base

Des del repositori `bloc3_exercici`:

1. Incorpora els canvis de la branca `origin/main` a la branca `main` local.

    ///> check | merges('main') >= 1

1. Afig una altra pel·lícula a `pelicules.txt`.

    ///> check | dirty('pelicules.txt') || commits('main') >= 6

1. Fes un _commit_.

    ///> check | commits('main') >= 6

1. Publica la branca `main` al repositori remot.

    ///> check | github.commits('main') >= 6

Des del repositori `bloc3_exercici_clone`:

1. Sincronitza el repositori local amb el repositori remot (`git fetch`).

    ///> check | clone.commits('origin/main') >= 6

1. Afig la pel·lícula __El sentit de la vida__ al fitxer `pelicules.txt`.

    ///> check | clone.contains('pelicules.txt', 'sentit de la vida') || clone.commits('main') >= 6

1. Fes un _commit_.

    ///> check | clone.commits('main') >= 6

1. Incorpora els canvis de la branca `origin/main` a la branca `main` local
    amb un __canvi de base__.

    ///> check | clone.rebasing() || clone.commits('main') >= 7 && clone.merges('main') === 1
    ///# error | clone.merging() || clone.merges('main') >= 2 # Has incorporat els canvis amb una fusió, però en aquest apartat cal fer un canvi de base. Cancel·la-la amb `git merge --abort` o, si ja l'has acabada, desfés-la amb `git reset --hard HEAD~1`. Després, fes `git rebase origin/main`.

1. Resol els conflictes que puguen aparéixer.

    ///> check | !clone.rebasing() && clone.commits('main') >= 7 && clone.merges('main') === 1

1. Publica la branca `main` al repositori remot.

    ///> check | github.commits('main') >= 7

!!! docs "Documenta l'estat del repositori amb `git lga` al final d'aquest apartat."


### Branques i remots

Des del repositori `bloc3_exercici`:

1. Incorpora els canvis de la branca `origin/main` a la branca `main` local.

    ///> check | commits('main') >= 7

1. Crea una branca anomenada `musica`.

    ///> check | branch('musica') || inTree('main', 'musica.txt')

1. Afig una cançó a `musica.txt`, en una línia nova.

    ///> check | file('musica.txt')

1. Fes un _commit_.

    ///> check | inTree('musica', 'musica.txt') || inTree('main', 'musica.txt')

1. Publica la branca `musica` al repositori remot.

    ///> check | github.branch('musica') || github.inTree('main', 'musica.txt')

1. Comprova que la branca `musica` està publicada al repositori remot.
1. Fusiona la branca `musica` amb la branca `main`.

    ///> check | inTree('main', 'musica.txt')

1. Publica la branca `main` al repositori remot.

    ///> check | github.inTree('main', 'musica.txt')

1. Elimina la branca local `musica`.

    ///> check | !branch('musica')

1. Elimina la branca remota `musica`.

    ///> check | !github.branch('musica')
    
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
(vegeu [:lucide-book-open: Remots - Incorporació de canvis][pull-rebase]).

[pull-rebase]: remots.md#git-pull-rebase

### Concloure el `rebase` amb un _commit_
Després de resoldre els conflictes d'un `rebase`, cal concloure el procés amb `git add`
i `git rebase --continue` (vegeu
[:lucide-book-open: Branques - Resolució de conflictes en un canvi de base][rebase]).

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


## :lucide-rocket:{ style="color: var(--md-admonition-color--extension)" } Ampliacions

Si has acabat l'exercici, pots aprofundir amb aquesta proposta:

- Configura `git pull` perquè només permeta incorporar els canvis amb una
    [:lucide-book-open: fusió directa][fusio-directa]. Després, comprova'n el funcionament
    executant `git pull` en una situació que requerisca una fusió de branques divergents.

[fusio-directa]: ../02_branques/branques.md#fusio-directa
