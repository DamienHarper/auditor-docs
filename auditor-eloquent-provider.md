---
title: "auditor-eloquent-provider"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/index.md
---
# auditor-eloquent-provider

> **Eloquent ORM provider for the auditor audit-log library**

[![Latest Stable Version](https://poser.pugx.org/damienharper/auditor-eloquent-provider/v/stable)](https://packagist.org/packages/damienharper/auditor-eloquent-provider)
[![License](https://poser.pugx.org/damienharper/auditor-eloquent-provider/license)](https://packagist.org/packages/damienharper/auditor-eloquent-provider)
[![Total Downloads](https://poser.pugx.org/damienharper/auditor-eloquent-provider/downloads)](https://packagist.org/packages/damienharper/auditor-eloquent-provider)

## What is auditor-eloquent-provider?

**auditor-eloquent-provider** is the Eloquent ORM provider for the [auditor](https://github.com/DamienHarper/auditor) library. It brings automatic audit-logging to any application using [Illuminate Database](https://github.com/illuminate/database) (Laravel or standalone), tracking inserts, updates, deletes, and many-to-many relationship changes on your Eloquent models.

### Key Features

- 📝 **Automatic change tracking** - Captures inserts, updates, and deletes automatically via Eloquent model events
- 🔗 **Relationship tracking** - Records many-to-many associations and dissociations
- 👤 **User attribution** - Records who made the changes, the user impersonating them, their IP address and the blame context
- 🙈 **Masked fields** - Records the change of a sensitive field without its values (`#[Mask]`)
- 🌳 **Audit roots** - Gathers the entries of related models in the history of a root model (`#[AuditRoot]`)
- 🔒 **Transactional integrity** - Audit entries are inserted within the same database transaction
- 🎯 **Flexible configuration** - Choose which models and fields to audit via PHP attributes or code
- 🔐 **Security controls** - Define who can view audit logs
- 🗄️ **Multi-database support** - Store audits in a separate database if needed
- 🌐 **Framework-agnostic** - Works with Laravel or standalone Illuminate Database (Capsule)

## Architecture Overview

The provider is built on top of the auditor core architecture:

1. **AuditingService** - Hooks into Eloquent model events to detect changes
2. **StorageService** - Persists audit entries to the database via a raw PDO insert

```mermaid
flowchart TD
    APP["Your Application"] --> AUDITOR

    subgraph AUDITOR["AUDITOR"]
        direction TB

        subgraph CONFIG["Configuration"]
            direction LR
            enabled
            timezone
            userProvider
            securityProvider
            roleChecker
        end

        subgraph PROVIDER["EloquentProvider"]
            direction TB

            subgraph AUDITING["AuditingService(s)"]
                CONN_A["Connection A
                (source data)"]
            end

            subgraph STORAGE["StorageService(s)"]
                CONN_X["Connection X
                (audit storage)"]
            end

            AUDITING --> TP
            STORAGE --> TP

            TP["TransactionProcessor
            Track inserts, updates, deletes, relations
            Build payload (diffs, blame, extra_data = null)"]
        end

        subgraph EVENTS["EventDispatcher"]
            direction TB
            TP --> LE

            LE["LifecycleEvent
            payload (diffs, blame, extra_data)
            entity (the audited model)"]

            LE --> LISTENER

            LISTENER["Your Listener(s) — optional
            Enrich extra_data from model state"]:::optional
        end
    end

    LISTENER --> DB

    DB[("Audit Tables
    users_audit, posts_audit, ...
    Columns: type, diffs, extra_data, blame, ...")]

    classDef optional stroke-dasharray: 5 5
```

### Data Flow

1. **Model Change** → Your application modifies an Eloquent model
2. **Detection** → `AuditingService` detects the change through Eloquent model events (`created`, `updated`, `deleted`, `pivotAttached`, `pivotDetached`)
3. **Processing** → `TransactionProcessor` computes diffs and prepares audit data (with `extra_data = null`)
4. **Event** → A `LifecycleEvent` is dispatched with the audit payload and the model object
5. **Enrichment** *(optional)* → Your listener(s) inspect the model and populate `extra_data` in the payload
6. **Persistence** → `StorageService` persists the audit entry to the database

## Supported Databases

The EloquentProvider supports the following RDBMS:

| Database   | Support Level |
|------------|---------------|
| MySQL      | ✅ Full       |
| MariaDB    | ✅ Full       |
| PostgreSQL | ✅ Full       |
| SQLite     | ✅ Full       |

> [!NOTE]
> The EloquentProvider should work with any database supported by Illuminate Database, though only the above are actively tested.

## Version Compatibility

| Version | Status                | Requirements                                              |
|---------|-----------------------|-----------------------------------------------------------|
| 1.x     | Active development 🚀 | PHP >= 8.4, Illuminate Database 11, 12 or 13, auditor >= 5.1  |

## Quick Links

- [Installation Guide](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/getting-started/installation.md)
- [Quick Start](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/getting-started/quick-start.md)
- [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration.md)
- [EloquentProvider](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent.md)
- [Querying Audits](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md)
- [Extra Data](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/extra-data.md)

## Related Projects

- **[auditor](https://github.com/DamienHarper/auditor)** - The core audit-log library
- **[auditor-bundle](https://github.com/DamienHarper/auditor-bundle)** - Symfony bundle (DoctrineProvider)

## License

This library is released under the [MIT License](https://opensource.org/licenses/MIT).
