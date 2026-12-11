---
title: "Storage Configuration"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/storage
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/configuration/storage.md
---
# Storage Configuration

> **Configure audit storage, including multi-database setups**

This guide covers audit storage configuration, including multi-database setups.

## 🗄️ Default Setup

By default, audits are stored in the same database as your Eloquent models, using the connection defined in `config/auditor.php`:

```php
'connection'         => env('DB_CONNECTION', 'mysql'),
'storage_connection' => null,   // null = same as connection
```

This provides **transactional integrity**: audit entries are written within the same Eloquent lifecycle as the model change.

## 📝 Table Naming

Audit tables are named: `{table_prefix}{model_table}{table_suffix}`

| Option           | Default    | Example (model table: `posts`) |
|------------------|------------|-------------------------------|
| `table_prefix`   | `''`       | → `posts_audit`               |
| `table_suffix`   | `'_audit'` | → `posts_audit`               |

```php
'table_prefix' => 'audit_',
'table_suffix' => '',
```

Result: `posts` → `audit_posts`

## 🗃️ Multi-Database Setup

Store audits in a separate database from your application models.

> [!CAUTION]
> **Warning: Atomicity**
>
> Using separate databases **breaks transactional integrity**:
> - Model changes and audits are in **different transactions**
> - If model operation succeeds but audit fails → missing audit
> - If model operation fails but audit succeeds → orphan audit
>
> Only use this when the trade-offs are acceptable.

### Configuration

#### 1️⃣ Configure Multiple Database Connections

```php
// config/database.php
'connections' => [
    'mysql' => [
        'driver' => 'mysql',
        'url'    => env('DATABASE_URL'),
        // ...
    ],

    'audit' => [
        'driver' => 'mysql',
        'url'    => env('AUDIT_DATABASE_URL'),
        // ...
    ],
],
```

#### 2️⃣ Configure Storage Connection

```php
// config/auditor.php
'connection'         => 'mysql',   // connection to listen on
'storage_connection' => 'audit',   // connection to store audits in

'entities' => [
    App\Models\User::class => [],
    App\Models\Post::class => [],
],
```

### 🗺️ Storage Mapper

When routing different entities to different audit databases, use a storage mapper callable.

#### Creating a Storage Mapper

```php
<?php

namespace App\Audit;

use DH\Auditor\Provider\Service\StorageServiceInterface;

class StorageMapper
{
    /**
     * @param string $entity The audited model FQCN
     * @param array<string, StorageServiceInterface> $storageServices
     */
    public function __invoke(string $entity, array $storageServices): StorageServiceInterface
    {
        // All audits go to the dedicated audit database
        return $storageServices['audit'];
    }
}
```

#### Routing by Model

```php
<?php

namespace App\Audit;

use App\Models\Payment;
use App\Models\SensitiveData;
use DH\Auditor\Provider\Service\StorageServiceInterface;

class StorageMapper
{
    private const SECURE_MODELS = [
        Payment::class,
        SensitiveData::class,
    ];

    public function __invoke(string $entity, array $storageServices): StorageServiceInterface
    {
        if (in_array($entity, self::SECURE_MODELS, true)) {
            return $storageServices['secure_audit'];
        }

        return $storageServices['audit'];
    }
}
```

#### Configuration

```php
// config/auditor.php
'storage_mapper' => App\Audit\StorageMapper::class,
```

## 🔧 Schema Management

### Single Database

The audit tables are created or updated after each `php artisan migrate` (see the `update_schema_on_migrate`
option), or on demand:

```bash
# Create / update audit tables
php artisan audit:schema:update
```

### Multiple Databases

The `audit:schema:update` command handles all configured connections automatically:

```bash
php artisan audit:schema:update
```

## 🏗️ Architecture Comparison

### Single Database (Recommended)

```mermaid
flowchart TB
    subgraph DB["Main Database"]
        direction TB
        subgraph MODELS["Model Tables"]
            users
            posts
            comments
        end
        subgraph AUDITS["Audit Tables"]
            users_audit
            posts_audit
            comments_audit
        end
    end

    MODELS -.->|Same transaction| AUDITS

    style DB fill:#e8f5e9
```

✅ **Same transaction = Data integrity**

### Separate Database

```mermaid
flowchart LR
    subgraph MAIN["Main Database"]
        direction TB
        users
        posts
    end

    subgraph AUDIT["Audit Database"]
        direction TB
        users_audit
        posts_audit
    end

    MAIN -.->|Different transactions| AUDIT

    style MAIN fill:#e3f2fd
    style AUDIT fill:#fff3e0
```

⚠️ **Different transactions = Possible inconsistency**

---

## 🚀 Next Steps

- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md) - All options
- 🔧 [Customization](https://damienharper.github.io/auditor-docs/auditor-laravel/customization.md) - Custom providers
