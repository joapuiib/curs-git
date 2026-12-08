---
template: document.html
title: "Mètodes d'autenticació a GitHub"
icon: lucide/book-open
alias: auth
comments: true
tags:
    - GitHub
    - ssh
    - personal access token
---

*[IDE]: Integrated Development Environment
*[HTTPS]: Hypertext Transfer Protocol Secure
*[PAT]: Personal Access Token

## Introducció
En els blocs anteriors, s'ha presentat l'estructura d'un repositori de Git i les accions bàsiques
per a fer canvis.

No obstant això, totes aquestes accions s'han fet sobre un repositori __local__, és a dir,
un repositori que es troba en el teu dispositiu i els canvis del qual no s'han publicat enlloc.

Aquest bloc se centra en els repositoris __remots__: repositoris __allotjats en un servidor__,
que permeten l'accés d'altres persones i la col·laboració en el desenvolupament de projectes.
En aquest curs s'utilitza __[:simple-github: GitHub][github]__ com a
__servidor d'allotjament de repositoris remots__.

[github]: https://github.com/

En concret, aquests apunts expliquen com configurar els __mètodes d'autenticació__
que permeten connectar-se al servidor de GitHub i gestionar els repositoris remots.

![Estructura d'un repositori local i remot](../01_introduccio/img/components.light.png#only-light)
![Estructura d'un repositori local i remot](../01_introduccio/img/components.dark.png#only-dark)
/// figure-caption | #figure-components : Estructura d'un repositori local i remot.


## Creació d'un compte a GitHub
Per a treballar amb repositoris remots, cal un compte a [:simple-github: GitHub][github].
Si encara no en tens, crea'n un.

!!! note "Hi ha persones que prefereixen tindre diferents comptes, per exemple, un de personal i un de professional."
    No obstant això, gestionar l'autenticació de diversos comptes afig complexitat.
    També cal parar atenció a la [[introduccio#configuracio-git-config|configuració]]
    local i global dels valors `user.name` i `user.email`.


## Mètodes d'autenticació
Per a enllaçar el teu repositori local amb el repositori remot i publicar canvis,
cal autenticar-se en el servidor de GitHub.

Git es pot comunicar amb GitHub amb dos protocols, que es distingeixen per la URL del repositori:

| Protocol | URL del repositori                             | Credencial               |
|----------|------------------------------------------------|--------------------------|
| HTTPS    | `https://github.com/<usuari>/<repositori>.git` | Token d'accés            |
| SSH      | `git@github.com:<usuari>/<repositori>.git`     | Parell de claus SSH      |

Les credencials de qualsevol dels dos protocols es poden configurar de dues maneres:

- __Amb :simple-github: GitHub CLI__: l'ordre `gh auth login` crea i registra les credencials per tu.
- __Manualment__: crees la clau SSH o el token i el configures pas a pas.

!!! recommend "Utilitzar __:simple-github: GitHub CLI__ és ràpid i senzill. Amb una sola ordre, `gh auth login` configura l'accés tant per HTTPS com per SSH."

!!! important "L'autenticació s'ha de configurar en cada dispositiu on vulgues treballar."


## Autenticació amb :simple-github: GitHub CLI
[:simple-github: GitHub CLI][github-cli] (`gh`) és una ferramenta de línia d'ordres per a
interactuar amb GitHub des de la terminal. A més d'autenticar-te, permet gestionar repositoris,
incidències (_issues_) i sol·licituds d'incorporació de canvis (_pull requests_).

[github-cli]: https://cli.github.com/

### Instal·lació
GitHub CLI no s'inclou en la instal·lació de Git, per tant, cal instal·lar-lo a banda.

=== ":material-microsoft-windows: Windows"
    ```bash
    winget install --id GitHub.cli
    ```

=== ":material-linux: Ubuntu i Debian"
    ```bash
    sudo apt install gh
    ```

=== ":material-apple: macOS"
    ```bash
    brew install gh
    ```

!!! docs "Documentació oficial: [:lucide-external-link: Instal·lació](https://github.com/cli/cli#installation) – :simple-github: GitHub CLI"

### Inici de sessió (`gh auth login`)
L'ordre `gh auth login` configura l'autenticació de manera interactiva: fa unes quantes preguntes
i demana que autoritzes l'accés des del navegador.

```bash
gh auth login [-p | --git-protocol <protocol>]
```

- `[-p | --git-protocol <protocol>]`: (opcional) protocol per a les operacions de Git, `https` o `ssh`.
    Si no s'indica, l'ordre el pregunta.

La resposta a la pregunta del protocol determina quines URL has d'utilitzar:

=== "HTTPS"
    És l'opció més senzilla, perquè no necessita claus. Respon que sí a la pregunta
    `Authenticate Git with your GitHub credentials?`, perquè Git utilitze la mateixa sessió.

    ```shellconsole
    jpuigcerver@fp:~ $ gh auth login
    ? What account do you want to log into? GitHub.com
    ? What is your preferred protocol for Git operations on this host? HTTPS
    ? Authenticate Git with your GitHub credentials? Yes
    ? How would you like to authenticate GitHub CLI? Login with a web browser

    ! First copy your one-time code: ABCD-EFGH
    Press Enter to open github.com in your browser...

    ✓ Authentication complete. You are now logged in as joapuiib
    ```

=== "SSH"
    L'ordre s'encarrega de crear la clau SSH, si no en tens cap, i d'afegir-la al teu compte.

    ```shellconsole
    jpuigcerver@fp:~ $ gh auth login
    ? What account do you want to log into? GitHub.com
    ? What is your preferred protocol for Git operations on this host? SSH
    ? Generate a new SSH key to add to your GitHub account? Yes
    ? Enter a passphrase for your new SSH key (Optional):
    ? Title for your SSH key: GitHub CLI
    ? How would you like to authenticate GitHub CLI? Login with a web browser

    ! First copy your one-time code: ABCD-EFGH
    Press Enter to open github.com in your browser...

    ✓ Authentication complete. You are now logged in as joapuiib
    ```

!!! docs "Documentació oficial: [:lucide-external-link: `gh auth login`](https://cli.github.com/manual/gh_auth_login) – :simple-github: GitHub CLI"

### Comprovació de la sessió (`gh auth status`)
Per a saber amb quin compte i protocol has iniciat la sessió, s'utilitza `gh auth status`.

```shellconsole
jpuigcerver@fp:~ $ gh auth status
github.com
  ✓ Logged in to github.com account joapuiib (keyring)
  - Active account: true
  - Git operations protocol: https
```

!!! docs "Documentació oficial: [:lucide-external-link: `gh auth status`](https://cli.github.com/manual/gh_auth_status) – :simple-github: GitHub CLI"

### Tancament de la sessió (`gh auth logout`)
La sessió es manté oberta fins que la tanques amb l'ordre següent:

```bash
gh auth logout
```

!!! docs "Documentació oficial: [:lucide-external-link: `gh auth logout`](https://cli.github.com/manual/gh_auth_logout) – :simple-github: GitHub CLI"


## Configuració manual
Si no pots o no vols instal·lar GitHub CLI, les credencials es poden configurar a mà.


### Autenticació amb claus SSH
Per a autenticar-se en el servidor de GitHub amb el protocol SSH, cal generar una clau SSH
en el sistema local i afegir-la al teu compte de GitHub. Una __clau SSH__ és un parell de claus:
la __clau privada__ es queda en el teu dispositiu i la __clau pública__ es comparteix amb GitHub.

!!! docs "Documentació oficial: [:lucide-external-link: Connecting to GitHub with SSH](https://docs.github.com/en/github/authenticating-to-github/connecting-to-github-with-ssh) – :simple-github: GitHub"

#### Generació de la clau SSH
La clau SSH es pot generar des d'una interfície gràfica o des de la terminal:

=== "Interfície gràfica"
    1. Obri el programa [__Git GUI__](https://git-scm.com/downloads/guis).

        > En :material-microsoft-windows: Windows, el programa s'inclou en la instal·lació de Git.

    2. Obri el diàleg __Help > Show SSH Key__.

        ![Menú de diàleg SSH de Git GUI](img/git_gui_help.png)
        /// shadow-figure-caption | #figure-git-gui-help : Menú de diàleg SSH de Git GUI.

    3. Fes clic en __Generate Key__.

        > Opcionalment, indica una contrasenya (_passphrase_) per a protegir la clau,
        > o deixa el camp buit per no protegir-la.

    4. Fes clic en __Copy to Clipboard__ per a copiar la clau pública al porta-retalls.

        ![Clau SSH generada amb Git GUI](img/git_gui_key_generated.png)
        /// shadow-figure-caption | #figure-git-gui-key : Clau SSH generada amb Git GUI.


=== "Terminal"
    1. __Crea una clau SSH__ en el sistema local amb l'ordre __`ssh-keygen`__.

        ```shellconsole
        jpuigcerver@fp:~ $ ssh-keygen -t rsa -b 4096 -C "correu@example.com"
        Generating public/private rsa key pair.
        Enter file in which to save the key (/home/jpuigcerver/.ssh/id_rsa):
        Enter passphrase (empty for no passphrase):
        Enter same passphrase again:
        Your identification has been saved in /home/jpuigcerver/.ssh/id_rsa
        ```

        - `-t rsa`: indica el tipus de clau.
        - `-b 4096`: indica la mida de la clau en bits.
        - `-C <comentari>`: (opcional) text per a identificar la clau, normalment el teu correu.

        L'ordre demana la ruta on guardar la clau (per defecte, `/home/<usuari>/.ssh/id_rsa`)
        i una contrasenya per a protegir-la. Si no vols protegir-la, deixa el camp buit.

    2. Copia el contingut de la __clau pública__ (`id_rsa.pub`) al porta-retalls.

        ```shellconsole
        jpuigcerver@fp:~ $ cat ~/.ssh/id_rsa.pub
        ssh-rsa AAAAC3NzaC1lZDI1NTE5AAAAIExempleDeClauPublicaNoValida000000000 correu@example.com
        ```

        > Copia sempre la clau __pública__ (`.pub`). La clau privada no s'ha de compartir mai.


#### Configuració de la clau SSH
Després, cal afegir la clau pública al teu compte de :simple-github: GitHub seguint aquests passos:

1. Inicia la sessió a [:simple-github: GitHub][github].
2. Fes clic en la teua foto de perfil i selecciona __:octicons-gear-16: Settings__.
3. En la barra lateral esquerra, fes clic en [:octicons-key-16: __SSH and GPG keys__](https://github.com/settings/keys).
4. Fes clic en __New SSH key__.
5. Indica un títol per a la clau SSH i enganxa el contingut de la clau pública en el camp __Key__.

#### Comprovació de l'autenticació
Per a comprovar que la clau SSH s'ha configurat correctament, executa l'ordre següent en la terminal:

```bash
ssh -T git@github.com
```

Si la clau SSH està ben configurada, la terminal mostra un missatge amb el teu nom d'usuari de GitHub.

```shellconsole
jpuigcerver@fp:~ $ ssh -T git@github.com
Hi joapuiib! You've successfully authenticated, but GitHub does not provide shell access.
```


### Token d'accés personal (PAT)
Un __token d'accés personal__ (_Personal Access Token_ o PAT) és una clau d'accés
que permet autenticar-se en el servidor de GitHub amb el protocol HTTPS.
Funciona com una contrasenya, però es pot limitar a uns permisos concrets i revocar en qualsevol moment.

Per a crear un token d'accés personal, segueix aquests passos:

1. Inicia la sessió a [:simple-github: GitHub][github].
2. Fes clic en la teua foto de perfil i selecciona __:octicons-gear-16: Settings__.
3. En la barra lateral esquerra, fes clic en __:octicons-code-16: Developer settings__.
4. En la barra lateral esquerra, fes clic en [__:octicons-key-16: Personal access tokens__](https://github.com/settings/tokens).
5. Fes clic en __Generate new token__.

Hi ha dos tipus de tokens d'accés personal:

- __Access token (classic)__: permet especificar els permisos del _token_,
    que __són globals per a tot el compte__.
- __Fine-grained token__: permet especificar els permisos del _token_,
    que __són específics per a un repositori o organització__.

Una vegada creat el _token_, ja es pot utilitzar per a autenticar-se en el servidor de GitHub.

!!! important "Guarda el teu token d'accés personal en un lloc segur: no el podràs vore de nou després de tancar la pàgina."

El token d'accés personal es pot utilitzar de dues maneres:

- __Mitjançant la URL__: s'afig el token a la URL del repositori.

    ```bash
    git clone https://<token>@github.com/<usuari>/<repositori>
    ```

- __Mitjançant la contrasenya__: s'introdueix el token quan Git demana la contrasenya.

    ```shellconsole
    jpuigcerver@fp:~ $ git clone https://github.com/<usuari>/<repositori>
    Cloning into '<repositori>'...
    Username for 'https://github.com': <usuari>
    Password for 'https://<username>@github.com': <token>
    ```

    > Per seguretat, el camp de la contrasenya no mostra res mentre l'escrius.

!!! warning "Si escrius el token en la URL, queda guardat en l'historial de la terminal i en el fitxer `.git/config`."

!!! tip "Per no haver d'introduir el PAT cada vegada, es pot configurar Git perquè el recorde automàticament."
    ```bash
    git config --global credential.helper store
    ```

    Aquesta ordre guarda les credencials en un __fitxer de text pla__ en el sistema local,
    concretament en el fitxer `~/.git-credentials`.

!!! docs "Documentació"
    - [:lucide-external-link: Managing your personal access tokens](https://docs.github.com/en/github/authenticating-to-github/keeping-your-account-and-data-secure/creating-a-personal-access-token)
        – Documentació oficial de :simple-github: GitHub
    - [:lucide-external-link: Message "Support for password authentication was removed."](https://stackoverflow.com/questions/68775869/message-support-for-password-authentication-was-removed)
        – :simple-stackoverflow: StackOverflow


## Bibliografia
- [:lucide-external-link: :simple-git: Pro Git Book](https://git-scm.com/book/en/v2)
- [:lucide-external-link: Message "Support for password authentication was removed."](https://stackoverflow.com/questions/68775869/message-support-for-password-authentication-was-removed) – :simple-stackoverflow: StackOverflow
- [:lucide-external-link: Managing your personal access tokens](https://docs.github.com/en/github/authenticating-to-github/keeping-your-account-and-data-secure/creating-a-personal-access-token) – :simple-github: GitHub Docs
- [:lucide-external-link: Connecting to GitHub with SSH](https://docs.github.com/en/github/authenticating-to-github/connecting-to-github-with-ssh) – :simple-github: GitHub Docs
