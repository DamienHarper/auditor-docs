---
title: "Configuration Reference"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/configuration
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/configuration/index.md
---
# Configuration Reference

> **All configuration options available in auditor-laravel**

This section covers all configuration options for auditor-laravel.

## 📁 Configuration File

All configuration is done in `config/auditor.php`, published via:

```bash
php artisan vendor:publish --tag=auditor-config
```

## 🔍 Quick Reference

```php
// config/auditor.php
return [
    'enabled'              => env('AUDITOR_ENABLED', true),
    'timezone'             => env('AUDITOR_TIMEZONE', 'UTC'),
    'connection'           => env('DB_CONNECTION', 'mysql'),
    'storage_connection'   => env('AUDITOR_STORAGE_CONNECTION', null),
    'storage_mapper'       => null,
    'table_prefix'         => env('AUDITOR_TABLE_PREFIX', ''),
    'table_suffix'         => env('AUDITOR_TABLE_SUFFIX', '_audit'),
    'mask_secret'          => env('AUDITOR_MASK_SECRET'),
    'ignored_columns'      => [],
    'ignored_columns_resolver' => null,
    'entity_label_resolver'    => null,
    'root_resolver'            => null,
    'read_scope'               => null,
    'full_snapshot_on_remove'  => env('AUDITOR_FULL_SNAPSHOT_ON_REMOVE', false),
    'skip_disabled_entities'   => env('AUDITOR_SKIP_DISABLED_ENTITIES', false),
    'batch_size'               => env('AUDITOR_BATCH_SIZE', 0),
    'compression'              => env('AUDITOR_COMPRESSION', false),
    'entities'             => [],
    'discover'             => [app_path('Models')],
    'retention'            => [
        'schedule'        => env('AUDITOR_RETENTION_SCHEDULE'),
        'default_max_age' => env('AUDITOR_RETENTION_DEFAULT_MAX_AGE'),
    ],
    'update_schema_on_migrate' => env('AUDITOR_UPDATE_SCHEMA_ON_MIGRATE', true),
    'user_provider'        => null,
    'impersonator_resolver' => null,
    'security_provider'    => null,
    'anonymize_ip'         => env('AUDITOR_ANONYMIZE_IP', false),
    'role_checker'         => null,
    'extra_data_provider'  => null,
    'blame_job_dispatcher' => env('AUDITOR_BLAME_JOB_DISPATCHER', true),

    'viewer' => [
        'enabled'        => env('AUDITOR_VIEWER_ENABLED', false),
        'page_size'      => 50,
        'middleware'     => ['web', 'auth'],
        'prefix'         => 'audit',
        'activity_graph' => [
            'enabled' => env('AUDITOR_VIEWER_ACTIVITY_GRAPH', true),
            'days'    => 30,
            'layout'  => 'bottom',
            'cache'   => ['enabled' => true, 'store' => null, 'ttl' => 300],
        ],
        'access_log'     => [
            'enabled' => env('AUDITOR_VIEWER_ACCESS_LOG', false),
            'channel' => env('AUDITOR_VIEWER_ACCESS_LOG_CHANNEL'),
        ],
    ],
    'change_describers' => [],
];
```

> [!NOTE]
> The callable options (`ignored_columns_resolver`, `entity_label_resolver`, `root_resolver`, `read_scope`, `user_provider`, `impersonator_resolver`,
> `security_provider`, `role_checker`, `extra_data_provider`) take a callable or the name of an invokable class. A class
> is built by the container once, when the configuration is loaded: under Octane, read the request, the user or the
> locale when it is called (`request()`, `Auth::user()`, `app()->getLocale()`) rather than in its constructor. Prefer
> class names to closures: a closure prevents `php artisan config:cache`.

## ⚙️ Global Options

### enabled

| Type   | Default | Description                    |
|--------|---------|--------------------------------|
| `bool` | `true`  | Enable or disable all auditing |

```php
'enabled' => true,
```

Environment values are read as booleans: `AUDITOR_ENABLED=false` (or `0`, `off`, `no`) disables auditing; any other
value leaves it on.

When `false`, no changes are audited until re-enabled at runtime.

### timezone

| Type     | Default | Description                   |
|----------|---------|-------------------------------|
| `string` | `'UTC'` | Timezone for audit timestamps |

```php
'timezone' => 'Europe/Paris',
```

The `created_at` column of the audit entries is written in this timezone, whatever the application's `app.timezone`;
`audit:clean` computes its cutoff in this timezone too. An empty value (`AUDITOR_TIMEZONE=`) means `UTC`; a value
that is not a timezone throws when the configuration is loaded.

### connection

| Type     | Default              | Description                                   |
|----------|----------------------|-----------------------------------------------|
| `string` | `env('DB_CONNECTION')` | Database connection used to listen for changes |

```php
'connection' => 'mysql',
```

This is the connection on which Eloquent model events are tracked.

### storage_connection

| Type            | Default | Description                                          |
|-----------------|---------|------------------------------------------------------|
| `string\|null`  | `null`  | Database connection for storing audit entries        |

```php
'storage_connection' => 'audit_db',
```

When `null`, audit entries are stored on the same connection as `connection`.

> [!NOTE]
> See [Storage Configuration](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/storage.md) for details on using a dedicated audit database.

### storage_mapper

| Type            | Default | Description                                              |
|-----------------|---------|----------------------------------------------------------|
| `callable\|null`| `null`  | Routes entities to specific storage connections          |

Required when you configure multiple storage connections and need custom routing logic.

```php
'storage_mapper' => App\Audit\StorageMapper::class,
```

> [!NOTE]
> See [Storage Configuration](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/storage.md) for details.

### table_prefix / table_suffix

| Option           | Type     | Default    | Description                  |
|------------------|----------|------------|------------------------------|
| `table_prefix`   | `string` | `''`       | Prefix for audit table names |
| `table_suffix`   | `string` | `'_audit'` | Suffix for audit table names |

```php
'table_prefix' => 'audit_',
'table_suffix' => '',
```

Example: Model table `posts` → Audit table `audit_posts`

### mask_secret

| Type           | Default                      | Description                          |
|----------------|------------------------------|--------------------------------------|
| `string\|null` | `env('AUDITOR_MASK_SECRET')` | Secret of the keyed hashes of masks  |

Keys the values of the fields masked with `#[Mask(strategy: MaskStrategy::KeyedHash)]`: required by that strategy,
whose models otherwise throw at their first change. An empty value means no secret.

```dotenv
AUDITOR_MASK_SECRET=change-me
```

> [!TIP]
> See [Entity Attributes](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md#-mask) for `#[Mask]`.

### ignored_columns

| Type    | Default | Description                                          |
|---------|---------|------------------------------------------------------|
| `array` | `[]`    | Columns to ignore globally across all audited models |

```php
'ignored_columns' => [
    'created_at',
    'updated_at',
    'remember_token',
],
```

### ignored_columns_resolver

| Type                     | Default | Description                                                     |
|--------------------------|---------|-----------------------------------------------------------------|
| `callable\|string\|null` | `null`  | Returns the columns to ignore for a given model instance        |

`ignored_columns` and the model options apply to every instance of a model. To decide per instance, implement
`DH\Auditor\Provider\Eloquent\Auditing\IgnoredColumnsResolverInterface` (or pass any callable with its signature):

```php
namespace App\Audit;

use App\Models\Document;
use DH\Auditor\Provider\Eloquent\Auditing\IgnoredColumnsResolverInterface;
use Illuminate\Database\Eloquent\Model;

final class DocumentIgnoredColumns implements IgnoredColumnsResolverInterface
{
    public function __invoke(Model $model): array
    {
        // the content of a draft is not audited
        return $model instanceof Document && $model->is_draft ? ['content'] : [];
    }
}
```

```php
'ignored_columns_resolver' => App\Audit\DocumentIgnoredColumns::class,
```

The resolver can only ignore more columns: it never audits a column ignored by the configuration or left out of
`audited_columns`.

### entity_label_resolver

| Type                     | Default | Description                                                  |
|--------------------------|---------|--------------------------------------------------------------|
| `callable\|string\|null` | `null`  | Builds the label of a model written in the diffs             |

The `source` and `target` blocks of a diff hold a label of the model: its string representation when its class
defines `__toString()`, otherwise `App\Models\Invoice#42`. This option builds it yourself: a callable, or an
invokable class resolved from the container, implementing `DH\Auditor\Contract\EntityLabelResolverInterface`
(`callable(Model): ?string`, null keeps the default label).

```php
'entity_label_resolver' => App\Audit\ModelLabel::class,
```

The label is written in clear when the entries are written: keep masked values out of it. See
[Diff Label Resolvers](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/diff-label-resolvers.md#-labels-of-the-models).

### root_resolver

| Type                     | Default | Description                                                  |
|--------------------------|---------|--------------------------------------------------------------|
| `callable\|string\|null` | `null`  | Extra audit roots of a model that no relation path reaches   |

[`#[AuditRoot]`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md#-auditroot) and the `roots` model option follow relations. When a root cannot be reached
that way (a root computed from several columns, a model of another connection…), this callable returns extra roots of
a model, keyed by a path or a role of your choice (`callable(Model): array<string, ?Model>`):

```php
namespace App\Audit;

use App\Models\Customer;
use App\Models\Payment;
use Illuminate\Database\Eloquent\Model;

final class PaymentRoots
{
    public function __invoke(Model $model): array
    {
        return $model instanceof Payment ? ['customer' => Customer::find($model->meta['customer_id'] ?? null)] : [];
    }
}
```

```php
'root_resolver' => App\Audit\PaymentRoots::class,
```

- It is called for every change of every audited model: return an empty array for a model without extra roots; a
  null root is skipped. Anything else than an array of models keyed by a non-empty string throws, which rolls the
  transaction back. Use names as keys: PHP turns a numeric string such as `'2024'` into an integer, which is refused.
- With a resolver, every audited model counts as having roots: run `audit:schema:update` (or `migrate`) after setting
  it on an application that had no root yet, since writing an entry fails until the index table exists.
- Its roots cannot be replayed by `audit:roots:rebuild`, which keeps them.

### read_scope

| Type                     | Default | Description                                                      |
|--------------------------|---------|------------------------------------------------------------------|
| `callable\|string\|null` | `null`  | Restricts every query of the reader, for instance to one tenant  |

This callable is applied to every query the reader creates: the [viewer](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md), the `Auditor` facade and
the `Reader` (`createQuery()`, `getLastChanges()`, `getFieldHistory()`, the transaction queries…). It receives the
query and the class of the model it reads (`callable(Query $query, string $entity): void`), and adds filters to the
query, for instance to keep the entries written by the members of the current team:

```php
namespace App\Audit;

use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\SimpleFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;

final class TeamScope
{
    public function __invoke(Query $query, string $entity): void
    {
        $members = auth()->user()?->team?->members()->pluck('id')->map(strval(...))->all() ?? [];

        // no member (no user, no team): an id that matches no entry
        $query->addFilter(new SimpleFilter(Query::USER_ID, [] === $members ? [''] : $members));
    }
}
```

```php
'read_scope' => App\Audit\TeamScope::class,
```

To keep the entries of the current tenant, record the tenant in the extra data of the entries with an
[extra data provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/extra-data.md), and filter on it with a `JsonFilter`:

```php
namespace App\Audit;

final class TenantExtraData
{
    public function __invoke(): ?array
    {
        $tenant = auth()->user()?->tenant_id;

        return null === $tenant ? null : ['tenant' => (string) $tenant];
    }
}
```

```php
namespace App\Audit;

use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\JsonFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;

final class TenantScope
{
    public function __invoke(Query $query, string $entity): void
    {
        // strict: refuse to run without native JSON support rather than fall back to approximate LIKE patterns
        $query->addFilter(new JsonFilter('extra_data', 'tenant', (string) auth()->user()?->tenant_id, strict: true));
    }
}
```

```php
'extra_data_provider' => App\Audit\TenantExtraData::class,
'read_scope'          => App\Audit\TenantScope::class,
```

Native JSON support is needed (MySQL 5.7, MariaDB 10.2.3, PostgreSQL 9.4, SQLite 3.38 or later); see
[Filtering by Extra Data](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/extra-data.md#-filtering-by-extra-data-jsonfilter).

- The filters of the scope are ANDed with those of the caller, even on the same column, and `resetQueryPart('filters')`
  keeps them: a caller cannot widen the scope.
- Read the user, the team or the tenant when the scope is called, not in its constructor: the class is built once,
  when the configuration is loaded (see the note on callable options above).
- `audit:export` reads through the reader, so the scope applies to it (read the tenant from the command's context, or
  let the scope through in the console). The other commands do not: `audit:clean` deletes the old entries of every
  tenant, `audit:snapshot` snapshots every row and `audit:roots:rebuild` indexes every entry.

### full_snapshot_on_remove

| Type   | Default | Description                                                       |
|--------|---------|-------------------------------------------------------------------|
| `bool` | `false` | Record the last value of every audited column of a deleted model  |

By default, a `remove` entry only identifies the deleted model (`getDiffSource()`), with empty changes. With this
option (`AUDITOR_FULL_SNAPSHOT_ON_REMOVE=true`), it also records every audited column as `old`, with `new` set to
`null`: the last state of the deleted model is kept. Remove entries get larger.

### skip_disabled_entities

| Type   | Default | Description                                                     |
|--------|---------|-----------------------------------------------------------------|
| `bool` | `false` | No audit table for the models disabled by their configuration   |

A model disabled by its configuration (`'enabled' => false`, `#[Auditable(enabled: false)]`) still gets an audit table,
so that auditing can be turned on at runtime. With this option (`AUDITOR_SKIP_DISABLED_ENTITIES=true`), it gets none:
`audit:schema:update` does not create it, `audit:clean` and the viewer leave the model out.

> [!WARNING]
> An audit table created before the option was turned on is left as it is: it is no longer cleaned by `audit:clean`
> nor shown in the viewer. Clean or drop it yourself, or keep the model enabled while its history matters.

### batch_size

| Type        | Default | Description                                                       |
|-------------|---------|-------------------------------------------------------------------|
| `int` (≥ 0) | `0`     | Write the audit entries of a transaction with multi-row `INSERT`s |

With `0`, each audit entry is written with its own `INSERT`. A positive value (`AUDITOR_BATCH_SIZE=500`) buffers the
audit entries of the database transaction being committed and writes them with multi-row `INSERT`s, right before the
`COMMIT` of the outermost transaction or as soon as `batch_size` rows are buffered: transactions that change many
models make fewer round trips to the database. Values between `100` and `1000` are a good start.

- In a transaction, the entries are still written in the same database transaction, and a failure to write them
  fails the commit, which rolls the transaction back.
- In auto-commit mode (a change made outside of `DB::transaction()`), the entries of the change are written right
  after it, as with `0`, but through the buffer too (so without `id`). The change is already committed then: if its
  entries cannot be written, it stays without them, with or without the option.
- The `LifecycleEvent` payload of a buffered entry gets no `id`, since the entry is not written yet when it is
  persisted. This is why the default stays `0`. Laravel listeners (`Event::listen(LifecycleEvent::class, …)`) are not
  concerned: they run before the entry is written, so they never get an `id`, with or without the option. Only a
  listener added to the auditor's Symfony `EventDispatcher` with a priority below `-1000000`, or another storage
  provider, can read `$payload['id']`: keep `0` if yours does.
- The value must be an integer of at least `0` (a string of digits from the environment is fine, leading zeros and
  surrounding spaces included, and an empty string means `0`); anything else, a number larger than PHP can hold
  included, throws when the configuration is loaded.

See the provider's
[Batch INSERT](https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/providers/eloquent/configuration.md#-batch-insert)
documentation for the per-statement limits and `max_allowed_packet` on MySQL and MariaDB.

### compression

| Type   | Default | Description                                                          |
|--------|---------|----------------------------------------------------------------------|
| `bool` | `false` | Store the `diffs` and `extra_data` columns compressed (MariaDB only) |

On MySQL and MariaDB, audit tables can become the largest tables of a database, almost entirely because of the
`diffs` column. On **MariaDB**, this option (`AUDITOR_COMPRESSION=true`) declares `diffs` and `extra_data` as
compressed columns (`JSON COMPRESSED`): MariaDB compresses and decompresses them transparently, so the viewer, the
`Reader`, `JsonFilter` and JSON functions in SQL keep working unchanged. Compression trades CPU for disk space and
I/O: reads served from memory get slower, reads that hit the disk get faster.

The option has no effect on other platforms: PostgreSQL already compresses large values (TOAST), MySQL and SQLite
have no column compression. MariaDB is detected from the server version, so a `mysql` connection to a MariaDB server
counts.

New audit tables are created compressed. **Existing audit tables are converted** by the next schema update:

```bash
php artisan audit:schema:update
```

`php artisan migrate` does it too, unless [`update_schema_on_migrate`](#update_schema_on_migrate) is off. Converting
rewrites the table, which takes a while on large audit tables. Turning the option off and updating the schema again
converts the columns back, without losing data.

### entities

| Type    | Default | Description                        |
|---------|---------|------------------------------------|
| `array` | `[]`    | Models to audit and their options  |

```php
'entities' => [
    // Simple: all defaults
    App\Models\User::class => [],

    // With options
    App\Models\Post::class => [
        'enabled'         => true,
        'ignored_columns' => ['view_count'],
        'roles'           => [
            'view' => ['admin', 'auditor'],
        ],
    ],

    // Only these columns are audited
    App\Models\Order::class => [
        'audited_columns' => ['status', 'total', 'customer_id'],
    ],
],
```

**Entity options:**

| Option            | Type     | Default | Description                                         |
|-------------------|----------|---------|-----------------------------------------------------|
| `enabled`         | `bool`   | `true`  | Enable/disable auditing for the model               |
| `ignored_columns` | `array`  | `[]`    | Columns to ignore for this model                    |
| `audited_columns` | `?array` | `null`  | Allowlist: only these columns are audited (`null`: all) |
| `roles.view`      | `array`  | `[]`    | Gate abilities required to view audits              |
| `diff_label_resolvers` | `array` | `[]` | Label resolvers, `field => resolver class` (see [Diff Label Resolvers](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/diff-label-resolvers.md)) |
| `roots`           | `array`  | `[]`    | Audit root paths, added to those of [`#[AuditRoot]`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md#-auditroot) |
| `max_age`         | `?string` | `null` | Retention: entries older than this ISO 8601 duration are deleted by `audit:clean` (see [Retention](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/retention.md)) |
| `max_entries`     | `?int`   | `null`  | Retention: only the N most recent entries are kept by `audit:clean` (digits accepted) |

**Audited columns.** A column is audited when it is not in the global `ignored_columns`, not in the model
`ignored_columns` nor marked with `#[Ignore]`, listed in `audited_columns` (when set) and not returned by the
`ignored_columns_resolver` for that instance. Ignoring always wins over the allowlist.

- With `audited_columns`, an update that only changes other columns writes no audit entry; inserts and removals are
  still audited. `'audited_columns' => []` only records inserts and removals.
- In `config('auditor.entities')`, `ignored_columns` and `audited_columns` must be arrays of column names, as the
  global `ignored_columns`, `roots` an array of relation paths, and `diff_label_resolvers` must map field names to
  resolvers: anything else throws when the configuration is loaded.

**JSON columns.** A column cast to JSON (`array`, `json`, `object`, `collection`, `AsArrayObject`, `AsCollection`) is
recorded as a deep diff: only the keys that changed, nested like the value, and the field is listed under
`deep_diffs` (`$entry->isDeepDiff('options')`). Encrypted casts and masked fields keep their raw value. Keys that only
changed order are not a change.

> [!TIP]
> You can also configure entities via PHP attributes on the model class. See [Entity Attributes](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md).

### discover

| Type    | Default                | Description                                            |
|---------|------------------------|--------------------------------------------------------|
| `array` | `[app_path('Models')]` | Directories scanned for the models marked `#[Auditable]` |

The models found there (subdirectories included) are added to `entities`; a listed model keeps its options. Only
concrete Eloquent models that declare `#[Auditable]` are taken, `#[Auditable(enabled: false)]` included. An empty
array turns the discovery off.

```php
'discover' => [
    app_path('Models'),
    base_path('modules/Billing/Models'),
],
```

Only the files that contain `Auditable` are parsed, and their classes autoloaded: a model must follow the autoload
mapping of Composer (PSR-4), and a file that fails to load is skipped. Without cache, the directories are scanned at
every request: `php artisan optimize` caches the list (`auditor:cache`, written to `bootstrap/cache/auditor.php`) and
`optimize:clear` removes it (`auditor:clear`). While the cache exists, the directories are not scanned: rebuild it
whenever you add or remove `#[Auditable]` or change `discover`.

### update_schema_on_migrate

| Type   | Default | Description                                               |
|--------|---------|-----------------------------------------------------------|
| `bool` | `true`  | Create or update the audit tables after `php artisan migrate` |

The audit tables follow the configuration of the models, not the migrations: they are updated once the migrations
have run, and also when none was pending (a model newly audited). Rollbacks, `--pretend` and the migrations of
another connection than the one of the audited models (`--database=…`, tenant databases) leave them alone. Set it to `false`
(`AUDITOR_UPDATE_SCHEMA_ON_MIGRATE=false`) to run `php artisan audit:schema:update` yourself.

### retention

| Option                      | Type      | Default | Description                                                                |
|-----------------------------|-----------|---------|----------------------------------------------------------------------------|
| `retention.schedule`        | `?string` | `null`  | Cron expression (`'0 3 * * *'`, `'@daily'`) that schedules the pruning     |
| `retention.default_max_age` | `?string` | `null`  | ISO 8601 duration applied by the scheduled pruning to the models without `max_age` |

Nothing is deleted automatically unless `schedule` is set (`AUDITOR_RETENTION_SCHEDULE="0 3 * * *"`). The scheduled
run applies the retention policies of the models only. See [Retention](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/retention.md).

### user_provider

| Type             | Default | Description                                     |
|------------------|---------|-------------------------------------------------|
| `callable\|string\|null` | `null` | Override the default `UserProvider` |

```php
'user_provider' => App\Audit\CustomUserProvider::class,
```

When `null`, the built-in `UserProvider` is used (resolves `Auth::user()`).

`user_provider`, `impersonator_resolver`, `security_provider`, `role_checker`, `extra_data_provider` and `ignored_columns_resolver` take a callable, or the name of an invokable class, resolved
from the service container (its constructor dependencies are injected). Any other value throws an
`InvalidArgumentException` when auditor starts.

> [!TIP]
> See [User Provider Customization](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/user-provider.md) for creating custom providers.

### impersonator_resolver

| Type                    | Default | Description                                           |
|-------------------------|---------|-------------------------------------------------------|
| `callable\|string\|null` | `null`  | Returns the user impersonating the authenticated one |

Laravel has no impersonation of its own: the resolver returns the impersonator (an `Authenticatable`) or `null`, and
the built-in `UserProvider` stores it as the `impersonator` of the blame (`id`, `username`, `fqdn`). With
[lab404/laravel-impersonate](https://github.com/404labfr/laravel-impersonate):

```php
'impersonator_resolver' => static function (): ?Illuminate\Contracts\Auth\Authenticatable {
    $manager = app('impersonate');

    return $manager->isImpersonating() ? $manager->getImpersonator() : null;
},
```

A closure prevents `php artisan config:cache`: put the resolver in an invokable class and give its name instead.

### security_provider

| Type                    | Default | Description                                        |
|-------------------------|---------|----------------------------------------------------|
| `callable\|string\|null` | `null`  | Override the default `SecurityProvider`            |

When `null`, the built-in `SecurityProvider` records the client IP (`Request::ip()`) and the guard of the HTTP
request, and nothing outside a request. See [Security Provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/security-provider.md).

### anonymize_ip

| Type   | Default | Description                                   |
|--------|---------|-----------------------------------------------|
| `bool` | `false` | Store the client IP anonymized                |

The client IP returned by the security provider, built-in or custom, is recorded through Symfony's
`IpUtils::anonymize()` (`AUDITOR_ANONYMIZE_IP=true`): the last byte of an IPv4 address and the last 8 bytes of an IPv6
address are set to zero (`192.168.1.42` is stored as `192.168.1.0`); an IPv4-mapped IPv6 address is treated as IPv4
(`::ffff:192.168.1.42` is stored as `::ffff:192.168.1.0`). A client address that is not an IP (`unix:` behind a socket)
is recorded as it is. The IP addresses recorded before are left as they are.

### role_checker

| Type             | Default | Description                                     |
|------------------|---------|-------------------------------------------------|
| `callable\|string\|null` | `null` | Override the default `RoleChecker` |

```php
'role_checker' => App\Audit\CustomRoleChecker::class,
```

When `null`, the built-in `RoleChecker` is used (delegates to `Gate::allows()`). Without authenticated user, a model
that sets abilities is refused.

> [!TIP]
> See [Role Checker Customization](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/role-checker.md) for creating custom checkers.

### extra_data_provider

| Type             | Default | Description                                          |
|------------------|---------|------------------------------------------------------|
| `callable\|string\|null` | `null` | Injects custom context into every audit entry |

```php
'extra_data_provider' => App\Audit\ExtraDataProvider::class,
```

The callable must return `?array`. The built-in `DH\AuditorLaravel\ExtraData\ExtraDataProvider` records the name of the
route of the HTTP request (`{"route": "posts.update"}`), as auditor-bundle's.

> [!TIP]
> See [Extra Data](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/extra-data.md) for details and examples.

### blame_job_dispatcher

| Type   | Default | Description                                                    |
|--------|---------|----------------------------------------------------------------|
| `bool` | `true`  | Blame the user who dispatched a queued job for its changes     |

The user is added to the hidden data of Laravel's [Context](https://laravel.com/docs/context), which travels in the
payload of the job (`AUDITOR_BLAME_JOB_DISPATCHER=false` to turn it off). See [Blame Context](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/blame-context.md#-queued-jobs).

## 👁️ Viewer Options

All options under the `viewer` key:

### viewer.enabled

| Type   | Default | Description             |
|--------|---------|-------------------------|
| `bool` | `false` | Enable the audit viewer |

```php
'viewer' => [
    'enabled' => true,
],
```

Environment values are read as booleans (`true`, `1`, `on`, `yes`; `false`, `0`, `off`, `no`, empty), so
`AUDITOR_VIEWER_ENABLED=1` enables the viewer. Any other value disables it.

### viewer.page_size

| Type  | Default | Description              |
|-------|---------|--------------------------|
| `int` | `50`    | Actions per page of the viewer, and of the `<x-auditor::history>` component by default |

An integer string (`'25'`) is accepted; a value below 1 or not an integer falls back to 50.

### viewer.middleware

| Type    | Default           | Description                              |
|---------|-------------------|------------------------------------------|
| `array` | `['web', 'auth']` | Middleware applied to viewer routes      |

```php
'viewer' => [
    'middleware' => ['web', 'auth', 'verified'],
],
```

The `viewAudit` gate, when it is defined, is checked after them on every page: see
[Access Control](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md#-access-control).

### viewer.prefix

| Type     | Default   | Description                     |
|----------|-----------|---------------------------------|
| `string` | `'audit'` | URL prefix for viewer routes    |

```php
'viewer' => [
    'prefix' => 'admin/audit',
],
```

Result: viewer available at `/admin/audit`.

### viewer.activity_graph

| Type          | Default | Description                                   |
|---------------|---------|-----------------------------------------------|
| `array\|bool` | see below | Activity graph of the overview page         |

```php
'viewer' => [
    'activity_graph' => [
        'enabled' => env('AUDITOR_VIEWER_ACTIVITY_GRAPH', true),
        'days'    => 30,          // 1 to 30
        'layout'  => 'bottom',    // or 'inline'
        'cache'   => [
            'enabled' => true,
            'store'   => null,    // a store of config/cache.php, null for the default one
            'ttl'     => 300,     // seconds
        ],
    ],
],
```

`false` (or `'activity_graph' => env(…)` set to `0`, `off`…) hides the graph; `'cache' => false` turns its cache off.
A missing or null key keeps its default, a `days` value out of range is brought back to 1 or 30, an unknown layout
falls back to `bottom`. See [Activity Graph](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md#-activity-graph).

### viewer.access_log

| Type          | Default | Description                                                         |
|---------------|---------|---------------------------------------------------------------------|
| `array\|bool` | off     | One log line per request of the viewer and of the export            |

```php
'viewer' => [
    'access_log' => [
        'enabled' => env('AUDITOR_VIEWER_ACCESS_LOG', false),
        'channel' => env('AUDITOR_VIEWER_ACCESS_LOG_CHANNEL'),   // a channel of config/logging.php, null for the default one
    ],
],
```

`true` (or `AUDITOR_VIEWER_ACCESS_LOG` set to `1`, `on`…) turns it on, in the default channel; an empty channel is the
default one. See [Access Log](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md#access-log).

## 💬 change_describers

| Type    | Default | Description                                         |
|---------|---------|-----------------------------------------------------|
| `array` | `[]`    | Classes that tell the changes of a model in phrases |

```php
'change_describers' => [
    App\Audit\InitiativeDescriber::class,
],
```

Each class implements `DH\AuditorLaravel\History\ChangeDescriberInterface` and carries
`#[DH\AuditorLaravel\Attribute\AsChangeDescriber]` (the model, and optionally the attribute, it describes). Anything
else, or two describers of the same changes, throws when the viewer first builds its phrases. See
[Phrases](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md#with-php).

## 📝 Complete Example

```php
// config/auditor.php
return [
    'enabled'  => true,
    'timezone' => 'Europe/Paris',

    'connection'         => env('DB_CONNECTION', 'mysql'),
    'storage_connection' => null,

    'table_prefix' => '',
    'table_suffix' => '_audit',

    'ignored_columns' => [
        'created_at',
        'updated_at',
        'remember_token',
    ],

    'entities' => [
        App\Models\User::class => [
            'roles' => ['view' => ['admin']],
        ],

        App\Models\Post::class => [
            'ignored_columns' => ['view_count'],
        ],

        App\Models\Comment::class => [],
    ],

    'user_provider'       => null,
    'role_checker'        => null,
    'extra_data_provider' => null,

    'viewer' => [
        'enabled'    => true,
        'page_size'  => 100,
        'middleware' => ['web', 'auth'],
        'prefix'     => 'audit',
    ],
];
```

## 🔐 Using Environment Variables

```php
'enabled'            => env('AUDITOR_ENABLED', true),
'timezone'           => env('AUDITOR_TIMEZONE', 'UTC'),
'connection'         => env('DB_CONNECTION', 'mysql'),
'storage_connection' => env('AUDITOR_STORAGE_CONNECTION', null),
'table_prefix'       => env('AUDITOR_TABLE_PREFIX', ''),
'table_suffix'       => env('AUDITOR_TABLE_SUFFIX', '_audit'),
'batch_size'         => env('AUDITOR_BATCH_SIZE', 0),
'compression'        => env('AUDITOR_COMPRESSION', false),
```

Corresponding `.env` entries:

```dotenv
AUDITOR_ENABLED=true
AUDITOR_TIMEZONE=Europe/Paris
AUDITOR_STORAGE_CONNECTION=audit_db
AUDITOR_VIEWER_ENABLED=true
AUDITOR_BATCH_SIZE=500
AUDITOR_COMPRESSION=false
```

---

## 🚀 Next Steps

- 🏷️ [Entity Attributes](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md) - Configure models with PHP attributes
- 🗄️ [Storage Configuration](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/storage.md) - Multi-database setup
- 🔧 [Customization](https://damienharper.github.io/auditor-docs/auditor-laravel/customization.md) - Custom providers
