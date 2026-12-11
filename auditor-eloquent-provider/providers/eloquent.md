---
title: "EloquentProvider"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/providers/eloquent/index.md
---
# EloquentProvider

> **The Eloquent ORM provider for the auditor library**

The `EloquentProvider` enables auditing for Eloquent models. It hooks into Eloquent's model event system to detect changes and persist them as audit entries.

## 🔍 Overview

The EloquentProvider:

- 📝 **Tracks model changes** - Inserts, updates, and deletes
- 🔗 **Tracks relationships** - Many-to-many associations and dissociations
- 💾 **Persists audit logs** - Stores audits in dedicated audit tables via raw PDO
- 🔄 **Transactional integrity** - Audit entries are part of the same database transaction as your changes

## ✨ Key Features

### Automatic Change Detection

The provider hooks into Eloquent's event system to automatically detect:

- **Insertions** - New models being saved
- **Updates** - Changes to existing models with a full diff
- **Deletions** - Models being removed
- **Associations** - Many-to-many relationships being attached (`pivotAttached`)
- **Dissociations** - Many-to-many relationships being detached (`pivotDetached`)

### Audit Table Structure

For each audited model, a corresponding audit table is created:

| Column           | Type          | Description                                              |
|------------------|---------------|----------------------------------------------------------|
| `id`             | `bigint`      | Auto-increment primary key                               |
| `schema_version` | `smallint`    | Audit format: `2` (current), `1` for legacy entries      |
| `type`           | `string(11)`  | Action type (insert/update/remove/associate/dissociate)  |
| `object_id`      | `string(255)` | ID of the audited model                                  |
| `discriminator`  | `string(255)` | Model class (reserved for future use)                    |
| `transaction_id` | `char(26)`    | ULID grouping the changes of a database transaction      |
| `diffs`          | `json`        | The changes: `source` and `changes`                      |
| `extra_data`     | `json`        | Custom extra data                                        |
| `blame_id`       | `string(255)` | User identifier                                          |
| `blame`          | `json`        | Username, user class, firewall, IP, impersonator, `via`  |
| `created_at`     | `datetime(6)` | When the audit was created                               |

See [Schema Management](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/schema.md) for the details and the audit root index.

### Action Types

| Type          | Description                                    |
|---------------|------------------------------------------------|
| `insert`      | A new model was created                        |
| `update`      | An existing model was modified                 |
| `remove`      | A model was deleted                            |
| `associate`   | A many-to-many relationship was attached       |
| `dissociate`  | A many-to-many relationship was detached       |

### Transactions

- **Inside a database transaction** (`DB::transaction()`, `beginTransaction()` / `commit()`), the changes are buffered
  and their audit entries are written in that same transaction, just before its `COMMIT`. If writing them fails, the
  transaction is rolled back and the exception is thrown: neither the changes nor their audit entries are committed.
- **Nested transactions** (savepoints) belong to the outermost one. The changes made inside a nested transaction that
  is rolled back are not audited.
- **Outside a transaction** (auto-commit), the audit entry is written right after the save, in a statement of its own:
  if it fails, the change is already written. Wrap the changes in a transaction when both must succeed or fail
  together.
- When the audit entries are stored on another connection (see [Multi-Database](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/multi-database.md)), they are written
  before the `COMMIT` of the audited connection, but outside its transaction.
- **Test transactions**: Laravel's `RefreshDatabase` and `DatabaseTransactions` traits wrap each test in a transaction
  that is never committed. The provider treats it like the database itself, as Laravel's after-commit callbacks do: a
  change made outside any transaction of the application is written right away, and the changes of a transaction of
  the application are written when it commits, before its `afterCommit` callbacks run. If writing them fails, the
  changes of that transaction are rolled back and the exception is thrown, as outside a test. The entries are rolled
  back with the test when they are stored on a connection the test wraps (not on a connection left out of
  `connectionsToTransact`).

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph EloquentProvider
        direction TB

        subgraph Configuration
            table_prefix
            table_suffix
            ignored_columns
            entities
            storage_mapper
        end

        subgraph Services
            AS["AuditingService(s)<br>→ Connection(s) for detection"]
            SS["StorageService(s)<br>→ Connection(s) for storage"]
        end

        subgraph Components
            TM["TransactionManager"]
            TP["TransactionProcessor"]
            SM["SchemaManager"]
            RD["Reader"]
            AL["AttributeLoader"]
            ES["EloquentSubscriber"]
        end
    end
```

## 🗄️ Supported Databases

| Database   | Support | Notes                               |
|------------|---------|-------------------------------------|
| MySQL      | ✅       | Full support with JSON column type  |
| MariaDB    | ✅       | Full support with JSON column type  |
| PostgreSQL | ✅       | Full support with JSON column type  |
| SQLite     | ✅       | Full support                        |

## ⚠️ Limitations

> [!CAUTION]
> Important limitations to be aware of:

1. **Bulk operations are not tracked** - `Model::query()->update([...])` bypasses Eloquent events and will not be audited. Use individual model saves.
2. **Composite primary keys** - Not supported; each model must have a single primary key.
3. **`forceDelete()` on soft-deleted models** - Tracked as a `remove` event.

## 📚 Sections

- [Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md) - Configure the EloquentProvider
- [Attributes](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md) - Mark models and fields for auditing
- [Services](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/services.md) - AuditingService and StorageService
- [Schema Management](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/schema.md) - Audit table management
- [Multi-Database](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/multi-database.md) - Store audits in a separate database

## 🚀 Basic Usage

```php
<?php

use DH\Auditor\Provider\Eloquent\Configuration;
use DH\Auditor\Provider\Eloquent\EloquentProvider;
use DH\Auditor\Provider\Eloquent\Service\AuditingService;
use DH\Auditor\Provider\Eloquent\Service\StorageService;
use Illuminate\Database\Capsule\Manager;

// Create configuration
$configuration = new Configuration([
    'table_suffix' => '_audit',
    'entities'     => [
        App\Model\User::class => ['enabled' => true],
        App\Model\Post::class => ['enabled' => true],
    ],
]);

// Create provider
$provider = new EloquentProvider($configuration);

// Register services using the same connection
$connection = Manager::connection();
$provider->registerAuditingService(new AuditingService('default', $connection));
$provider->registerStorageService(new StorageService('default', $connection));

// Register with auditor
$auditor->registerProvider($provider);
```

---

## Next Steps

- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md)
- 🏷️ [Attributes Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md)
- 🔍 [Querying Audits](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md)
