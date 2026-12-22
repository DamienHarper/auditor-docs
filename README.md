# auditor documentation

Source of the documentation site of the **auditor** ecosystem, a PHP audit-trail library for Doctrine ORM and Eloquent, with its Symfony and Laravel integrations:
**https://damienharper.github.io/auditor-docs/**

| Package | Role | Status | Documentation |
|---|---|---|---|
| [`auditor`](https://github.com/DamienHarper/auditor) | Core library: contracts, models, attributes, histories | [![Latest Stable Version](https://poser.pugx.org/damienharper/auditor/v/stable)](https://packagist.org/packages/damienharper/auditor) [![CI](https://github.com/DamienHarper/auditor/actions/workflows/ci-5.x.yml/badge.svg?branch=master)](https://github.com/DamienHarper/auditor/actions/workflows/ci-5.x.yml) [![Total Downloads](https://poser.pugx.org/damienharper/auditor/downloads)](https://packagist.org/packages/damienharper/auditor) | [Docs](https://damienharper.github.io/auditor-docs/auditor) |
| [`auditor-bundle`](https://github.com/DamienHarper/auditor-bundle) | Symfony integration: configuration, viewer, export, retention | [![Latest Stable Version](https://poser.pugx.org/damienharper/auditor-bundle/v/stable)](https://packagist.org/packages/damienharper/auditor-bundle) [![CI](https://github.com/DamienHarper/auditor-bundle/actions/workflows/ci-8.x.yml/badge.svg?branch=master)](https://github.com/DamienHarper/auditor-bundle/actions/workflows/ci-8.x.yml) [![Total Downloads](https://poser.pugx.org/damienharper/auditor-bundle/downloads)](https://packagist.org/packages/damienharper/auditor-bundle) | [Docs](https://damienharper.github.io/auditor-docs/auditor-bundle) |
| [`auditor-laravel`](https://github.com/DamienHarper/auditor-laravel) | Laravel integration: service provider, Artisan commands, viewer | [![Latest Stable Version](https://poser.pugx.org/damienharper/auditor-laravel/v/stable)](https://packagist.org/packages/damienharper/auditor-laravel) [![CI](https://github.com/DamienHarper/auditor-laravel/actions/workflows/ci-1.x.yml/badge.svg?branch=main)](https://github.com/DamienHarper/auditor-laravel/actions/workflows/ci-1.x.yml) [![Total Downloads](https://poser.pugx.org/damienharper/auditor-laravel/downloads)](https://packagist.org/packages/damienharper/auditor-laravel) | [Docs](https://damienharper.github.io/auditor-docs/auditor-laravel) |
| [`auditor-filament`](https://github.com/DamienHarper/auditor-filament) | Filament plugin of auditor-laravel: viewer in a panel, history of a record | [![Latest Stable Version](https://poser.pugx.org/damienharper/auditor-filament/v/stable)](https://packagist.org/packages/damienharper/auditor-filament) [![CI](https://github.com/DamienHarper/auditor-filament/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DamienHarper/auditor-filament/actions/workflows/ci.yml) [![Total Downloads](https://poser.pugx.org/damienharper/auditor-filament/downloads)](https://packagist.org/packages/damienharper/auditor-filament) | [Docs](https://damienharper.github.io/auditor-docs/auditor-filament) |
| [`auditor-mcp`](https://github.com/DamienHarper/auditor-mcp) | Read-only MCP server of the audit log, for AI assistants | [![Latest Stable Version](https://poser.pugx.org/damienharper/auditor-mcp/v/stable)](https://packagist.org/packages/damienharper/auditor-mcp) [![CI](https://github.com/DamienHarper/auditor-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DamienHarper/auditor-mcp/actions/workflows/ci.yml) [![Total Downloads](https://poser.pugx.org/damienharper/auditor-mcp/downloads)](https://packagist.org/packages/damienharper/auditor-mcp) | [Docs](https://damienharper.github.io/auditor-docs/auditor-mcp) |
| [`auditor-doctrine-provider`](https://github.com/DamienHarper/auditor-doctrine-provider) | Doctrine ORM provider: change detection, storage, reader, schema | [![Latest Stable Version](https://poser.pugx.org/damienharper/auditor-doctrine-provider/v/stable)](https://packagist.org/packages/damienharper/auditor-doctrine-provider) [![CI](https://github.com/DamienHarper/auditor-doctrine-provider/actions/workflows/ci-2.x.yml/badge.svg?branch=main)](https://github.com/DamienHarper/auditor-doctrine-provider/actions/workflows/ci-2.x.yml) [![Total Downloads](https://poser.pugx.org/damienharper/auditor-doctrine-provider/downloads)](https://packagist.org/packages/damienharper/auditor-doctrine-provider) | [Docs](https://damienharper.github.io/auditor-docs/auditor-doctrine-provider) |
| [`auditor-eloquent-provider`](https://github.com/DamienHarper/auditor-eloquent-provider) | Eloquent ORM provider: change detection, storage, reader, schema | [![Latest Stable Version](https://poser.pugx.org/damienharper/auditor-eloquent-provider/v/stable)](https://packagist.org/packages/damienharper/auditor-eloquent-provider) [![CI](https://github.com/DamienHarper/auditor-eloquent-provider/actions/workflows/ci-1.x.yml/badge.svg?branch=main)](https://github.com/DamienHarper/auditor-eloquent-provider/actions/workflows/ci-1.x.yml) [![Total Downloads](https://poser.pugx.org/damienharper/auditor-eloquent-provider/downloads)](https://packagist.org/packages/damienharper/auditor-eloquent-provider) | [Docs](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider) |

## How it works

The site is built with [Astro Starlight](https://starlight.astro.build/) and searched with [Pagefind](https://pagefind.app/), both run at build time: no external search service.

The pages are not written here. Each package keeps its documentation in its own `docs/` folder, and the site reads it from the highest `X.Y.Z` tag of each major version:

- `sources.json` lists the packages and the majors to publish; `sources.lock.json` pins the tags (rewritten by the `publish` workflow).
- A tag pushed in a package triggers the publication (`docs-release` workflow of the package, then `publish.yml` here); an hourly run catches up on anything missed.
- A pull request that changes the `docs/` of a package builds the site with it and checks every link (`check.yml`, called by the `docs-check` workflow of the package).
- `archive/` holds the majors whose tags have no `docs/` folder, `overrides/` fixes published pages without a new tag, `pages/` holds the pages of the site itself (comparisons).

## Contributing

To fix or add a page, open a pull request on the package it belongs to: see [CONTRIBUTING-DOCS.md](CONTRIBUTING-DOCS.md) for the writing rules shared by all the packages. Changes to the site itself (layout, build, search) go here.

Build the site locally (Node 22):

```bash
npm ci
npm run build            # docs of the published tags
DOCS_LOCAL=auditor-laravel=../auditor-laravel/docs npm run dev   # preview a local docs/ folder
```

## License

[MIT](LICENSE)
