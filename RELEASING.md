# Release Guide

Ce document décrit le processus de publication d'une nouvelle version des packages **auditor**,
**auditor-doctrine-provider**, **auditor-eloquent-provider**, **auditor-bundle** et **auditor-laravel**, et comment la
documentation est mise à jour automatiquement.

---

## Vue d'ensemble du pipeline

```mermaid
flowchart TD
    A["auditor\n(tag x.y.z)"]
    B["auditor-doctrine-provider\n(tag x.y.z)"]
    C["auditor-bundle\n(tag x.y.z)"]
    G["auditor-eloquent-provider\n(tag x.y.z)"]
    L["auditor-laravel\n(tag x.y.z)"]

    A --> SA["sync-docs.yml\n(GitHub Actions)"]
    B --> SB["sync-docs.yml\n(GitHub Actions)"]
    C --> SC["sync-docs.yml\n(GitHub Actions)"]
    G --> SG["sync-docs.yml\n(GitHub Actions)"]
    L --> SL["sync-docs.yml\n(GitHub Actions)"]

    SA --> D["auditor-docs (master)"]
    SB --> D
    SC --> D
    SG --> D
    SL --> D

    D --> DA["docs/auditor/\n← doc courante auditor"]
    D --> DB["docs/auditor-doctrine-provider/\n← doc courante doctrine-provider"]
    D --> DC["docs/auditor-bundle/\n← doc courante auditor-bundle"]
    D --> DG["docs/auditor-eloquent-provider/\n← doc courante eloquent-provider"]
    D --> DL["docs/auditor-laravel/\n← doc courante auditor-laravel"]
    D --> DD["[versioned snapshots]"]

    D --> E["deploy.yml\n(GitHub Actions)"]
    E --> F["GitHub Pages\n(production)"]
```

**Tout est automatisé** à partir du moment où un tag est poussé sur l'un des cinq repos.

---

## Prérequis

### Secret GitHub requis

Les workflows `sync-docs.yml` des cinq repos ont besoin d'un **Personal Access Token (PAT)**
pour pouvoir écrire dans ce repo (`auditor-docs`).

1. Créer un PAT sur GitHub : **Settings → Developer settings → Personal access tokens → Fine-grained tokens**
   - Repository : `DamienHarper/auditor-docs`
   - Permissions : `Contents: Read and Write`
2. Ajouter ce token comme secret dans **chacun** des cinq repos :
   - **Settings → Secrets and variables → Actions → New repository secret**
   - Nom : `AUDITOR_DOCS_PAT`
   - Valeur : le token créé ci-dessus

> ⚠️ Sans ce secret, les workflows `sync-docs.yml` échouent silencieusement.

---

## Cas 1 — Release mineure ou patch (ex : 5.1.0, 2.1.0, 8.1.0)

**Aucune action manuelle sur auditor-docs.**

1. Mettre à jour la doc dans `docs/` du repo concerné
2. Pousser le tag :
   ```bash
   git tag 5.1.0
   git push origin 5.1.0
   ```
3. Le workflow `sync-docs.yml` se déclenche automatiquement :
   - Copie `docs/` → `auditor-docs/docs/<plugin>/`
   - Commit + push sur `auditor-docs/master`
4. Le workflow `deploy.yml` d'`auditor-docs` se déclenche automatiquement :
   - Build Astro Starlight
   - Déploiement sur GitHub Pages

**Total : ~3 min, zéro intervention.**

---

## Cas 2 — Release majeure (ex : 6.0.0, 3.0.0, 9.0.0)

**Aucune action manuelle non plus**, le versioning est géré automatiquement.

Quand le tag poussé est d'une majeure plus récente que la doc publiée (`X.0.0`, ou le premier tag `X.y.z` synchronisé
si le run de `X.0.0` a échoué) :

1. Le workflow `sync-docs.yml` détecte le changement de version majeure (la doc publiée est la majeure qui suit la
   dernière version gelée, `1.x` quand aucune ne l'est)
2. Il **gèle automatiquement** la version courante via, ex. pour auditor :
   ```bash
   npm run docusaurus -- docs:version:auditor "5.x"
   ```
   Cela crée `auditor_versioned_docs/version-5.x/` — snapshot immuable. Le site n'utilise plus Docusaurus : le script
   `docusaurus` de `package.json` (`scripts/docusaurus-compat.mjs`) reproduit `docs:version`, pour que les
   workflows `sync-docs.yml` des paquets continuent de marcher sans changement
3. Il remplace ensuite `docs/auditor/` par la nouvelle doc 6.x
4. Un seul commit est pushé sur `auditor-docs` avec tout ça
5. `deploy.yml` reconstruit et déploie

**Le sélecteur de version dans le site est automatiquement mis à jour.**

> [!IMPORTANT]
> **Taguer les versions de maintenance de la majeure précédente avant `X.0.0`.** Une fois `(X-1).x` gelée, un tag
> `(X-1).y.z` n'est plus synchronisé (le workflow le saute pour ne pas écraser la doc de la nouvelle majeure) : sa
> doc n'arrive sur le site qu'en éditant `*_versioned_docs/version-(X-1).x/` à la main. Exemple : provider `1.4.0`
> puis bundle `7.3.0`, avant `auditor 5.0.0` → provider `2.0.0` → bundle `8.0.0`.

Le workflow refuse ou saute aussi :

- un tag qui n'est pas `X.Y.Z` (lancement manuel avec `2.0.0-rc1`, par exemple) : échec ;
- un tag qui n'est pas le plus haut de sa majeure (`1.3.2` après `1.4.0`, branche de maintenance) : sauté, la doc
  publiée reste celle du tag le plus récent ;
- un tag qui saute une majeure (`3.0.0` alors que la doc publiée est `1.x`) : échec, il faut geler et étiqueter à
  la main ;
- un fichier `*_versions.json` illisible : échec.

S'il ne peut pas pousser parce qu'un autre package a poussé entre-temps, il rebase et réessaie ; si un autre run du
même package a gelé une version entre-temps, il échoue : le relancer.

---

## Processus de release étape par étape

### Pour `auditor`

```bash
# 1. S'assurer que docs/ est à jour dans le repo auditor
cd /path/to/auditor

# 2. Créer et pousser le tag
git tag 5.0.0           # ou 5.1.0 pour un patch/minor
git push origin 5.0.0

# C'est tout. Surveiller le workflow sur :
# https://github.com/DamienHarper/auditor/actions
```

### Pour `auditor-doctrine-provider`

```bash
cd /path/to/auditor-doctrine-provider

git tag 2.0.0
git push origin 2.0.0

# Surveiller :
# https://github.com/DamienHarper/auditor-doctrine-provider/actions
```

### Pour `auditor-eloquent-provider`

```bash
cd /path/to/auditor-eloquent-provider

git tag 1.0.0
git push origin 1.0.0

# Surveiller :
# https://github.com/DamienHarper/auditor-eloquent-provider/actions
```

> [!NOTE]
> `auditor-eloquent-provider_versions.json` est vide : aucune version gelée, la doc courante est étiquetée `1.x`.
> Le premier tag `2.0.0` gèlera `1.x`.

### Pour `auditor-bundle`

```bash
cd /path/to/auditor-bundle

git tag 8.0.0
git push origin 8.0.0

# Surveiller :
# https://github.com/DamienHarper/auditor-bundle/actions
```

### Pour `auditor-laravel`

À taguer en dernier : il dépend du core et du provider Eloquent publiés sur Packagist.

```bash
cd /path/to/auditor-laravel

git tag 1.0.0
git push origin 1.0.0

# Surveiller :
# https://github.com/DamienHarper/auditor-laravel/actions
```

> [!NOTE]
> `auditor-laravel_versions.json` est vide : aucune version gelée, la doc courante est étiquetée `1.x`.
> Le premier tag `2.0.0` gèlera `1.x`.

### Vérifier le déploiement

```
https://github.com/DamienHarper/auditor-docs/actions
→ workflow "Deploy to GitHub Pages"
→ https://damienharper.github.io/auditor-docs/
```

---

## Cas exceptionnels (intervention manuelle)

### Corriger la doc sans faire de release

Si tu dois corriger une faute ou améliorer la doc sans pousser de nouvelle version :

```bash
cd /path/to/auditor-docs

# Modifier directement docs/auditor/, docs/auditor-doctrine-provider/, docs/auditor-eloquent-provider/,
# docs/auditor-bundle/ ou docs/auditor-laravel/ (ou les versioned_docs pour une ancienne version)

git add -A
git commit -m "docs: fix typo in querying page"
git push
# → deploy.yml se déclenche automatiquement
```

### Modifier le thème / la configuration du site

Le site est construit avec [Astro Starlight](https://starlight.astro.build) (Node ≥ 22.12) :

```bash
cd /path/to/auditor-docs
npm ci
npm run dev        # http://localhost:4000/auditor-docs
npm run build      # site statique dans dist/ (index de recherche Pagefind compris)
npm run preview    # sert dist/

# Modifier src/styles/theme.css, src/pages/index.astro, src/components/*.astro, astro.config.mjs…

git add -A
git commit -m "style: update hero dark mode"
git push
# → deploy.yml se déclenche automatiquement
```

### Corriger une ancienne version de la doc

Les snapshots gelés sont dans `auditor_versioned_docs/`,
`auditor-doctrine-provider_versioned_docs/` et `auditor-bundle_versioned_docs/`.

```bash
# Exemple : corriger la doc auditor 4.x
vim auditor_versioned_docs/version-4.x/installation.md

git add -A
git commit -m "docs(4.x): fix installation instructions"
git push
```

---

## Architecture des dossiers

```
auditor-docs/
├── docs/
│   ├── auditor/                          ← doc COURANTE auditor (en développement)
│   ├── auditor-doctrine-provider/        ← doc COURANTE doctrine-provider (en développement)
│   ├── auditor-eloquent-provider/        ← doc COURANTE eloquent-provider (en développement)
│   ├── auditor-bundle/                   ← doc COURANTE auditor-bundle (en développement)
│   └── auditor-laravel/                  ← doc COURANTE auditor-laravel (en développement)
│
├── auditor_versioned_docs/
│   └── version-4.x/                      ← snapshot GELÉ de auditor 4.x
│
├── auditor-doctrine-provider_versioned_docs/
│   └── version-1.x/                      ← snapshot GELÉ de auditor-doctrine-provider 1.x
│
├── auditor-bundle_versioned_docs/
│   └── version-7.x/                      ← snapshot GELÉ de auditor-bundle 7.x
│
├── auditor_versions.json                  ← liste des versions gelées de auditor
├── auditor-doctrine-provider_versions.json ← liste des versions gelées de doctrine-provider
├── auditor-eloquent-provider_versions.json ← liste des versions gelées de eloquent-provider (vide)
├── auditor-bundle_versions.json           ← liste des versions gelées de auditor-bundle
├── auditor-laravel_versions.json          ← liste des versions gelées de auditor-laravel (vide)
│
├── sidebars-*.cjs                         ← barre latérale de la doc courante de chaque paquet
├── scripts/
│   ├── prepare-content.mjs                ← docs/ et *_versioned_docs/ → src/content/docs/ (généré, ignoré par git)
│   └── docusaurus-compat.mjs              ← `npm run docusaurus -- docs:version:<paquet> <N.x>` (gel d'une majeure)
├── src/
│   ├── styles/theme.css                   ← thème global
│   ├── pages/index.astro                  ← page d'accueil
│   ├── pages/*.ts                         ← jumeaux Markdown (.md), llms.txt et llms-full.txt
│   ├── components/                        ← en-tête, barre latérale (paquet, version), titre de page, bandeau
│   └── routeData.ts                       ← barre latérale, titres, liens pour les agents, par page
│
├── astro.config.mjs                       ← configuration Astro / Starlight, redirections
└── .github/workflows/
    └── deploy.yml                         ← build + déploiement GitHub Pages (on: push master)
```

---

## Checklist de release

### Release mineure / patch

- [ ] Doc à jour dans `docs/` du repo concerné
- [ ] Tag poussé (`git tag X.Y.Z && git push origin X.Y.Z`)
- [ ] Workflow `sync-docs` ✅ (GitHub Actions)
- [ ] Workflow `deploy` ✅ (GitHub Actions)

### Release majeure (X.0.0)

- [ ] Doc de la **nouvelle** version dans `docs/` du repo concerné
- [ ] Tag `X.0.0` poussé
- [ ] Vérifier que le snapshot de l'ancienne version est bien créé dans `*_versioned_docs/`
- [ ] Vérifier que `*_versions.json` est mis à jour
- [ ] Vérifier le sélecteur de version sur le site déployé
