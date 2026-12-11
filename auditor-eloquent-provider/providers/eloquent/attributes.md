---
title: "Attributes Reference"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/providers/eloquent/attributes.md
---
# Attributes Reference

> **Configure model auditing with PHP 8 attributes**

Auditor uses PHP 8 attributes to configure Eloquent model auditing. These attributes are defined in the `damienharper/auditor` core library and are shared across all providers.

## 📋 Overview

| Attribute       | Target   | Description                               |
|-----------------|----------|-------------------------------------------|
| `#[Auditable]`  | Class    | Marks a model for auditing                |
| `#[Ignore]`     | Property | Excludes a property from auditing         |
| `#[Security]`   | Class    | Defines who can view model audits         |
| `#[Mask]`       | Property or class | Records a change without its values |
| `#[DiffLabel]`  | Property or class | Records the values of a field with a readable label |
| `#[AuditRoot]`  | Class    | Indexes the entries under a root model    |

## 📝 #[Auditable]

Marks an Eloquent model as auditable.

### Namespace

```php
use DH\Auditor\Attribute\Auditable;
```

### Usage

```php
<?php

use DH\Auditor\Attribute\Auditable;
use Illuminate\Database\Eloquent\Model;

#[Auditable]
class Post extends Model
{
    // Model will be audited
}
```

### Parameters

| Parameter    | Type      | Default | Description                                                                         |
|--------------|-----------|---------|-------------------------------------------------------------------------------------|
| `enabled`    | `bool`    | `true`  | Whether auditing is enabled                                                         |
| `maxAge`     | `?string` | `null`  | Retention: entries older than this ISO 8601 duration are deleted by `RetentionPruner` |
| `maxEntries` | `?int`    | `null`  | Retention: only the N most recent entries are kept by `RetentionPruner`             |

### Examples

```php
// Auditing enabled (default)
#[Auditable]
class Post extends Model {}

// Explicitly enabled
#[Auditable(enabled: true)]
class Post extends Model {}

// Disabled by default (can be enabled at runtime)
#[Auditable(enabled: false)]
class DraftPost extends Model {}
```

```php
// Keep 7 years of history, whatever the default cutoff of the cleanup
#[Auditable(maxAge: 'P7Y')]
class Payment extends Model {}

// Keep the 10,000 most recent entries (on top of the default cutoff)
#[Auditable(maxEntries: 10_000)]
class Session extends Model {}
```

`maxAge` must be an ISO 8601 duration greater than zero and `maxEntries` a positive integer. Both default to `null` (no
policy). A policy given in the configuration (`max_age` / `max_entries` model options) overrides the attribute value
key by key, and an explicit `null` disables it. See [Retention](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/schema.md#-retention-snapshots-and-export) for how
policies are applied.

A model disabled by default still gets an audit table, so that auditing can be enabled for it at runtime. If you
never do that, the [`skip_disabled_entities`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md#-skipping-disabled-entities) option leaves it without
an audit table.

### Enabling/Disabling at Runtime

```php
$configuration = $provider->getConfiguration();

$configuration->disableAuditFor(Post::class);
$configuration->enableAuditFor(Post::class);
```

## 🚫 #[Ignore]

Excludes a property from being tracked in audits.

### Namespace

```php
use DH\Auditor\Attribute\Ignore;
```

### Usage

```php
<?php

use DH\Auditor\Attribute\Auditable;
use DH\Auditor\Attribute\Ignore;
use Illuminate\Database\Eloquent\Model;

#[Auditable]
class User extends Model
{
    protected $fillable = ['name', 'email', 'password'];

    #[Ignore]  // Password changes won't be logged
    protected string $password = '';

    #[Ignore]  // Tokens shouldn't be in audit logs
    protected ?string $remember_token = null;
}
```

### On the class

Eloquent models seldom declare a property per column: put `#[Ignore]` on the class and name the field. The attribute
is repeatable:

```php
#[Auditable]
#[Ignore(field: 'password')]
#[Ignore(field: 'remember_token')]
class User extends Model {}
```

### Parameters

| Parameter | Type      | Default | Description                                               |
|-----------|-----------|---------|-----------------------------------------------------------|
| `field`   | `?string` | `null`  | Field to ignore; required on the class, left out on a property |

### Common Use Cases

```php
#[Auditable]
class User extends Model
{
    // Security-sensitive fields
    #[Ignore]
    protected string $password = '';

    #[Ignore]
    protected ?string $remember_token = null;

    #[Ignore]
    protected ?string $two_factor_secret = null;

    // Frequently changing but low-value fields
    #[Ignore]
    protected ?int $login_count = null;

    #[Ignore]
    protected ?\DateTimeInterface $last_activity_at = null;
}
```

### Inheritance

The `#[Ignore]` attribute is inherited through the class hierarchy:

```php
#[Auditable]
class BaseModel extends Model
{
    #[Ignore]
    protected ?string $internal_cache = null;
}

class Post extends BaseModel
{
    // internal_cache is also ignored here
}
```

## 🙈 #[Mask]

Records the change of a field without its values: the entry tells that the field changed, its old and new values are
replaced.

### Namespace

```php
use DH\Auditor\Attribute\Mask;
use DH\Auditor\Masking\MaskStrategy;
```

### Usage

```php
#[Auditable]
#[Mask(field: 'password')]                                        // stored as "***"
#[Mask(field: 'email', strategy: MaskStrategy::KeyedHash)]         // stored as an HMAC-SHA256
class User extends Model {}
```

### Parameters

| Parameter  | Type           | Default               | Description                                              |
|------------|----------------|-----------------------|----------------------------------------------------------|
| `strategy` | `MaskStrategy` | `MaskStrategy::Hidden`| `Hidden` stores `"***"`, `KeyedHash` an HMAC-SHA256 of the value |
| `field`    | `?string`      | `null`                | Field to mask; required on the class, left out on a property |

- `null` stays `null`, and the values are compared before being masked: a change from one hidden value to another is
  still recorded.
- `MaskStrategy::KeyedHash` is keyed with the `mask_secret` option of the provider [configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md):
  equal values give equal hashes, so the entries of one value can be found without storing it.
- The masks are checked when the configuration is loaded, at the first event of an audited model and before anything
  is written: an unknown strategy, or a `keyed_hash` mask without a secret, throws an `InvalidArgumentException`.
- Only the values in the diffs are masked: a value written elsewhere, such as in the label of the model (its own
  `__toString()` or the `entity_label_resolver`), is not.
- A masked field gets no `#[DiffLabel]` label, and a masked JSON field no deep diff.
- The `masks` model option sets masks without attributes (`'masks' => ['email' => 'keyed_hash']`); it is merged
  field by field with the attributes.

## 🏷️ #[DiffLabel]

Without `#[DiffLabel]`, a change from category 1 to category 2 stores:

```json
{"category_id": {"new": 2, "old": 1}}
```

With `#[DiffLabel]`, the same change stores:

```json
{"category_id": {"new": {"value": 2, "label": "Electronics"}, "old": {"value": 1, "label": "Books"}}}
```

Labels are resolved when the entries are written and stored in the JSON: they stay accurate even if the referenced
record is later renamed or deleted.

### Namespace

```php
use DH\Auditor\Attribute\DiffLabel;
```

### Usage

```php
#[Auditable]
#[DiffLabel(resolver: CategoryResolver::class, field: 'category_id')]
class Product extends Model {}
```

The resolver must implement `DiffLabelResolverInterface`. Return `null` to store the plain value:

```php
use DH\Auditor\Contract\DiffLabelResolverInterface;

final class CategoryResolver implements DiffLabelResolverInterface
{
    private const array LABELS = [1 => 'Books', 2 => 'Electronics', 3 => 'Clothing'];

    public function __invoke(mixed $value): ?string
    {
        return self::LABELS[$value] ?? null;
    }
}
```

### Parameters

| Parameter  | Type      | Required          | Description                                             |
|------------|-----------|-------------------|---------------------------------------------------------|
| `resolver` | `string`  | Yes               | FQCN of the `DiffLabelResolverInterface` implementation |
| `field`    | `?string` | On the class only | Name of the field; leave it out on a property           |

- The attribute is repeatable on the class, once per field. A property-level `#[DiffLabel]` wins over a class-level
  one of the same class for the same field (leave `field` out on a property: naming it throws an
  `InvalidArgumentException`), and the attributes of a class win over the ones it inherits.
- The `diff_label_resolvers` model option sets resolvers without attributes
  (`'diff_label_resolvers' => ['category_id' => CategoryResolver::class]`); it is merged field by field with the
  attributes.
- Labels apply to the field diffs of `insert` and `update` entries, not to JSON deep diffs nor to the
  `full_snapshot_on_remove` snapshot. A null value gets no label.
- A resolver runs when the entries are written (at the commit, or right after the change in auto-commit mode): it
  must not write to the audited connection, and an exception it throws rolls the transaction back.

### Wiring resolvers

Resolvers are looked up through a PSR-11 container, by the FQCN given to the attribute. Set it on the provider:

```php
use Psr\Container\ContainerInterface;

$provider->setDiffLabelResolverLocator($container); // any ContainerInterface keyed by the resolver FQCN
```

Without a container, or when `has()` returns false for a resolver, the values are stored without label. Note that
the `has()` of the Laravel container only knows the bound services: bind the resolvers, or give a container of your
own.

## 🌳 #[AuditRoot]

Indexes the entries of the model under a root model, so that the history of the root also shows the changes made to
its satellites (the comments of a post, the lines of an order…).

### Namespace

```php
use DH\Auditor\Attribute\AuditRoot;
```

### Usage

```php
#[Auditable]
#[AuditRoot('post')]          // the post of the comment
#[AuditRoot('post.author')]   // and the author of that post
class Comment extends Model
{
    public function post(): BelongsTo
    {
        return $this->belongsTo(Post::class);
    }
}
```

- The path is a chain of single-valued relation methods: `belongsTo`, `hasOne`, `morphOne`, `morphTo` and
  `hasOneThrough`. A collection relation (`hasMany`, `belongsToMany`…) throws an `InvalidArgumentException`.
- The attribute is repeatable. A path whose value is null is skipped.
- The roots are resolved when the change is recorded (before the row is deleted, for a removal). When an update
  changes the foreign key of the first relation of a path, the entry belongs to the root it leaves and to the root it
  joins.
- A relation that is not loaded is queried without being set on the model, so `Model::preventLazyLoading()` does not
  get in the way. The query ignores the global scopes of the related model (soft deletes, tenancy…): a root that is
  out of scope is still a root.
- The `roots` model option sets roots without attributes (`'roots' => ['post']`); its paths are added to those of the
  attributes.
- `updateAuditSchema()` creates the `audit_root` index table (see [Schema Management](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/schema.md#the-audit-root-index)),
  and `Reader::createRootQuery()` reads the history of a root (see [Querying](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md#-history-of-an-audit-root)).

### Roots without a path: `root_resolver`

When a root cannot be reached by a chain of relations (a root computed from several columns, a model of another
connection…), the `root_resolver` option of the provider returns extra roots of a model, keyed by a path or a role
of your choice:

```php
use Illuminate\Database\Eloquent\Model;

$configuration = new Configuration([
    'root_resolver' => static fn (Model $model): array => $model instanceof App\Models\Payment
        ? ['customer' => App\Models\Customer::find($model->meta['customer_id'] ?? null)]
        : [],
]);

// or later (null removes it)
$configuration->setRootResolver(null);
```

- It is called for every change of every audited model, when the change is recorded (before the row is deleted, for
  a removal), and its roots are added to those of the paths. Return an empty array for a model without extra roots;
  a null root is skipped. Anything else than an array of models keyed by a non-empty string throws an
  `\UnexpectedValueException` from the model event: inside a transaction it rolls the transaction back, in
  auto-commit mode the row is already written (removals excepted) and has no audit entry.
- The key of a root that is not saved yet is read when the entries are written: a root saved later in the same
  transaction is indexed, one that is never saved is not.
- With a root resolver, every audited model counts as having roots: `updateAuditSchema()` creates the index table and
  `createRootQuery()` reads every audit table. Run `updateAuditSchema()` again after setting a resolver on an
  application that had no root yet: until the index table exists, writing an entry with resolver roots fails.
- Use names as keys: PHP turns a numeric string key such as `'2024'` into an integer, which is refused.

### Rebuilding the index

`RootIndexRebuilder` indexes existing entries under their roots, for instance after adding a root path to a model
whose entries already exist, or after upgrading legacy audit tables:

```php
use DH\Auditor\Provider\Eloquent\Auditing\Root\RootIndexRebuilder;

$results = new RootIndexRebuilder($provider)->rebuild();                    // every model with root paths
$results = new RootIndexRebuilder($provider)->rebuild([Comment::class], dryRun: true);

// ['comments_audit' => ['entries' => 120, 'rows' => 42, 'legacy' => 0, 'unreadable' => 0]]
```

- The diffs are replayed: the foreign key of the first relation of a path is read from the diffs of the model, the
  next relations from the audit history of the models the path goes through, as they were when each entry was
  written. Within a transaction, the next relations take the last value the transaction gave them: the entries do
  not tell in which order the changes of a transaction were made, whereas the roots written at the time follow that
  order.
- Legacy (schema v1) entries are not indexed, but their foreign keys are read, so that the entries that follow them
  find their roots. A model whose foreign key was never recorded (it was created before it was audited, and the key
  never changed since) has no root to replay.
- Only `belongsTo` and `morphTo` relations can be replayed, since their foreign key is a column of the model. A path
  through a `hasOne`, `morphOne` or `hasOneThrough` relation, through a model that is not audited, or whose foreign
  key is ignored or masked is not indexed. A `belongsTo` relation with another owner key than the key of the related
  model is resolved through its current row: a row that is gone is not indexed.
- Only missing rows are written and no row is ever deleted, so a rebuild can be run again safely, and rows of a
  `root_resolver` (which cannot be replayed) or written by hand are kept.
- The rows are written by chunks of 500 while the audit table is read: the memory used grows with the number of
  audited objects (their foreign keys), not with the number of entries.
- The result gives, by audit table, the entries read, the rows written (to write, with `dryRun`), the entries skipped
  because they are legacy (schema v1) or have no transaction id, and the entries whose diffs cannot be decoded.
- An unknown model throws an `InvalidArgumentException`.

## 🔐 #[Security]

Defines which roles are allowed to view audits for a model.

### Namespace

```php
use DH\Auditor\Attribute\Security;
```

### Usage

```php
<?php

use DH\Auditor\Attribute\Auditable;
use DH\Auditor\Attribute\Security;
use Illuminate\Database\Eloquent\Model;

#[Auditable]
#[Security(view: ['ROLE_ADMIN'])]
class User extends Model
{
    // Only users with ROLE_ADMIN can view User audits
}
```

### Parameters

| Parameter | Type            | Required | Description                              |
|-----------|-----------------|----------|------------------------------------------|
| `view`    | `array<string>` | Yes      | Array of roles allowed to view audits    |

### Examples

```php
// Single role
#[Security(view: ['ROLE_ADMIN'])]
class User extends Model {}

// Multiple roles (any of them grants access)
#[Security(view: ['ROLE_ADMIN', 'ROLE_AUDITOR', 'ROLE_COMPLIANCE'])]
class Order extends Model {}
```

### How It Works

The role checker callback is invoked when the `Reader` creates a query:

1. `Reader::createQuery()` is called for a model
2. The role checker receives the model class and `'view'` scope
3. If the role checker returns `false`, an `AccessDeniedException` is thrown

```php
$configuration->setRoleChecker(function (string $entity, string $scope) use ($provider): bool {
    $entities = $provider->getConfiguration()->getEntities();

    if (!isset($entities[$entity]['roles'][$scope])) {
        return true;
    }

    foreach ($entities[$entity]['roles'][$scope] as $role) {
        if ($this->currentUserHasRole($role)) {
            return true;
        }
    }

    return false;
});
```

## 📄 Complete Example

```php
<?php

namespace App\Model;

use DH\Auditor\Attribute\Auditable;
use DH\Auditor\Attribute\Ignore;
use DH\Auditor\Attribute\Security;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Auditable]
#[Security(view: ['ROLE_ADMIN', 'ROLE_USER_AUDITOR'])]
class User extends Model
{
    protected $table = 'users';

    protected $fillable = [
        'name',
        'email',
        'roles',
    ];

    #[Ignore]  // Don't audit password changes (security)
    protected string $password = '';

    #[Ignore]  // Don't audit tokens
    protected ?string $remember_token = null;

    #[Ignore]  // Don't audit two-factor secrets
    protected ?string $two_factor_secret = null;

    #[Ignore]  // Frequent updates, low audit value
    protected ?\DateTimeInterface $last_login_at = null;

    public function posts(): HasMany
    {
        return $this->hasMany(Post::class);
    }
}
```

## 🔀 Combining with Programmatic Configuration

> [!TIP]
> Attributes can be combined with or overridden by programmatic configuration.

A model listed in the `entities` option is audited without `#[Auditable]`, and its other attributes (`#[Ignore]`,
`#[Mask]`, `#[Security]`, `#[AuditRoot]`) still apply. `#[Auditable]` only adds a model that the configuration does not
list.

```php
use DH\Auditor\Provider\Eloquent\Configuration;

$configuration = new Configuration([
    'entities' => [
        // Override the Security attribute — more restrictive
        User::class => [
            'roles' => ['view' => ['ROLE_SUPER_ADMIN']],
        ],

        // Add additional ignored columns on top of attribute-defined ones
        Post::class => [
            'ignored_columns' => ['view_count'],
        ],

        // Completely disable auditing despite #[Auditable]
        DraftPost::class => [
            'enabled' => false,
        ],
    ],
]);
```

## ✅ Best Practices

1. **Always ignore sensitive data** - Passwords, tokens, secrets, two-factor keys
2. **Use `#[Security]` for sensitive models** - Users, payments, orders, etc.
3. **Consider ignoring high-frequency low-value columns** - `last_activity_at`, counters
4. **Apply the principle of least privilege** - Start restrictive, relax as needed

> [!WARNING]
> Never audit password fields or authentication tokens. Always use `#[Ignore]` on all security-sensitive properties.

---

## Next Steps

- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md)
- 🔍 [Querying Audits](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md)
- 🛡️ [Role Checker Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/role-checker.md)
