---
title: "Quick Start Guide"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/getting-started/quick-start
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/getting-started/quick-start.md
---
# Quick Start Guide

> **Set up auditing for your Eloquent models in minutes**

This guide will help you set up auditing for your Eloquent models in minutes.

## 🔍 Overview

Setting up auditor-eloquent-provider involves four main steps:

```mermaid
flowchart LR
    A["1️⃣ Boot<br>Eloquent"] --> B["2️⃣ Configure<br>Auditor"]
    B --> C["3️⃣ Configure<br>EloquentProvider"]
    C --> D["4️⃣ Mark Models<br>as Auditable"]
    D --> E["🎉 Done!"]
```

1. **Boot Eloquent** - Set up the database connection via Capsule (standalone) or use your framework's connection
2. **Configure the Auditor** - Set up global options (timezone, user provider, etc.)
3. **Configure the EloquentProvider** - Define which models to audit
4. **Mark models as auditable** - Use the `#[Auditable]` attribute

## 1️⃣ Step 1: Boot Eloquent (Standalone)

> [!NOTE]
> Skip this step if you are using Laravel — the framework already manages Eloquent boot.

```php
<?php

use Illuminate\Database\Capsule\Manager;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Events\Dispatcher;

// Create and configure the Capsule (connection manager)
$capsule = new Manager();
$capsule->addConnection([
    'driver'   => 'mysql',
    'host'     => '127.0.0.1',
    'database' => 'my_database',
    'username' => 'root',
    'password' => '',
    'charset'  => 'utf8mb4',
    'prefix'   => '',
]);
$capsule->setAsGlobal();
$capsule->bootEloquent();

// IMPORTANT: ensure both Eloquent models and the DB connection share the same dispatcher.
// This is required so that TransactionCommitted DB events reach the EloquentSubscriber.
$dispatcher = new Dispatcher();
Model::setEventDispatcher($dispatcher);
Manager::connection()->setEventDispatcher($dispatcher);
```

> [!IMPORTANT]
> The `Model` event dispatcher and the database `Connection` event dispatcher **must be the same instance**. Without this, pivot (many-to-many) events will not be captured.

## 2️⃣ Step 2: Configure the Auditor

```php
<?php

use DH\Auditor\Auditor;
use DH\Auditor\Configuration;
use DH\Auditor\User\User;
use Symfony\Component\EventDispatcher\EventDispatcher;

// Create the Symfony event dispatcher (for LifecycleEvents)
$eventDispatcher = new EventDispatcher();

// Create the auditor configuration
$configuration = new Configuration([
    'enabled'           => true,
    'timezone'          => 'UTC',
    'user_provider'     => null,  // Optional: callable to get current user
    'security_provider' => null,  // Optional: callable for security context
    'role_checker'      => null,  // Optional: callable to check viewing permissions
]);

// Create the Auditor instance
$auditor = new Auditor($configuration, $eventDispatcher);
```

## 3️⃣ Step 3: Configure the EloquentProvider

```php
<?php

use DH\Auditor\Provider\Eloquent\Configuration as EloquentConfiguration;
use DH\Auditor\Provider\Eloquent\EloquentProvider;
use DH\Auditor\Provider\Eloquent\Persistence\Schema\SchemaManager;
use DH\Auditor\Provider\Eloquent\Service\AuditingService;
use DH\Auditor\Provider\Eloquent\Service\StorageService;
use Illuminate\Database\Capsule\Manager;

// Create provider configuration
$providerConfiguration = new EloquentConfiguration([
    'table_prefix'    => '',
    'table_suffix'    => '_audit',
    'ignored_columns' => [],       // Columns to ignore globally
    'entities'        => [
        // Entities configuration (alternative to / merged with attributes)
        App\Model\Post::class => [
            'enabled' => true,
        ],
    ],
]);

// Create the EloquentProvider
$provider = new EloquentProvider($providerConfiguration);

// Get the Eloquent connection
$connection = Manager::connection();

// Register auditing and storage services
// (typically the same connection is used for both)
$provider->registerAuditingService(new AuditingService('default', $connection));
$provider->registerStorageService(new StorageService('default', $connection));

// Register the provider with the Auditor
$auditor->registerProvider($provider);
```

> [!NOTE]
> `registerAuditingService()` automatically subscribes to Eloquent model events (`created`, `updated`, `deleted`, `pivotAttached`, `pivotDetached`). No additional wiring is needed.

## 4️⃣ Step 4: Mark Models as Auditable

```php
<?php

namespace App\Model;

use DH\Auditor\Attribute\Auditable;
use DH\Auditor\Attribute\Ignore;
use DH\Auditor\Attribute\Security;
use Illuminate\Database\Eloquent\Model;

#[Auditable]
#[Security(view: ['ROLE_ADMIN'])]  // Optional: restrict who can view audits
class Post extends Model
{
    protected $table = 'posts';

    protected $fillable = ['title', 'content', 'status'];

    #[Ignore]  // This field won't be audited
    protected string $internalCache = '';
}
```

## 5️⃣ Step 5: Create Audit Tables

Before auditing can work, the audit tables must be created in your database:

```php
<?php

use DH\Auditor\Provider\Eloquent\Persistence\Schema\SchemaManager;

$schemaManager = new SchemaManager($provider);
$schemaManager->updateAuditSchema();
```

This creates a `posts_audit` table (or `{prefix}{table}{suffix}`) for each audited model.

## 6️⃣ Step 6: Start Auditing

Once configured, the library automatically tracks changes when you work with your Eloquent models:

> [!NOTE]
> Audit entries are created automatically on model `save()` / `delete()` events.

```php
<?php

// Create a new post
$post = new App\Model\Post();
$post->title = 'Hello World';
$post->content = 'My first post.';
$post->save();  // ← INSERT audit entry is created here

// Update the post
$post->title = 'Hello auditor!';
$post->save();  // ← UPDATE audit entry is created (with diff)

// Delete the post
$post->delete();  // ← REMOVE audit entry is created
```

## 📖 Reading Audit Logs

Use the `Reader` class to query audit entries:

```php
<?php

use DH\Auditor\Provider\Eloquent\Persistence\Reader\Reader;

$reader = new Reader($provider);

// Get all audits for the Post model
$query = $reader->createQuery(App\Model\Post::class);
$audits = $query->execute();

// Get audits for a specific post ID
$query = $reader->createQuery(App\Model\Post::class, [
    'object_id' => 42,
]);
$audits = $query->execute();

// Get audits with pagination
$query = $reader->createQuery(App\Model\Post::class, [
    'page'      => 1,
    'page_size' => 20,
]);
$result = $reader->paginate($query);
```

## 🔗 Complete Bootstrap Example

```php
<?php

use DH\Auditor\Auditor;
use DH\Auditor\Configuration;
use DH\Auditor\User\User;
use DH\Auditor\Provider\Eloquent\Configuration as EloquentConfiguration;
use DH\Auditor\Provider\Eloquent\EloquentProvider;
use DH\Auditor\Provider\Eloquent\Persistence\Schema\SchemaManager;
use DH\Auditor\Provider\Eloquent\Service\AuditingService;
use DH\Auditor\Provider\Eloquent\Service\StorageService;
use Illuminate\Database\Capsule\Manager;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Events\Dispatcher;
use Symfony\Component\EventDispatcher\EventDispatcher;

// --- 1. Boot Eloquent ---
$capsule = new Manager();
$capsule->addConnection([
    'driver'   => 'sqlite',
    'database' => ':memory:',
]);
$capsule->setAsGlobal();
$capsule->bootEloquent();

$dispatcher = new Dispatcher();
Model::setEventDispatcher($dispatcher);
Manager::connection()->setEventDispatcher($dispatcher);

// --- 2. Configure Auditor ---
$auditorConfig = new Configuration([
    'enabled'  => true,
    'timezone' => 'UTC',
]);
$auditorConfig->setUserProvider(fn (): ?User => new User('1', 'alice'));
$auditorConfig->setSecurityProvider(fn (): array => ['127.0.0.1', 'main']);

$auditor = new Auditor($auditorConfig, new EventDispatcher());

// --- 3. Configure EloquentProvider ---
$provider = new EloquentProvider(new EloquentConfiguration([
    'table_suffix' => '_audit',
    'entities'     => [
        App\Model\Post::class => ['enabled' => true],
    ],
]));

$connection = Manager::connection();
$provider->registerAuditingService(new AuditingService('default', $connection));
$provider->registerStorageService(new StorageService('default', $connection));
$auditor->registerProvider($provider);

// --- 4. Create audit tables ---
(new SchemaManager($provider))->updateAuditSchema();

// --- Done! All Post changes are now audited ---
```

---

## What's Next?

- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration.md) - Detailed configuration options
- 🏷️ [Attributes Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md) - Complete attributes documentation
- 🔍 [Querying Audits](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md) - Advanced query techniques
- 👤 [User Attribution](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/user-provider.md) - Track who made changes
- 🗄️ [Multi-Database Setup](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/multi-database.md) - Separate audit storage
