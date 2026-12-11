---
title: "Installation"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/getting-started/installation
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/getting-started/installation.md
---
# Installation

> **Install auditor-eloquent-provider using Composer**

This guide covers the installation of the auditor-eloquent-provider library.

## 📋 Requirements

### Version 1.x (Current)

| Requirement              | Version  |
|--------------------------|----------|
| PHP                      | >= 8.4   |
| illuminate/database      | 11 to 13 |
| illuminate/events        | >= 11.0  |
| illuminate/container     | >= 11.0  |
| symfony/event-dispatcher | >= 8.1   |
| damienharper/auditor     | >= 5.1   |

## 📦 Install via Composer

Open a terminal in your project directory and run:

```bash
composer require damienharper/auditor-eloquent-provider
```

This will install the latest stable version along with its dependencies, including the `damienharper/auditor` core library.

### Installing a Specific Version

```bash
# Install the latest 1.x version
composer require damienharper/auditor-eloquent-provider:^1.0
```

## 🔧 Standalone Usage (without Laravel)

The provider can be used without Laravel via the Illuminate Database `Capsule` manager:

```bash
composer require illuminate/database illuminate/events
```

See the [Quick Start Guide](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/getting-started/quick-start.md) for a complete standalone setup example.

## 🌐 Laravel Integration

When using Laravel, the `illuminate/database` package is already part of the framework. Simply install the provider:

```bash
composer require damienharper/auditor-eloquent-provider
```

> [!IMPORTANT]
> A Laravel application needs **Laravel 13**: `damienharper/auditor` 5 requires Symfony 8.1 components
> (`symfony/uid`, `symfony/event-dispatcher`), while Laravel 11 and 12 pin Symfony 7.
> Illuminate Database 11 and 12 remain supported for standalone use.

> [!NOTE]
> Manual service registration is required — there is no auto-discovered service provider at this time.

## 📚 Dependencies

The library automatically installs the following dependencies:

| Package                        | Purpose                             |
|--------------------------------|-------------------------------------|
| `damienharper/auditor`         | Core audit-log engine               |
| `illuminate/database`          | Eloquent ORM and query builder      |
| `illuminate/events`            | Eloquent model event dispatcher     |
| `illuminate/container`         | IoC container for Eloquent boot     |
| `symfony/event-dispatcher`     | LifecycleEvent dispatching          |
| `symfony/options-resolver`     | Configuration option handling       |

---

## Next Steps

- 🚀 [Quick Start Guide](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/getting-started/quick-start.md) - Set up auditing in your project
- ⚙️ [Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration.md) - Configure auditor for your needs
- 🗄️ [EloquentProvider](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent.md) - Learn about the provider
