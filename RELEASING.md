# Release Guide

Ce guide décrit comment la documentation des paquets arrive sur le site
https://damienharper.github.io/auditor-docs.

---

## Vue d'ensemble

Le site **lit** la doc dans les dépôts des paquets : aucun paquet n'écrit dans auditor-docs.

```
Paquet (auditor, auditor-bundle, …)              auditor-docs
───────────────────────────────────              ─────────────────────────────────────────────
git push origin X.Y.Z
  └─ docs-release.yml ── repository_dispatch ──▶ publish.yml
                                                   ├─ resolve : plus haut tag X.Y.Z de chaque
                                                   │  majeure → sources.lock.json (commité)
                                                   ├─ build : docs/ de chaque tag + site Astro
                                                   │  Starlight, recherche Pagefind, liens vérifiés
                                                   └─ deploy : GitHub Pages (mode « GitHub Actions »)

PR qui touche docs/
  └─ docs-check.yml ── appelle check.yml ───────▶ build du site avec le docs/ de la PR,
                                                   liens vérifiés, site joint au run (artefact)
```

`publish.yml` tourne aussi toutes les heures : si aucun tag n'a changé, il s'arrête en quelques secondes (filet de
sécurité si un déclenchement a été perdu).

### Les fichiers

| Fichier | Rôle |
|---|---|
| `sources.json` | Les paquets : dépôt, libellés, première majeure lue dans les tags (`since`), majeures archivées |
| `sources.lock.json` | Tag et commit de chaque majeure. Écrit par `npm run sources:update` et par `publish.yml` |
| `archive/<paquet>/<N>.x/` | Majeures dont les tags n'ont pas de `docs/` (auditor 3.x, auditor-bundle 6.x) |
| `overrides/<paquet>/<N>.x/` | Fichiers qui remplacent ceux d'un tag (corrections d'une ancienne majeure sans nouveau tag) |
| `docs/sidebar.json` (dans le paquet) | Barre latérale de la majeure, livrée avec ses pages : prioritaire sur `sidebars/` |
| `docs/redirects.json` (dans le paquet) | Pages déplacées par la majeure : `{"ancienne/page": "nouvelle/page"}`, ou un chemin du site (`"/auditor-doctrine-provider/commands"`) pour une page partie dans un autre paquet |
| `sidebars/<paquet>.json` | Barre latérale de la dernière majeure quand son tag n'a pas de `docs/sidebar.json` ; `sidebars/<paquet>/<N>.x.json` pour une ancienne majeure qui a la sienne |
| `CONTRIBUTING-DOCS.md` | Règles de rédaction communes aux paquets (plan, front matter, liens) |

---

## Prérequis

- **Pages** : Settings → Pages → Build and deployment → Source = **GitHub Actions**.
- **Secret `AUDITOR_DOCS_PAT`** dans chaque dépôt de paquet : un token qui peut déclencher `repository_dispatch` sur
  auditor-docs (fine-grained : *Contents: Read and write* sur auditor-docs). C'est le secret déjà utilisé par les
  anciens `sync-docs.yml`. Sans lui, le site est quand même mis à jour par le passage horaire.

---

## Release mineure ou patch (ex : 5.2.0)

```bash
# docs/ à jour dans le dépôt du paquet, puis :
git tag 5.2.0 && git push origin 5.2.0
```

`docs-release.yml` déclenche `publish.yml` : le verrou passe de `5.1.0` à `5.2.0` pour la majeure 5.x, le site est
reconstruit et publié (~3 min).

Un tag de maintenance d'une ancienne majeure (ex : `7.3.2` après `8.0.0`) met à jour `/auditor-bundle/7.x/` de la
même façon.

## Release majeure (ex : 9.0.0)

Rien à faire de plus : au tag `9.0.0`, la majeure 9.x devient celle servie sans préfixe et 8.x passe sous
`/auditor-bundle/8.x/` (bandeau « ancienne version », `noindex`, hors de la recherche).

À vérifier :
- la barre latérale : `sidebars/<paquet>.json` décrit la dernière majeure. Si la nouvelle majeure change les pages,
  copier d'abord l'ancienne barre dans `sidebars/<paquet>/8.x.json`, puis adapter `sidebars/<paquet>.json`. Une
  page absente d'une majeure disparaît de sa barre ; une page absente de la barre reste accessible, mais non listée ;
- les liens : `publish.yml` échoue sur un lien interne cassé (le site en ligne reste alors le précédent).

---

## Cas particuliers

### Corriger une ancienne majeure sans nouveau tag

Déposer le fichier corrigé dans `overrides/<paquet>/<N>.x/` (même chemin que dans `docs/`), puis pousser sur
`master`. Exemple : `overrides/auditor/4.x/commands/index.md`.

### Ajouter un paquet

1. Une entrée dans `sources.json`, à sa place dans l'ordre du site.
2. Sa barre latérale dans `sidebars/<paquet>.json`.
3. `npm run sources:update`, puis commit de `sources.json`, `sources.lock.json` et de la barre latérale.
4. Dans le dépôt du paquet : `docs-release.yml`, `docs-check.yml` et le secret `AUDITOR_DOCS_PAT`.

### Republier à la main

Actions → Publish → Run workflow.

### Modifier le site

```bash
npm ci
npm run dev          # http://localhost:4000/auditor-docs (récupère les docs des tags du verrou au premier lancement)
npm run build        # site statique dans dist/ (index de recherche Pagefind compris)
npm run check-links  # liens internes et ancres de dist/
npm run preview      # sert dist/

npm run sources:update                                    # relit les tags et met à jour sources.lock.json
DOCS_LOCAL=auditor-bundle=../auditor-bundle/docs npm run dev   # la doc d'un dépôt local à la place de sa dernière majeure
                                                                # (plusieurs : DOCS_LOCAL=auditor=../auditor/docs,auditor-bundle=../auditor-bundle/docs)
DOCS_NEXT=1 npm run build                                       # dernière majeure de chaque paquet lue sur sa branche par défaut (comme docs-check)
```

Pousser sur `master` publie le site.

---

## Architecture

```
auditor-docs/
├── sources.json, sources.lock.json   ← paquets et tags lus
├── archive/, overrides/, sidebars/   ← voir « Les fichiers »
├── scripts/
│   ├── resolve-sources.mjs           ← tags → sources.lock.json
│   ├── fetch-sources.mjs             ← docs/ de chaque tag → .sources/ (ignoré par git)
│   ├── prepare-content.mjs           ← .sources/, archive/, overrides/ → src/content/docs/ (généré, ignoré par git)
│   └── check-links.mjs               ← liens et ancres du site construit
├── src/
│   ├── styles/theme.css              ← thème global
│   ├── pages/index.astro             ← page d'accueil
│   ├── pages/*.ts                    ← jumeaux Markdown (.md), llms.txt et llms-full.txt
│   ├── components/                   ← en-tête, barre latérale (paquet, version), titre de page, bandeau
│   ├── remark/                       ← émojis des docs dessinés en icônes
│   └── routeData.ts                  ← barre latérale, titres, liens pour les agents, par page
├── astro.config.mjs                  ← configuration Astro / Starlight, redirections
└── .github/workflows/
    ├── publish.yml                   ← resolve + build + déploiement GitHub Pages
    └── check.yml                     ← build de contrôle (PR d'auditor-docs, appelé par les PR des paquets)
```
