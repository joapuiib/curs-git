---
template: document.html
title: "Exercici: Git avançat"
icon: material/pencil-outline
alias: avancat-exercici
---

## Objectius
Aquest exercici permet practicar les ordres avançades de Git. En acabar, has de saber:

- Aplicar els mètodes per a modificar la història del repositori.
- Modificar l'últim _commit_, tant els canvis com el missatge.
- Fusionar una branca en un sol _commit_.
- Copiar _commits_ d'una branca a una altra.


## Lliurament
No es requereix el lliurament d'aquest exercici per a la certificació del curs.


## Exercici
L'exercici parteix del repositori inicial següent:

```shellconsole
--8<-- "docs/files/avancat/stdout/exercici/estructura_inicial.txt"
```

??? prep "Preparació del repositori inicial"
    Pots executar l'_script_ següent per a obtindre el repositori inicial:

    !load_file "avancat/stdout/exercici/setup_exercici_avancat.sh"

    !!! danger "Crea el nou repositori __en una carpeta independent__ per evitar problemes amb els exemples i exercicis anteriors."

Pots fer aquest exercici en el teu ordinador o en el __simulador de Git__ d'aquesta pàgina,
una terminal que s'executa en el navegador. Després de cada ordre, el simulador comprova
l'estat del repositori `~/git_avancat_exericici` i marca els passos que ja has completat.

<div class="gitsim" data-id="avancat" data-repo="~/git_avancat_exericici" data-files="~/setup_exercici_avancat.sh=../../../files/avancat/stdout/exercici/setup_exercici_avancat.sh" data-title="Exercici: Git avançat"></div>

!!! tip "En el simulador, l'_script_ de preparació ja és en la carpeta personal: executa'l amb `bash setup_exercici_avancat.sh`."

!!! warning "El simulador només admet les ordres de Git més habituals i guarda els fitxers en el navegador."

1. Prepara el repositori inicial `git_avancat_exericici` amb l'_script_ de preparació. <i data-check="branch('canvi/A') && merges('canvis') === 3"></i>


### Tasca 1
1. Utilitza les ordres avançades de Git per a modificar la història del repositori
    perquè quede com es mostra a continuació. <i data-check="!isMerge('canvi/B') && !isMerge('canvi/C') && !isMerge('canvis') && message('canvi/B') === 'Canvi B' && message('canvi/C') === 'Canvi C' && message('canvis') === 'Canvis' && commits('main') === 1"></i>

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_reset.txt"
    ```

### Tasca 2
1. Canvia el missatge del _commit_ __`canviA`__ per __`Canvi A`__. <i data-check="message('canvi/A') === 'Canvi A' && commits('canvi/A') === 2"></i>

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_amend.txt"
    ```

### Tasca 3
1. Copia els continguts dels _commits_ __`Canvi A`__, __`Canvi B`__ i __`Canvi C`__ a la branca `canvis`. <i data-check="message('canvis') === 'Canvi C' && message('canvis~1') === 'Canvi B' && message('canvis~2') === 'Canvi A' && message('canvis~3') === 'Canvis' && merges('canvis') === 0"></i>

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_cherrypick.txt"
    ```

1. Elimina les branques `canvi/A`, `canvi/B` i `canvi/C`. <i data-check="!branch('canvi/A') && !branch('canvi/B') && !branch('canvi/C')"></i>

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_cherrypick_eliminar_branques.txt"
    ```

### Tasca 4
1. Fusiona la branca `canvis` en la branca `main` amb un sol _commit_. <i data-check="commits('main') === 2 && !isMerge('main') && blob('main', 'README.md') === blob('canvis', 'README.md')"></i>
1. Crea en aquest _commit_ una etiqueta anotada amb el nom `GitAvançat` i el missatge següent: <i data-check="same('GitAvançat', 'main') && tagMessage('GitAvançat').startsWith('Estat final')"></i>

    ```text
    Estat final després de l'exercici de Git avançat
    ```

    ```shellconsole
    --8<-- "docs/files/avancat/stdout/exercici/estructura_squash.txt"
    ```

Finalment, també pots eliminar la branca `canvis`.

```shellconsole
--8<-- "docs/files/avancat/stdout/exercici/estructura_squash_eliminar_branques.txt"
```
