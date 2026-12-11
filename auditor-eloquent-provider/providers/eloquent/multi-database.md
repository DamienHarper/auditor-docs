---
title: "Multi-Database Setup"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/multi-database
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/providers/eloquent/multi-database.md
---
# Multi-Database Setup

> **Store audit entries in a separate database**

This guide explains how to configure the EloquentProvider to store audit entries in a dedicated database, separate from your application database.

## 🔍 Why Multi-Database?

There are several reasons to store audits in a separate database:

- **Performance isolation** - Heavy audit write traffic doesn't affect your application DB
- **Security** - Restrict access to audit data independently from application data
- **Retention policies** - Apply different backup and archiving strategies to audits
- **Compliance** - Keep audit data in a separate system with stricter access controls

## 🏗️ Overview

Multi-database setups involve:

1. **One `AuditingService`** wrapping the application connection (source of events)
2. **One (or more) `StorageService`(s)** wrapping the audit connection(s)
3. **A `storage_mapper`** callback to route each model's audits to the right storage service

## 🚀 Basic Multi-Database Setup

### Step 1: Configure Both Connections

```php
<?php

use Illuminate\Database\Capsule\Manager;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Events\Dispatcher;

$capsule = new Manager();

// Application database
$capsule->addConnection([
    'driver'   => 'mysql',
    'host'     => 'db-app',
    'database' => 'my_app',
    'username' => 'app_user',
    'password' => 'app_secret',
    'charset'  => 'utf8mb4',
], 'app');

// Dedicated audit database
$capsule->addConnection([
    'driver'   => 'mysql',
    'host'     => 'db-audit',
    'database' => 'my_audit',
    'username' => 'audit_user',
    'password' => 'audit_secret',
    'charset'  => 'utf8mb4',
], 'audit');

$capsule->setAsGlobal();
$capsule->bootEloquent();

// Share the event dispatcher on the application connection
$dispatcher = new Dispatcher();
Model::setEventDispatcher($dispatcher);
Manager::connection('app')->setEventDispatcher($dispatcher);
```

### Step 2: Register Services

```php
<?php

use DH\Auditor\Provider\Eloquent\Service\AuditingService;
use DH\Auditor\Provider\Eloquent\Service\StorageService;

$provider->registerAuditingService(
    new AuditingService('app', Manager::connection('app'))
);

$provider->registerStorageService(
    new StorageService('audit', Manager::connection('audit'))
);
```

### Step 3: Configure the Provider

Since there is only one storage service, no storage mapper is needed — all audits go to `'audit'` automatically:

```php
<?php

use DH\Auditor\Provider\Eloquent\Configuration;

$configuration = new Configuration([
    'table_suffix' => '_audit',
    'entities'     => [
        App\Model\User::class => ['enabled' => true],
        App\Model\Post::class => ['enabled' => true],
    ],
    // No storage_mapper needed when there is only one StorageService
]);
```

### Step 4: Create Audit Tables

```php
use DH\Auditor\Provider\Eloquent\Persistence\Schema\SchemaManager;

(new SchemaManager($provider))->updateAuditSchema();
// Creates tables in the 'audit' database
```

## 🔀 Multiple Storage Services with a Mapper

When you need different models routed to different storage services:

```php
<?php

$capsule->addConnection([...], 'app');
$capsule->addConnection([...], 'audit_users');   // Dedicated storage for sensitive data
$capsule->addConnection([...], 'audit_general'); // General audit storage

$provider->registerAuditingService(
    new AuditingService('app', Manager::connection('app'))
);
$provider->registerStorageService(
    new StorageService('audit_users', Manager::connection('audit_users'))
);
$provider->registerStorageService(
    new StorageService('audit_general', Manager::connection('audit_general'))
);

$configuration = new Configuration([
    'entities' => [
        App\Model\User::class    => ['enabled' => true],
        App\Model\Payment::class => ['enabled' => true],
        App\Model\Post::class    => ['enabled' => true],
    ],

    // Required when there are multiple StorageServices
    'storage_mapper' => function (string $entity, array $storageServices): StorageService {
        return match ($entity) {
            App\Model\User::class,
            App\Model\Payment::class => $storageServices['audit_users'],
            default                  => $storageServices['audit_general'],
        };
    },
]);
```

> [!CAUTION]
> When more than one `StorageService` is registered, a `storage_mapper` **must** be provided. The provider throws a `ProviderException` if it cannot determine which storage service to use.

## 🔧 Setting the Mapper at Runtime

The storage mapper can also be changed after the provider is created:

```php
$provider->setStorageMapper(function (string $entity, array $services) {
    return $services['audit_general'];
});
```

## ⚠️ Transactions and Multi-Database

> [!WARNING]
> When using separate databases, the audit write and the application write happen in **different** transactions. The audit entries are written just before the application transaction is committed: if writing them fails, the application transaction is rolled back, but if its `COMMIT` then fails, the audit entries are **not** rolled back. Design your application accordingly.

For strict transactional consistency, keep auditing and storage on the same database connection.

---

## Next Steps

- 🛠️ [Schema Management](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/schema.md)
- 🔍 [Querying Audits](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md)
- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md)
