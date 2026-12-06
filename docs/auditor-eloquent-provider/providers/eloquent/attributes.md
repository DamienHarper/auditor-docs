# Attributes Reference

> **Configure model auditing with PHP 8 attributes**

Auditor uses PHP 8 attributes to configure Eloquent model auditing. These attributes are defined in the `damienharper/auditor` core library and are shared across all providers.

## 📋 Overview

| Attribute       | Target   | Description                               |
|-----------------|----------|-------------------------------------------|
| `#[Auditable]`  | Class    | Marks a model for auditing                |
| `#[Ignore]`     | Property | Excludes a property from auditing         |
| `#[Security]`   | Class    | Defines who can view model audits         |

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

| Parameter  | Type   | Default | Description                        |
|------------|--------|---------|------------------------------------|
| `enabled`  | `bool` | `true`  | Whether auditing is enabled        |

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
- `MaskStrategy::KeyedHash` is keyed with the `mask_secret` option of the provider [configuration](configuration.md):
  equal values give equal hashes, so the entries of one value can be found without storing it.
- The masks are checked when the configuration is loaded, at the first event of an audited model and before anything
  is written: an unknown strategy, or a `keyed_hash` mask without a secret, throws an `InvalidArgumentException`.
- Only the values in the diffs are masked: a value written elsewhere, such as in the label of the model (its own
  `__toString()`), is not.
- The `masks` model option sets masks without attributes (`'masks' => ['email' => 'keyed_hash']`); it is merged
  field by field with the attributes.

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
- `updateAuditSchema()` creates the `audit_root` index table (see [Schema Management](schema.md#the-audit-root-index)),
  and `Reader::getAuditsByRoot()` reads the history of a root (see [Querying](../../querying/index.md)).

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

- ⚙️ [Configuration Reference](configuration.md)
- 🔍 [Querying Audits](../../querying/index.md)
- 🛡️ [Role Checker Configuration](../../configuration/role-checker.md)
