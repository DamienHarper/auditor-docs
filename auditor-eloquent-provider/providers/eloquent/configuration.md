---
title: "EloquentProvider Configuration"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/providers/eloquent/configuration.md
---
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
    'full_snapshot_on_remove' => false,
    'skip_disabled_entities' => false,
    'ignored_columns_resolver' => null,
    'entity_label_resolver' => null,
    'root_resolver' => null,
    'read_scope'    => null,
    'batch_size'    => 0,
    'compression'   => false,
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
| `full_snapshot_on_remove` | `bool`   | `false`    | Record every audited attribute of a removed model (see below) |
| `skip_disabled_entities` | `bool`    | `false`    | No audit table for models disabled by their configuration (see below) |
| `ignored_columns_resolver` | `callable\|null` | `null` | Returns the attributes to ignore for a given model (see below) |
| `entity_label_resolver` | `callable\|null` | `null` | Builds the label of a model written in the diffs (see below) |
| `root_resolver` | `callable\|null` | `null` | Returns extra audit roots of a model (see [`#[AuditRoot]`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#-auditroot)) |
| `read_scope`    | `callable\|null` | `null` | Applied to every query the reader creates, to restrict what can be read (see [Read scope](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md#-read-scope)) |
| `batch_size`     | `int`             | `0`        | Write the entries of a transaction with multi-row `INSERT` statements (see below) |
| `compression`    | `bool`            | `false`    | Store `diffs`/`extra_data` compressed (MariaDB, see below) |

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

### Audited Columns (Allowlist)

When only a few attributes of a model matter, list them with `audited_columns` instead of ignoring all the others:

```php
$configuration = new Configuration([
    'entities' => [
        App\Model\Order::class => [
            'audited_columns' => ['status', 'total', 'customer_id'],
        ],
    ],
]);
```

- Only the listed attributes appear in the diffs; an update that only changes other attributes writes no audit
  entry. Inserts and removals are still audited.
- `null` or no `audited_columns` (the default) audits every attribute; `[]` audits no attribute, so only inserts and
  removals are recorded (with empty diffs, or the allowlisted attributes with `full_snapshot_on_remove`).
- The key of the model appears in the diffs only when it is listed (a generated key is otherwise left out of an
  insert, see [Schema](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/schema.md)). Every entry still records the key (`object_id` and the diff `source`).
- An allowlist cannot audit an ignored attribute: global and per-model `ignored_columns`, `#[Ignore]` and the
  `ignored_columns_resolver` always win (see [Which columns are audited](#which-columns-are-audited)).
- There is no attribute for it: the allowlist only exists in the configuration.

### Ignoring Columns per Model Instance

`ignored_columns` and `audited_columns` apply to every model of a class. To decide per model (e.g. skip a column
while a document is a draft), give `ignored_columns_resolver` a callable that receives the model and returns the
attributes to ignore for it:

```php
use App\Model\Document;
use DH\Auditor\Provider\Eloquent\Auditing\IgnoredColumnsResolverInterface;
use Illuminate\Database\Eloquent\Model;

final class DocumentIgnoredColumnsResolver implements IgnoredColumnsResolverInterface
{
    public function __invoke(Model $model): array
    {
        if ($model instanceof Document && $model->is_draft) {
            return ['content'];
        }

        return [];
    }
}

$configuration = new Configuration([
    'ignored_columns_resolver' => new DocumentIgnoredColumnsResolver(),
]);

// or later, with any callable (null removes it)
$configuration->setIgnoredColumnsResolver(static fn (Model $model): array => []);
```

- The resolver is called for every audited model, once per insert, update and (with `full_snapshot_on_remove`)
  removal, with the model as it is when its audit entries are built: when the database transaction commits, or
  right after the change in auto-commit mode. Keep it cheap.
- It must return a list of attribute names; anything else throws an `UnexpectedValueException`.
- Its result is added to the ignored columns: a resolver can ignore more attributes, never audit an attribute that
  the configuration ignores or leaves out of `audited_columns`.
- `isAuditedField()` applies it when given a model, not a class name.

### Which Columns Are Audited

An attribute is audited when its model is audited and the attribute is:

1. not in the global `ignored_columns`,
2. not in the model `ignored_columns` nor marked with `#[Ignore]`,
3. listed in the model `audited_columns`, when the model has one,
4. not returned by the `ignored_columns_resolver` for that model, when one is set.

Ignoring always wins: an attribute listed in `audited_columns` but ignored by any other rule is not audited.

> [!NOTE]
> These rules apply to the attributes recorded in the diffs. Many-to-many changes are recorded as `associate` /
> `dissociate` entries of the parent model and are not filtered by column: unlike Doctrine, Eloquent does not tell
> which relation a pivot model belongs to.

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
| `audited_columns` | `array\|null` | `null` | Only audit these columns (see [Audited Columns](#audited-columns-allowlist)) |
| `roles`           | `array`    | `null`  | View permissions (`['view' => ['ROLE_X']]`)  |
| `masks`           | `array`    | `[]`    | Masked fields, `field => 'hidden'\|'keyed_hash'` (see [`#[Mask]`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#-mask)) |
| `roots`           | `array`    | `[]`    | Audit root paths, such as `['post', 'post.author']` (see [`#[AuditRoot]`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#-auditroot)) |
| `diff_label_resolvers` | `array` | `[]`  | Label resolvers, `field => resolver FQCN` (see [`#[DiffLabel]`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#-difflabel)) |
| `max_age`         | `string\|null` | `null` | Retention: entries older than this ISO 8601 duration are deleted (see [Retention](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/schema.md#-retention-snapshots-and-export)) |
| `max_entries`     | `int\|null` | `null` | Retention: only the N most recent entries are kept |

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

In the array form, the viewer is enabled only when `enabled` is the boolean `true`: a missing or non-boolean
`enabled` (such as the string `'1'` read from an environment variable) disables it, as in the Doctrine provider.
Cast environment values before passing them (`(bool) env('AUDITOR_VIEWER_ENABLED', false)` in a Laravel config file).

`page_size` must be an integer: another type falls back to the default (50), and a value below 1 throws an
`InvalidArgumentException` (`DH\Auditor\Exception`), as does `setViewerPageSize()` or `Reader::paginate()` with one.

## 🏷️ Model Labels

`entity_label_resolver` is a callable (see `DH\Auditor\Contract\EntityLabelResolverInterface`) that builds the label
of a model written in the `source` and `target` blocks of the diffs:

```php
use Illuminate\Database\Eloquent\Model;

$configuration = new Configuration([
    'entity_label_resolver' => static fn (Model $model): ?string => $model instanceof App\Models\Invoice
        ? 'Invoice '.$model->number
        : null,
]);

// or later (null removes it)
$configuration->setEntityLabelResolver(null);
```

- Return null to keep the default label: the string representation of the model when its class defines
  `__toString()`, otherwise `Class#key`. A `Stringable` is accepted.
- It runs when the entries are written (at the commit, or right after the change in auto-commit mode) and must not
  write to the audited connection: an exception it throws rolls the transaction back.
- The target of a many-to-many entry is not loaded: its label stays `Class#key`.
- The label is written in clear: keep masked values out of it.

## 🧬 JSON Deep Diffs

A field cast to JSON (`array`, `json`, `object`, `collection`, `AsArrayObject`, `AsCollection`) is recorded as a deep
diff when its old and new values are JSON objects or arrays: only the keys that changed, each with its `old` and/or
`new` value, nested like the value. The diff lists these fields under `deep_diffs`:

```json
{
  "source": {"id": 1, "class": "App\\Models\\Product", "label": "App\\Models\\Product#1", "table": "products"},
  "changes": {
    "options": {
      "color": {"new": "blue", "old": "red"},
      "size": {"h": {"new": 3, "old": 2}},
      "added": {"new": true}
    }
  },
  "deep_diffs": ["options"]
}
```

- `Entry::isDeepDiff('options')` tells a deep diff from a field diff.
- The same JSON written differently (spaces, escaping) or with its keys in another order is not a change.
- A JSON value set to null records each of its keys as `old`.
- An empty JSON array or object inserted gives an empty deep diff (`"options": []`), as in the Doctrine provider.
- A masked field, an encrypted cast (`encrypted:array`, `AsEncryptedArrayObject`…) and a JSON scalar (`"text"`, `42`)
  are recorded as field diffs, with the raw JSON as their values.

## 📸 Full Snapshot on Remove

By default, a `remove` entry only identifies the deleted model: its diff holds the `source` block (key, class, label,
table) and an empty `changes`. With `full_snapshot_on_remove`, it also records the value of every audited attribute
before the deletion, as `old` (with `new` set to `null`), so that the last state of a deleted model can be read from
its audit history.

```php
$configuration = new Configuration([
    'full_snapshot_on_remove' => true,
]);
```

- The snapshot is taken in the `deleting` event, from the stored values of the model: for a soft delete, it holds
  the attributes before `deleted_at` is set, and the unsaved changes of the model (which the deletion does not write)
  are left out. A model soft deleted then force deleted in the same transaction has one `remove` entry, with the
  snapshot of its first removal.
- It holds the attributes the model holds: all the columns of a model read from the database, but only the
  attributes given to a model created in the same process, not the columns left to their default value.
- The values are recorded as the model holds them (as in an `insert` entry), masked by `#[Mask]`, and filtered by
  the rules of [Which columns are audited](#which-columns-are-audited). A generated key is left out, as in an
  `insert` entry (the `source` block holds it), unless `audited_columns` lists it; a natural key is recorded. Unlike Doctrine, foreign keys are recorded
  as raw values, not as the summary of the related model.

The snapshot makes `remove` entries larger.

## ⏭️ Skipping Disabled Entities

A model disabled by its configuration (`#[Auditable(enabled: false)]`, or `'enabled' => false`, also on an
`#[Auditable]` model) is not audited, but it still gets an audit table: auditing can be enabled for it at runtime
with `enableAuditFor()`, and the audit entries need somewhere to go. When you never enable such models at runtime,
`skip_disabled_entities` leaves them without an audit table:

```php
$configuration = new Configuration([
    'skip_disabled_entities' => true,
]);
```

- `SchemaManager::updateAuditSchema()` skips these models (and creates no root index table when only these models
  declare audit roots). Existing audit tables of these models are left as they
  are: drop them yourself if you no longer need them.
- `enableAuditFor()` throws a `LogicException` for these models, instead of a failing write later on. Models enabled
  by their configuration and disabled at runtime with `disableAuditFor()` keep their audit table.
- The `Reader` refuses to query these models and ignores them when reading a transaction or a root history.
- Models configured without an `enabled` key are enabled, so they are never skipped.

## 📦 Batch INSERT

By default (`batch_size: 0`), each audit entry is written with its own `INSERT` statement as soon as it is produced.
A positive `batch_size` buffers the audit entries of the database transaction being committed and writes them with
multi-row `INSERT` statements, which saves round trips to the database when a transaction changes many models:

```php
$configuration = new Configuration([
    'batch_size' => 500,
]);
```

**Why is it off by default?** Only because of the `id`: a `LifecycleEvent` listener, or another storage provider, that
reads `$payload['id']` gets no `id` from a buffered entry (see below). If nothing in your application reads it, a
positive `batch_size` changes little else: the entries are still written in the same database transaction, and a
failure still fails the commit. The only other difference shows with several storage providers (see "Failures fail
the commit" below).

- **When**: the buffered audit entries are written right before the `COMMIT` of the outermost transaction, or as soon
  as `batch_size` rows are buffered (the rows of the audit root index count too, see below). In auto-commit mode (a change made outside of a transaction), the entries of
  the change are written right after it, as without the option. Values between `100` and `1000` are a good start:
  the larger the value, the fewer statements, but the more memory the buffer holds for a large transaction.
- **Per-statement limit**: whatever `batch_size`, a single statement holds at most 99 rows on SQLite (bound parameter
  limit of older SQLite versions) and 500 rows on MySQL, MariaDB and PostgreSQL (99 on other drivers). A statement is
  also closed before its string values (diffs, extra data, blame…) exceed 1 MiB, a larger audit entry being written
  alone: MySQL and MariaDB reject a statement larger than their `max_allowed_packet` setting. Keep
  `max_allowed_packet` comfortably above 1 MiB, and above the size of your largest audit entry.
- **No `id` in the payload**: the `LifecycleEvent` payload of a buffered audit entry has no `id` key, since the entry
  is not written yet when it is persisted. With `batch_size: 0`, the provider adds the `id` of the inserted row to the
  payload once the entry is written.
- **Failures fail the commit**: if an audit entry cannot be buffered or the buffered entries cannot be written, the
  commit fails with the first of these failures (the database exception itself, not a `ProviderException`) and the
  transaction is rolled back, so that no change of an explicit transaction is committed without its audit entries.
  Unlike `batch_size: 0`, this holds even when another storage provider persisted the entries: the auditor only
  ignores the failure of a storage provider while the entry is persisted, and the buffered entries are written later.
  Two cases are not covered, with or without the option: in auto-commit mode the change is already committed when
  its audit entries fail to be written, and when the audit entries are stored on another connection than the audited
  changes, the statements written by an early flush are committed on their own.
- **Outside of a commit**: `EloquentProvider::persist()` called directly still writes the audit entry immediately.
- The rows of the audit root index (see [`#[AuditRoot]`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#-auditroot)) are buffered with the entries, and
  count in `batch_size`: an entry with two roots is three rows.

## 🗜️ Compression

On MySQL and MariaDB, audit tables can become the largest tables of a database: almost all of their size is the
`diffs` column (and `extra_data` when used). The `compression` option stores these two columns compressed:

```php
$configuration = new Configuration([
    'compression' => true,
]);
```

| Platform   | Effect                                                                                  |
|------------|-----------------------------------------------------------------------------------------|
| MariaDB    | `diffs` and `extra_data` are declared `JSON COMPRESSED` (transparent column compression) |
| PostgreSQL | None: large values are already compressed by PostgreSQL (TOAST)                         |
| MySQL      | None: MySQL has no column compression                                                    |
| SQLite     | None                                                                                     |

MariaDB (10.3.2 and later) compresses and decompresses the values transparently: reading audit entries, `JsonFilter`
and JSON functions in SQL work unchanged. Values shorter than `column_compression_threshold` (100 bytes by default)
are stored as is. Compression trades CPU for disk space and I/O: reads served from memory get slower, since every value
has to be decompressed, reads that hit the disk get faster.

New audit tables are created with compressed columns. `SchemaManager::updateAuditSchema()` converts existing audit
tables: altering the columns rewrites the table and compresses the existing entries. Disabling the option and running
`updateAuditSchema()` again converts the columns back, without losing data: the option owns the `COMPRESSED`
attribute of these columns, so a column compressed by hand is converted back too when the option is off. MariaDB is detected from the server
version, so a `mysql` connection to a MariaDB server counts.

## 🗄️ Storage Mapper

When using multiple storage connections, the storage mapper determines where to store audits for each model.

> [!NOTE]
> See [Multi-Database Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/multi-database.md) for detailed information.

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

`enableAuditFor()` throws a `LogicException` for a model that has no audit table (see
[Skipping Disabled Entities](#-skipping-disabled-entities)).

### Enable/Disable Auditing for the Provider

```php
// Stop recording audit entries for every model of the provider (e.g. during an import)
$auditor->disableAuditing($provider);

// Record them again
$auditor->enableAuditing($provider);
```

The auditor refuses to disable its last enabled auditing provider.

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

// Check if auditing is currently active (respects the enabled flag and Auditor::disableAuditing())
$provider->isAudited(App\Model\Post::class);  // bool

// Check if the model has an audit table (false for a disabled model with "skip_disabled_entities")
$provider->hasAuditTable(App\Model\Post::class);  // bool

// Check if a specific field is being audited
$provider->isAuditedField(App\Model\Post::class, 'title');    // true
$provider->isAuditedField(App\Model\Post::class, 'password'); // false (if ignored or not allowlisted)
$provider->isAuditedField($post, 'content');                  // also applies the ignored_columns_resolver
```

## 🔀 Configuration Merging

> [!TIP]
> Configuration from PHP attributes and programmatic config are merged intelligently.

1. PHP attributes on models are loaded first (via `AttributeLoader`)
2. Programmatic configuration (the `entities` array) takes precedence over attributes, option by option
3. The `ignored_columns` and `roots` of both are kept, the `masks` are merged field by field; `audited_columns` only
   exists in the programmatic configuration; `max_age` and `max_entries` win key by key over the `#[Auditable]` values
   (an explicit `null` disables them)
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

- 🏷️ [Attributes Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md)
- 🗄️ [Multi-Database Setup](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/multi-database.md)
- 🛠️ [Schema Management](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/schema.md)
