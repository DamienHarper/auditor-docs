# EloquentProvider Configuration

> **All configuration options for the EloquentProvider**

This page covers all configuration options for the EloquentProvider.

## ⚙️ Configuration Options

```php
<?php

use DH\Auditor\Provider\Eloquent\Configuration;

$configuration = new Configuration([
    'table_prefix'    => '',
    'table_suffix'    => '_audit',
    'ignored_columns' => [],
    'entities'        => [],
    'viewer'          => true,
    'storage_mapper'  => null,
    'mask_secret'     => null,
]);
```

### Options Reference

| Option           | Type              | Default    | Description                                      |
|------------------|-------------------|------------|--------------------------------------------------|
| `table_prefix`   | `string`          | `''`       | Prefix for audit table names                     |
| `table_suffix`   | `string`          | `'_audit'` | Suffix for audit table names                     |
| `ignored_columns`| `array`           | `[]`       | Columns to ignore globally across all models     |
| `entities`       | `array`           | `[]`       | Model-specific configuration                     |
| `viewer`         | `bool\|array`     | `true`     | Enable/configure the audit viewer                |
| `storage_mapper` | `callable\|null`  | `null`     | Callback to route audits to storage services     |
| `mask_secret`    | `string\|null`    | `null`     | Key of the `#[Mask(strategy: MaskStrategy::KeyedHash)]` hashes (`setMaskSecret()` at runtime) |

## 📛 Table Naming

Audit tables are named based on the original model table name with optional prefix and suffix:

```
[table_prefix] + [original_table_name] + [table_suffix]
```

### Examples

```php
// Default: posts → posts_audit
$configuration = new Configuration([
    'table_suffix' => '_audit',
]);

// Custom prefix: posts → audit_posts
$configuration = new Configuration([
    'table_prefix' => 'audit_',
    'table_suffix' => '',
]);

// Both: posts → audit_posts_log
$configuration = new Configuration([
    'table_prefix' => 'audit_',
    'table_suffix' => '_log',
]);
```

## 🚫 Ignored Columns

### Global Ignored Columns

Columns that should never be audited across all models:

```php
$configuration = new Configuration([
    'ignored_columns' => [
        'created_at',
        'updated_at',
        'deleted_at',  // Useful with soft delete
    ],
]);
```

### Per-Model Ignored Columns

Override ignored columns for specific models:

```php
$configuration = new Configuration([
    'entities' => [
        App\Model\User::class => [
            'ignored_columns' => ['password', 'remember_token'],
        ],
    ],
]);
```

## 🏷️ Model Configuration

Configure models programmatically instead of (or in addition to) using attributes:

```php
$configuration = new Configuration([
    'entities' => [
        App\Model\User::class => [
            'enabled'         => true,
            'ignored_columns' => ['password', 'remember_token'],
            'roles'           => [
                'view' => ['ROLE_ADMIN'],  // Who can view these audits
            ],
        ],
        App\Model\Post::class => [
            'enabled' => true,
        ],
        App\Model\Draft::class => [
            'enabled' => false,  // Disabled even if has #[Auditable]
        ],
    ],
]);
```

### Model Options

| Option            | Type       | Default | Description                                  |
|-------------------|------------|---------|----------------------------------------------|
| `enabled`         | `bool`     | `true`  | Whether auditing is enabled for this model   |
| `ignored_columns` | `array`    | `[]`    | Columns to ignore for this model             |
| `roles`           | `array`    | `null`  | View permissions (`['view' => ['ROLE_X']]`)  |
| `masks`           | `array`    | `[]`    | Masked fields, `field => 'hidden'\|'keyed_hash'` (see [`#[Mask]`](attributes.md#-mask)) |
| `roots`           | `array`    | `[]`    | Audit root paths, such as `['post', 'post.author']` (see [`#[AuditRoot]`](attributes.md#-auditroot)) |

## 👁️ Viewer Configuration

The `viewer` option controls the built-in audit viewer (if integrated with a UI layer):

```php
// Enable with defaults
$configuration = new Configuration([
    'viewer' => true,
]);

// Disable
$configuration = new Configuration([
    'viewer' => false,
]);

// Custom page size
$configuration = new Configuration([
    'viewer' => [
        'enabled'   => true,
        'page_size' => 25,  // Default is 50
    ],
]);
```

## 🗄️ Storage Mapper

When using multiple storage connections, the storage mapper determines where to store audits for each model.

> [!NOTE]
> See [Multi-Database Configuration](multi-database.md) for detailed information.

```php
$configuration = new Configuration([
    'storage_mapper' => function (string $entity, array $storageServices) {
        // Route User audits to a dedicated storage
        if ($entity === App\Model\User::class) {
            return $storageServices['users_audit_storage'];
        }

        // Default storage for everything else
        return $storageServices['default'];
    },
]);
```

## 🔄 Runtime Configuration

### Enable/Disable Auditing for a Model

```php
// Disable auditing for a specific model
$configuration->disableAuditFor(App\Model\User::class);

// Re-enable auditing
$configuration->enableAuditFor(App\Model\User::class);
```

### Enable/Disable Viewer

```php
$configuration->disableViewer();
$configuration->enableViewer();

if ($configuration->isViewerEnabled()) {
    // ...
}
```

### Change Viewer Page Size

```php
$configuration->setViewerPageSize(100);
$pageSize = $configuration->getViewerPageSize();
```

### Set Storage Mapper

```php
$configuration->setStorageMapper(function (string $entity, array $services) {
    return $services['default'];
});
```

## 🔍 Checking Audit Status

```php
// Check if a model class is configured for auditing
$provider->isAuditable(App\Model\Post::class);  // bool

// Check if auditing is currently active (respects enabled flag)
$provider->isAudited(App\Model\Post::class);  // bool

// Check if a specific field is being audited
$provider->isAuditedField(App\Model\Post::class, 'title');    // true
$provider->isAuditedField(App\Model\Post::class, 'password'); // false (if ignored)
```

## 🔀 Configuration Merging

> [!TIP]
> Configuration from PHP attributes and programmatic config are merged intelligently.

1. PHP attributes on models are loaded first (via `AttributeLoader`)
2. Programmatic configuration (the `entities` array) takes precedence over attributes, option by option
3. The `ignored_columns` and `roots` of both are kept, the `masks` are merged field by field
4. Global `ignored_columns` are combined with model-specific ones

```php
// Given this model with attributes:
#[Auditable]
#[Security(view: ['ROLE_USER'])]
class Post extends Model
{
    #[Ignore]
    protected string $cached = '';
}

// And this programmatic config:
$configuration = new Configuration([
    'ignored_columns' => ['updated_at'],
    'entities' => [
        Post::class => [
            'ignored_columns' => ['slug'],
            'roles' => ['view' => ['ROLE_ADMIN']],  // Overrides attribute
        ],
    ],
]);

// Final configuration for Post:
// - ignored_columns: ['cached', 'slug', 'updated_at']
// - roles: ['view' => ['ROLE_ADMIN']]
```

## 📄 Complete Example

```php
<?php

use DH\Auditor\Provider\Eloquent\Configuration;
use App\Model\{User, Post, Comment, Order, Payment};

$configuration = new Configuration([
    'table_prefix' => '',
    'table_suffix' => '_audit',

    'ignored_columns' => [
        'created_at',
        'updated_at',
    ],

    'entities' => [
        User::class => [
            'enabled'         => true,
            'ignored_columns' => ['password', 'remember_token'],
            'roles'           => ['view' => ['ROLE_ADMIN']],
        ],
        Post::class => [
            'enabled' => true,
        ],
        Comment::class => [
            'enabled' => true,
            'roles'   => ['view' => ['ROLE_MODERATOR', 'ROLE_ADMIN']],
        ],
        Order::class => [
            'enabled' => true,
        ],
        Payment::class => [
            'enabled' => true,
            'roles'   => ['view' => ['ROLE_ACCOUNTANT', 'ROLE_ADMIN']],
        ],
    ],

    'viewer' => [
        'enabled'   => true,
        'page_size' => 50,
    ],

    'storage_mapper' => null,  // Single database, no mapper needed
]);
```

---

## Next Steps

- 🏷️ [Attributes Reference](attributes.md)
- 🗄️ [Multi-Database Setup](multi-database.md)
- 🛠️ [Schema Management](schema.md)
