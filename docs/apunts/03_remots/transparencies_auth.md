---
template: slides.html
title: "Transparències: Mètodes d'autenticació a GitHub"
icon: lucide/presentation
alias: auth-slides
---

<div class="slide-header-logos">
{% include "img/ministeri.svg" %}
{% include "img/fse.svg" %}
{% include "img/conselleria.svg" %}
{% include "img/fpcv_cefire.svg" %}
</div>

<style>
.slide-header-logos {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 1rem;
    margin-bottom: 2rem;
}

.slide-header-logos svg,
.slide-header-logos img {
    max-height: 2.5rem;
}
</style>

# Mètodes d'autenticació a GitHub

#### Introducció a Git i GitHub Actions

---

## Repositori remot

![Estructura d'un repositori local i remot](../01_introduccio/img/components.light.png){ .r-stretch }

---

## Desenvolupament distribuït

![Repositori remot vinculat a diversos repositoris locals](img/multiple_local_repo.light.png){ .r-stretch }

---

## Mètodes d'autenticació a GitHub

- :simple-github: __GitHub CLI__ (recomanat), amb HTTPS o SSH
- Manualment:
    - (_SSH_) Clau SSH
    - (_HTTPS_) Personal Access Token (PAT)
- ~~Nom d'usuari i contrasenya (2021)~~

---

## :simple-github: GitHub CLI

```bash
gh auth login
```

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

---

## Gestió de la sessió

```bash
gh auth status   # Compte i protocol actius
gh auth logout   # Imprescindible en ordinadors compartits
```

---

## Clau SSH

1. Generar la clau SSH localment

    ```bash
    ssh-keygen -t ed25519 -C "correu@example.com"
    ```

2. Afegir la clau a GitHub

3. Comprovar l'autenticació

    ```bash
    ssh -T git@github.com
    ```

---

## Token d'accés personal (PAT)

Es genera des de Settings > Developer settings > Personal access tokens

- Classic
- Fine-grained

```bash
git config --global credential.helper store
```
