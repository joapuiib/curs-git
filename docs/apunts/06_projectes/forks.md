---
template: document.html
title: "Forks"
icon: lucide/book-open
alias: forks
comments: true
tags:
    - fork
    - sync
---

*[PR]: Pull Request

## Introducció
Entre les ferramentes de col·laboració que ofereixen els serveis d'allotjament de repositoris en línia,
com :simple-github: GitHub, :simple-gitlab: GitLab o :simple-codeberg: Codeberg, hi ha dues funcionalitats clau:

- __:lucide-git-fork: Forks__: permeten copiar com a propi un repositori d'una altra persona
    o organització. En aquesta còpia es poden fer canvis, afegir funcionalitats o corregir errors
    sense afectar el repositori principal. El _fork_ queda enllaçat amb el repositori principal,
    de manera que es pot mantindre sincronitzat si el repositori principal canvia.

- __:lucide-git-pull-request: Pull Requests__: permeten sol·licitar la incorporació de canvis d'un repositori
    en un altre. Si una persona ha fet canvis en un _fork_ i vol que s'incorporen al repositori principal,
    pot enviar una __pull request__. Les persones propietàries del repositori principal la revisaran
    i podran acceptar-la o rebutjar-la.

Aquestes dues funcionalitats són essencials per a col·laborar de manera distribuïda en projectes
de desenvolupament de programari, sobretot en projectes de __:material-open-source-initiative: codi obert__.

## :lucide-git-fork: Què és un _fork_?
Una [__bifurcació__](https://docs.github.com/es/pull-requests/collaborating-with-pull-requests/working-with-forks/fork-a-repo)
(_fork_) és una còpia d'un repositori que passa a pertànyer a una persona o organització com a propi.
En el teu _fork_ pots fer qualsevol canvi, com ara:

- __Correccions__: corregir errors.
- __Funcionalitats__: afegir funcionalitats noves.
- __Documentació__: millorar la documentació.
- __Adaptacions__: adaptar el codi a les teues necessitats.

Un _fork_ sempre està enllaçat amb el repositori principal. Per tant, si el repositori principal canvia,
pots decidir incorporar-ne els canvis al teu _fork_.

--8<-- "docs/apunts/06_projectes/img/forks/escena_kx.html"
/// figure-caption | #figure-fork : Estructura de treball amb _forks_ i _pull requests_.


??? example "Exemple: Bifurcació de :simple-materialformkdocs: Material for MkDocs"
    La imatge següent mostra el repositori de [:simple-materialformkdocs: Material for MkDocs][mkdocs-material].

    ![Repositori principal de Material for MkDocs](./img/forks/fork_principal.png)
    /// shadow-figure-caption | #figure-fork-principal : [Repositori :simple-materialformkdocs: Material for MkDocs][mkdocs-material].

    Per a poder fer contribucions, s'ha creat un [:lucide-git-fork: __fork__][mkdocs-material-fork]
    del repositori principal.

    ![Repositori de Material for MkDocs bifurcat](./img/forks/fork_forked.png)
    /// shadow-figure-caption | #figure-fork-forked : [Repositori :simple-materialformkdocs: Material for MkDocs bifurcat][mkdocs-material-fork].

[mkdocs-material]: https://github.com/squidfunk/mkdocs-material
[mkdocs-material-fork]: https://github.com/joapuiib/mkdocs-material


### Creació d'un _fork_
Per a crear un _fork_ d'un repositori, cal accedir a la pàgina del repositori i fer clic en el botó
__:lucide-git-fork: Fork__, que apareix en la part superior dreta.

??? example "Exemple: Creació d'un _fork_ de :simple-materialformkdocs: Material for MkDocs"
    La imatge següent mostra el menú de creació d'un _fork_ del repositori :simple-materialformkdocs: Material for MkDocs.

    ![Creació d'un fork](./img/forks/fork_create.png)
    /// shadow-figure-caption | #figure-fork-create : Creació d'un _fork_ del repositori :simple-materialformkdocs: Material for MkDocs.


### :octicons-sync-16: Sincronització amb el repositori principal
Si el repositori principal té canvis nous des que es va crear el _fork_, pots incorporar-los al teu _fork_
per a mantindre'l actualitzat amb el botó __:octicons-sync-16: Sync fork__.

/// html | div.dgp-llista[data-diagrama=escena-ka-2 data-base="0"]

1. __El repositori principal avança.__
    El repositori principal té un _commit_ que no està ni en el _fork_ ni en el local.
2. __Sync fork.__
    El botó __Sync fork__ de GitHub porta el _commit_ al _fork_. El repositori local no canvia.
3. __`git pull origin main`.__
    El _commit_ baixa del _fork_ al local, i `main` i `origin/main` avancen.
///

--8<-- "docs/apunts/06_projectes/img/forks/escena_ka_2.html"
/// figure-caption | #figure-sync-boto : Sincronització d'un _fork_ amb el botó __Sync fork__.

??? example "Exemple: Sincronització amb el repositori principal"
    El repositori principal :simple-materialformkdocs: Material for MkDocs té canvis nous
    (concretament, 34 _commits_ nous), de manera que es pot sincronitzar el _fork_.

    ![Sincronització amb el repositori principal](./img/forks/sync.png)
    /// shadow-figure-caption | #figure-sync : Sincronització d'un _fork_ amb el repositori principal :simple-materialformkdocs: Material for MkDocs.

!!! docs "Documentació oficial: [:lucide-external-link: Syncing a fork](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/syncing-a-fork) – GitHub"


### Sincronització des del repositori local (`upstream`)
El botó __Sync fork__ actualitza el _fork_ remot, però no el teu repositori local. Una alternativa
és sincronitzar el _fork_ des de la terminal. Per a això, cal afegir un segon remot que apunte
al repositori principal. Per convenció, aquest remot s'anomena __`upstream`__, mentre que `origin`
continua apuntant al teu _fork_.

Quan es clona un _fork_, Git només crea el remot `origin`. Per tant, cal afegir `upstream`
amb l'ordre [`git remote add`][git-remote-add]:

```bash
git remote add upstream <url-repositori-principal>
```

Es pot comprovar que ara el repositori té dos remots amb l'ordre `git remote -v`.

??? example "Exemple: Afegir el remot `upstream`"
    S'afig el repositori principal de :simple-materialformkdocs: Material for MkDocs
    com a remot `upstream` del _fork_ clonat.

    ```shellconsole
    jpuigcerver@fp:~/mkdocs-material (main) $ git remote add upstream https://github.com/squidfunk/mkdocs-material.git
    jpuigcerver@fp:~/mkdocs-material (main) $ git remote -v
    origin    https://github.com/joapuiib/mkdocs-material.git (fetch)
    origin    https://github.com/joapuiib/mkdocs-material.git (push)
    upstream  https://github.com/squidfunk/mkdocs-material.git (fetch)
    upstream  https://github.com/squidfunk/mkdocs-material.git (push)
    ```

    Es pot comprovar que `origin` apunta al _fork_ i `upstream` al repositori principal.

Una vegada configurat `upstream`, la sincronització consta de dos passos: incorporar els canvis
del repositori principal a la branca local i publicar-los en el _fork_.

1. Canvia a la branca que vols actualitzar (per exemple, `main`) i incorpora-hi els canvis
    del repositori principal amb [`git pull`][git-pull]:

    ```bash
    git switch main
    git pull upstream main
    ```

2. Publica la branca actualitzada en el teu _fork_:

    ```bash
    git push origin main
    ```

/// html | div.dgp-llista[data-diagrama=escena-kb-2 data-base="0"]

1. __El repositori principal avança.__
    El repositori principal té un _commit_ que no està ni en el _fork_ ni en el local.
2. __`git pull upstream main`.__
    El _commit_ baixa directament del repositori principal, i `main` i `upstream/main` avancen. El
    _fork_ encara no té el canvi.
3. __`git push origin main`.__
    Es publica `main` en el _fork_, i `origin/main` avança.
///

--8<-- "docs/apunts/06_projectes/img/forks/escena_kb_2.html"
/// figure-caption | #figure-sync-terminal : Sincronització d'un _fork_ des de la terminal.

!!! tip "Per a revisar els canvis abans d'incorporar-los, utilitza `git fetch upstream` i, després, `git merge upstream/main`."

??? example "Exemple: Sincronització del _fork_ amb `upstream`"
    S'incorporen els canvis nous del repositori principal a la branca `main` i es publiquen en el _fork_.

    ```shellconsole
    jpuigcerver@fp:~/mkdocs-material (main) $ git switch main
    jpuigcerver@fp:~/mkdocs-material (main) $ git pull upstream main
    jpuigcerver@fp:~/mkdocs-material (main) $ git push origin main
    ```

    Després d'aquests passos, la branca `main` del _fork_ i la del repositori principal
    contenen els mateixos _commits_.

!!! recommend "Evita fer _commits_ sobre la branca `main` del _fork_."
    Per evitar problemes de sincronització, és recomanable no fer _commits_ sobre la branca `main`
    del _fork_, ja que a l'hora d'integrar nous canvis del repositori principal es poden originar
    __conflictes__ i la història no serà __lineal__.

    Per evitar-ho, cal realitzar els canvis en __branques dedicades__ i incorporar-los
    al repositori principal mitjançant _pull requests_.

[git-remote-add]: ../03_remots/remots.md#afegir-un-repositori-remot
[git-pull]: ../03_remots/remots.md#incorporacio-de-canvis-git-pull


### :lucide-git-pull-request: Pull Request
Per a contribuir al repositori principal, es pot crear una
[__sol·licitud d'incorporació de canvis__ o __:lucide-git-pull-request: Pull Request__][pr],
que es presenta en els apunts següents.

[pr]: pull_requests.md
