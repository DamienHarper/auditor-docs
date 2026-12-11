---
title: "auditor-laravel"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/index.md
---
# auditor-laravel

> **Laravel integration for the auditor library**

[![auditor-laravel 1.x CI](https://github.com/DamienHarper/auditor-laravel/actions/workflows/ci-1.x.yml/badge.svg)](https://github.com/DamienHarper/auditor-laravel/actions/workflows/ci-1.x.yml)
[![Latest Stable Version](https://poser.pugx.org/damienharper/auditor-laravel/v/stable)](https://packagist.org/packages/damienharper/auditor-laravel)
[![License](https://poser.pugx.org/damienharper/auditor-laravel/license)](https://packagist.org/packages/damienharper/auditor-laravel)
[![Total Downloads](https://poser.pugx.org/damienharper/auditor-laravel/downloads)](https://packagist.org/packages/damienharper/auditor-laravel)

## What is auditor-laravel?

**auditor-laravel** integrates the [auditor](https://github.com/DamienHarper/auditor) library into Laravel applications. It provides automatic service wiring, a web interface for browsing audits, and seamless integration with Laravel's authentication and authorization systems.

### ✨ Key Features

- 🔌 **Automatic wiring** - Services are automatically configured via `AuditorServiceProvider`
- 🔒 **Auth integration** - Uses `Auth::user()` and `Gate::allows()` for user tracking and access control
- 🌐 **Built-in viewer** - Blade pages to browse audit logs at `/audit`, actions told as phrases in 9 languages, guarded by the `viewAudit` gate
- 📤 **Export** - Stream audit entries as NDJSON, JSON or CSV (`/audit/export`, or `php artisan audit:export`)
- 🕵️ **Access log** - Tell who read or exported the audit: one log line per viewer or export request, without filter values (opt-in `viewer.access_log`)
- ⚙️ **PHP configuration** - Simple configuration via `config/auditor.php`
- 🧭 **Blame context** - Artisan commands, and the user who dispatched a queued job, are blamed for their changes
- 📦 **Extra Data** - Attach custom contextual data to audit entries via a callable provider or `Event::listen()`
- 🏷️ **Readable diffs** - `#[DiffLabel]` resolvers built by the container store labels next to the values
- 📜 **Histories** - `$post->auditHistory()` reads a model with the models attached to it, `lastAuditChange()` who changed a field last, `<x-auditor::history>` shows it in your own pages
- 🧪 **Test assertions** - `assertAuditCount()` and `assertAuditFieldChanged()` in the tests of your application

## 🏗️ Architecture Overview

The package bridges auditor with Laravel:

```mermaid
flowchart TB
    subgraph LARAVEL["Laravel Application"]
        direction TB
    end

    subgraph PACKAGE["auditor-laravel"]
        direction TB

        subgraph INTEGRATION["Laravel Integration"]
            direction LR
            UP["UserProvider<br>(Auth::user())"]
            RC["RoleChecker<br>(Gate::allows())"]
        end

        subgraph VIEWER["Viewer"]
            VC["ViewerController + Blade views<br>HistoryPhraser (phrases)"]
        end

        subgraph COMMANDS["Artisan Commands"]
            CMD["audit:schema:update<br>audit:clean<br>audit:export<br>audit:snapshot<br>audit:roots:rebuild<br>audit:cache:clear<br>auditor:install<br>auditor:cache / auditor:clear"]
        end
    end

    subgraph AUDITOR["auditor"]
        AUD["Core audit library<br>(See auditor documentation)"]
    end

    LARAVEL --> PACKAGE
    PACKAGE --> AUDITOR
```

### 📦 What the Package Provides

| Component             | Service binding                                                  | Description                              |
|-----------------------|------------------------------------------------------------------|------------------------------------------|
| `AuditorServiceProvider` | (auto-discovered)                                             | Main wiring — registers all services     |
| `UserProvider`        | `DH\AuditorLaravel\User\UserProvider`                            | Gets current user from `Auth::user()`    |
| `RoleChecker`         | `DH\AuditorLaravel\Security\RoleChecker`                         | Checks access via `Gate::allows()`       |
| `Auditor` facade      | `DH\AuditorLaravel\Facades\Auditor`                              | Static access to the `Reader` service    |
| `HasAuditHistory`     | `DH\AuditorLaravel\Concerns\HasAuditHistory`                     | Model trait: history and last changes    |
| `InteractsWithAudits` | `DH\AuditorLaravel\Testing\InteractsWithAudits`                  | Test trait: assertions on audit entries  |
| `ViewerController`    | (internal)                                                       | Pages of the viewer (`viewAudit` gate)   |
| `HistoryPhraser`      | `DH\AuditorLaravel\History\HistoryPhraser`                       | Tells an action as a phrase              |
| `AuditViewerUrlGenerator` | `DH\AuditorLaravel\Viewer\AuditViewerUrlGenerator`           | URLs of the viewer pages                 |
| `ClearActivityCacheCommand` | (internal)                                                 | `audit:cache:clear` Artisan command      |
| `UpdateSchemaCommand` | (internal)                                                       | `audit:schema:update` Artisan command    |
| `CleanAuditLogsCommand` | (internal)                                                     | `audit:clean` Artisan command            |
| `ExportAuditLogsCommand`, `SnapshotCommand`, `RebuildRootsCommand` | (internal)             | `audit:export`, `audit:snapshot`, `audit:roots:rebuild` |
| `ModelDiscovery`      | `DH\AuditorLaravel\Discovery\ModelDiscovery`                     | Finds the `#[Auditable]` models          |
| `InstallCommand`      | (internal)                                                       | `auditor:install` Artisan command        |
| `CacheModelsCommand`, `ClearModelsCommand` | (internal)                                  | `auditor:cache`, `auditor:clear` (run by `optimize`, `optimize:clear`) |

## 📋 Version Compatibility

| Version | Status                | Requirements                                              |
|:--------|:----------------------|:----------------------------------------------------------|
| 1.x     | Active development 🚀 | PHP >= 8.4, Laravel 13, auditor >= 5.1                    |

## 🚀 Quick Links

- 📥 [Installation Guide](https://damienharper.github.io/auditor-docs/auditor-laravel/getting-started/installation.md)
- 🏁 [Quick Start](https://damienharper.github.io/auditor-docs/auditor-laravel/getting-started/quick-start.md)
- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md)
- 🔧 [Customization](https://damienharper.github.io/auditor-docs/auditor-laravel/customization.md)
- 📜 [Histories](https://damienharper.github.io/auditor-docs/auditor-laravel/histories.md)
- 🧪 [Testing](https://damienharper.github.io/auditor-docs/auditor-laravel/testing.md)
- 🧹 [Retention](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/retention.md)
- 📸 [Snapshots](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/snapshots.md)
- 📤 [Export](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/export.md)
- 👁️ [Audit Viewer](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md)

## 🔗 Related Projects

- **[auditor](https://github.com/DamienHarper/auditor)** - The core audit library (required)
- **[auditor-eloquent-provider](https://github.com/DamienHarper/auditor-eloquent-provider)** - The Eloquent ORM provider (required)
- **[auditor-bundle](https://github.com/DamienHarper/auditor-bundle)** - Symfony integration

## 📜 License

This package is released under the [MIT License](https://opensource.org/licenses/MIT).
