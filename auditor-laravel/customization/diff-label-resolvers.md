---
title: "Diff Label Resolvers"
description: "Store readable labels next to raw values in audit diffs with #[DiffLabel] resolvers built by the Laravel container, and label the models written in the diffs."
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/customization/diff-label-resolvers
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/customization/diff-label-resolvers.md
---
# Diff Label Resolvers

> **Display human-readable labels instead of raw IDs in audit diffs**

By default, audit diffs store raw column values. For a foreign key this means an entry like:

```json
{"category_id": {"new": 2, "old": 1}}
```

With a `#[DiffLabel]` resolver, the same diff becomes:

```json
{
  "category_id": {
    "new": {"value": 2, "label": "Electronics"},
    "old": {"value": 1, "label": "Books"}
  }
}
```

Labels are resolved when the entries are written and stored in the JSON: they stay accurate even if the referenced
record is later renamed or deleted.

---

## 📋 Overview

| Component | Description |
|-----------|-------------|
| `#[DiffLabel(resolver: MyResolver::class, field: 'category_id')]` | Declares which resolver labels a field |
| `'diff_label_resolvers'` model option | The same, in `config/auditor.php` |
| `DiffLabelResolverInterface` | Interface to implement: `__invoke(mixed $value): ?string` |
| Laravel container | Builds the resolvers: no registration needed |

---

## 🚀 Quick Start

### Step 1: implement a resolver

```php
<?php

namespace App\Audit;

use App\Models\Category;
use DH\Auditor\Contract\DiffLabelResolverInterface;

final class CategoryLabel implements DiffLabelResolverInterface
{
    public function __invoke(mixed $value): ?string
    {
        return Category::query()->whereKey($value)->value('name');
    }
}
```

The resolver is built by the Laravel container, so its constructor dependencies are injected. It needs no binding:
any class implementing `DiffLabelResolverInterface` is found by its name. It is built for each value it labels, unless
you bind it yourself: bind it as `scoped` (or `singleton`) to build it once per request or job, for instance when its
constructor loads a lookup table.

```php
// AppServiceProvider::register()
$this->app->scoped(App\Audit\CategoryLabel::class);
```

The attribute can also name an interface or an abstract class extending `DiffLabelResolverInterface`, bound by the
application to its implementation. Make such bindings in the `register()` method of a service provider: the
`diff_label_resolvers` option is checked when the configuration is loaded, which can happen before the `boot()`
methods have run.

### Step 2: declare it on the model

Eloquent models seldom declare a property per column: put the attribute on the class and name the field (it is
repeatable).

```php
<?php

namespace App\Models;

use App\Audit\CategoryLabel;
use DH\Auditor\Attribute\Auditable;
use DH\Auditor\Attribute\DiffLabel;
use Illuminate\Database\Eloquent\Model;

#[Auditable]
#[DiffLabel(resolver: CategoryLabel::class, field: 'category_id')]
class Product extends Model {}
```

Or in `config/auditor.php`, merged field by field with the attributes:

```php
'entities' => [
    App\Models\Product::class => [
        'diff_label_resolvers' => ['category_id' => App\Audit\CategoryLabel::class],
    ],
],
```

In `config('auditor.entities')`, `diff_label_resolvers` must map field names to resolvers (instantiable classes
implementing `DiffLabelResolverInterface`, or bound interfaces and abstract classes extending it): anything else
throws when the configuration is loaded. A
resolver named by an attribute that is not one (a class that does not implement the interface, an interface or an
abstract class that is not bound) is ignored: the values are stored without label. A resolver that the container
cannot build (a constructor parameter it cannot resolve) throws when the entries are written, which rolls the
transaction back.

### Step 3: done

The next change to `category_id` stores the labels next to the values.

---

## 📋 Resolver Interface

```php
namespace DH\Auditor\Contract;

interface DiffLabelResolverInterface
{
    public function __invoke(mixed $value): ?string;
}
```

| Return value | Effect |
|---|---|
| `"Some Label"` | Stored as `{"value": x, "label": "Some Label"}` |
| `null` | The plain value is stored (no label) |

- **The raw value is always kept.** `$entry->getDiffs()['category_id']['new']` gives
  `['label' => 'Electronics', 'value' => 2]` instead of `2`.
- Labels apply to the field diffs of `insert` and `update` entries, not to JSON deep diffs nor to the
  `full_snapshot_on_remove` snapshot. A null value and a masked field get no label.

---

## ⚠️ Resolver Constraints

A resolver runs when the entries are written: just before the COMMIT of the database transaction, in that
transaction (or right after the change in auto-commit mode).

- ✅ **Safe**: in-memory lookups (arrays, cache), read queries
- ✅ **Safe**: external API calls (but they add their latency to the request)
- ❌ **Unsafe**: writing to the audited connection (saving models, starting a transaction)
- ❌ An exception thrown by a resolver rolls the transaction back: the change is not saved either. Return `null`
  when there is no label.

---

## 🏷️ Labels of the Models

The `source` block of a diff (and the `target` block of an association) holds a label of the model: its string
representation when its class defines `__toString()`, otherwise `App\Models\Invoice#42`. The
[`entity_label_resolver`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#entity_label_resolver) option builds it yourself:

```php
namespace App\Audit;

use App\Models\Invoice;
use DH\Auditor\Contract\EntityLabelResolverInterface;

final class ModelLabel implements EntityLabelResolverInterface
{
    public function __invoke(object $entity): ?string
    {
        // null keeps the default label
        return $entity instanceof Invoice ? 'Invoice '.$entity->number : null;
    }
}
```

```php
// config/auditor.php
'entity_label_resolver' => App\Audit\ModelLabel::class,
```

- The label is written in clear, at write time, with the same constraints as a diff label resolver: keep masked
  values out of it.
- The target of a many-to-many entry is not loaded: its label stays `Class#key`.
- Unlike the diff label resolvers, the class is built once, when the configuration is loaded, as for the other
  [callable options](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#-quick-reference). Prefer the name of an invokable class to a closure:
  a closure in `config/auditor.php` prevents `php artisan config:cache`.

---

## 🚀 Next Steps

- 🏷️ [Entity Attributes](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md): full attribute reference
- 📦 [Extra Data](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/extra-data.md): attach request-level context to audit entries
