---
template: document.html
title: "Reflog"
icon: material/book-open-variant
alias: reflog
comments: true
tags:
    - git reflog
---

## Recuperar _commits_ perduts (`git reflog`)
Quan s'executen ordres com `git reset --hard` o `git rebase`, alguns _commits_ deixen de ser
accessibles des de les branques i desapareixen de la sortida de `git log`. No obstant això,
els _commits_ no s'eliminen immediatament: Git guarda un registre local de tots els moviments
de `HEAD` i de les branques, anomenat __reflog__ (_reference log_).

Gràcies al __reflog__ és possible tornar a un estat anterior del repositori, per exemple,
després d'haver executat un `git reset --hard` per equivocació.

!!! note "El __reflog__ és local i temporal."
    No es publica en el repositori remot i, per defecte, les entrades s'eliminen passats uns 90 dies.

La sintaxi és:

```bash
git reflog [show] [<referència>]
```

- `[<referència>]`: (opcional) referència de la qual es vol consultar el registre,
    com ara una branca (`main`). Si s'omet, es mostra el registre de `HEAD`.

!!! docs "Documentació oficial: [:octicons-link-external-16: `git reflog`](https://git-scm.com/docs/git-reflog) – :simple-git: Git"

Cada entrada del registre té la forma `HEAD@{n}`, on `n` indica quantes accions enrere
es trobava `HEAD` en aquell moment. Aquesta referència es pot utilitzar en qualsevol ordre
que accepte un _commit_, com `git reset`, `git checkout` o `git branch`.

??? example "Exemple: Recuperar _commits_ després d'un `reset --hard`"
    El repositori té tres _commits_ i, per equivocació, s'eliminen els dos últims.

    ```shellconsole
    jpuigcerver@fp:~/git_reflog (main) $ git lga
    * 348d5ee - (0 seconds ago) Canvi C - Joan Puigcerver (HEAD -> main)
    * 4f61eca - (0 seconds ago) Canvi A - Joan Puigcerver
    * c73703f - (0 seconds ago) Commit inicial - Joan Puigcerver
    jpuigcerver@fp:~/git_reflog (main) $ git reset --hard HEAD~2
    HEAD is now at c73703f Commit inicial
    ```

    Els _commits_ __Canvi A__ i __Canvi C__ ja no apareixen en la història de la branca,
    però continuen en el registre.

    ```shellconsole
    jpuigcerver@fp:~/git_reflog (main) $ git reflog
    c73703f (HEAD -> main) HEAD@{0}: reset: moving to HEAD~2
    348d5ee HEAD@{1}: commit: Canvi C
    4f61eca HEAD@{2}: commit: Canvi A
    c73703f (HEAD -> main) HEAD@{3}: commit (initial): Commit inicial
    ```

    Per a recuperar l'estat anterior, es mou la branca a l'entrada `HEAD@{1}`.

    ```shellconsole
    jpuigcerver@fp:~/git_reflog (main) $ git reset --hard HEAD@{1}
    HEAD is now at 348d5ee Canvi C
    ```

    Tots els _commits_ estan de nou en la branca `main`.

!!! tip "Si no vols moure la branca, crea'n una de nova en el _commit_ recuperat."
    Per exemple, `git branch recuperada HEAD@{1}` crea la branca `recuperada` sense modificar `main`.

## Bibliografia
- [:octicons-link-external-16: Capítol 10.7 – Maintenance and Data Recovery](https://git-scm.com/book/en/v2/Git-Internals-Maintenance-and-Data-Recovery) – [:simple-git: Pro Git Book](https://git-scm.com/book/en/v2)
- [:octicons-link-external-16: `git reflog`](https://git-scm.com/docs/git-reflog) – :simple-git: Git
