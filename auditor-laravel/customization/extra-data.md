---
title: "Extra Data"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/customization/extra-data
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/customization/extra-data.md
---
# Extra Data

> **Store additional contextual information in audit entries**

The `extra_data` feature allows you to attach arbitrary supplementary data to each audit entry. This is useful for capturing contextual information that isn't part of the model's columns, such as route name, request ID, tenant identifier, or any business-specific context.

## 📋 Overview

Each audit entry has a nullable JSON `extra_data` column. By default, it is `NULL` (zero overhead when not used).

There are two complementary approaches to populate it:

| Approach | Scope | Use for |
|----------|-------|---------|
| [`extra_data_provider`](#approach-1-extra_data_provider-config-option) | Global — all entries | Request-level context: route, request ID, tenant |
| [`LifecycleEvent` listener](#approach-2-lifecycleevent-listener) | Per-model — fine-grained | Model-specific data: department, role, model properties |

Both can be used simultaneously. When they are, the provider runs first and the listener can enrich or override the result.

> [!NOTE]
> This feature is provided by the **auditor** library. This page shows Laravel-specific integration. For complete documentation, see the [auditor documentation](https://github.com/DamienHarper/auditor).

---

## Approach 1: `extra_data_provider` Config Option

The simplest approach is to configure a callable in `config/auditor.php` that returns `?array` for every audit entry.

### Built-in Provider: the Route Name

The package ships an opt-in provider that records the name of the route of the HTTP request, as auditor-bundle's:

```php
// config/auditor.php
'extra_data_provider' => DH\AuditorLaravel\ExtraData\ExtraDataProvider::class,
```

This stores `{"route": "posts.update"}` in `extra_data`. Without a named route (an Artisan command, a queued job, an
unnamed route), `extra_data` remains `null`.

### Custom Provider

```php
// config/auditor.php
'extra_data_provider' => App\Audit\ExtraDataProvider::class,
```

```php
<?php

namespace App\Audit;

use Illuminate\Http\Request;

final readonly class ExtraDataProvider
{
    public function __invoke(): ?array
    {
        // Read the request when the entry is written: the class is built once, at boot
        $request = request();

        if (null === $request->route()) {
            return null; // not an HTTP request
        }

        return [
            'route'      => $request->route()->getName(),
            'request_id' => $request->header('X-Request-ID'),
            'user_agent' => $request->userAgent(),
        ];
    }
}
```

This stores `{"route": "posts.update", "request_id": "..."}` in `extra_data` for every audit entry produced during an
HTTP request. Outside of an HTTP request (e.g. queue jobs), `extra_data` remains `null`.

### Inline Callable

For simpler cases, pass an inline callable directly:

```php
// config/auditor.php
'extra_data_provider' => fn () => [
    'app_env' => app()->environment(),
],
```

### When to Use This Approach

- Capture the same contextual information for every audit entry (route, tenant, environment…)
- Simple, zero-boilerplate setup
- Does **not** have access to the individual model being audited

---

## Approach 2: `LifecycleEvent` Listener

Listen to the `LifecycleEvent` event with Laravel's event dispatcher. The listener receives the full payload **and**
the audited model object, giving you full control. It runs synchronously, before the entry is written: the auditor core
dispatches the event on its own Symfony dispatcher, which hands it to Laravel's.

### Registering the Listener

```php
// AppServiceProvider::boot()
use DH\Auditor\Event\LifecycleEvent;
use Illuminate\Support\Facades\Event;

Event::listen(function (LifecycleEvent $event): void {
    $payload = $event->getPayload();

    if ($payload['entity'] !== \App\Models\User::class || null === $event->entity) {
        return;
    }

    $payload['extra_data'] = json_encode([
        'department' => $event->entity->department,
        'role'       => $event->entity->role,
    ], JSON_THROW_ON_ERROR);

    $event->setPayload($payload);
});
```

> [!IMPORTANT]
> Listeners get a copy of the event, whose payload is written: stopping its propagation does not prevent the entry
> from being written. A listener must not be queued (`ShouldQueue`): a queued listener runs after the entry is written.

### Dedicated Listener Class

For cleaner code, extract the listener into its own class:

```php
<?php

namespace App\Listeners;

use App\Models\Order;
use DH\Auditor\Event\LifecycleEvent;
use Illuminate\Support\Facades\Auth;

final class AddOrderAuditExtraData
{
    public function handle(LifecycleEvent $event): void
    {
        $payload = $event->getPayload();

        if ($payload['entity'] !== Order::class) {
            return;
        }

        $payload['extra_data'] = json_encode([
            'admin_user' => Auth::user()?->email,
            'route'      => request()->route()?->getName(),
            'reason'     => request()->header('X-Audit-Reason'),
        ], JSON_THROW_ON_ERROR);

        $event->setPayload($payload);
    }
}
```

Laravel discovers it in `app/Listeners` from the type of its `handle()` parameter, or register it yourself:

```php
// AppServiceProvider::boot()
Event::listen(LifecycleEvent::class, AddOrderAuditExtraData::class);
```

### Merging Provider and Listener Data

When a global provider is also configured, you can merge its result with model-specific data in the listener:

```php
public function __invoke(LifecycleEvent $event): void
{
    $payload = $event->getPayload();

    if ($payload['entity'] !== \App\Models\User::class) {
        return;
    }

    // Decode what the provider already set (if anything)
    $existing = null !== $payload['extra_data']
        ? json_decode($payload['extra_data'], true, 512, JSON_THROW_ON_ERROR)
        : [];

    // Merge model-specific data on top
    $merged = array_merge($existing, [
        'department' => $event->entity->department,
    ]);

    $payload['extra_data'] = json_encode($merged, JSON_THROW_ON_ERROR);
    $event->setPayload($payload);
}
```

### When to Use This Approach

- Attach model-specific data (e.g. `$entity->getDepartment()`)
- Apply `extra_data` only to certain model classes
- Conditionally skip `extra_data` based on model state

---

## 📖 Reading Extra Data

The `Entry` model provides access via the `extraData` property or the `getExtraData()` method:

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Reader;

$reader = app(Reader::class);
$entries = $reader->createQuery(App\Models\Post::class)->execute();

foreach ($entries as $entry) {
    $extraData = $entry->extraData; // ?array (decoded JSON)

    if (null !== $extraData) {
        echo sprintf(
            "Route: %s, Department: %s\n",
            $extraData['route'] ?? 'N/A',
            $extraData['department'] ?? 'N/A',
        );
    }
}
```

Or via the `Auditor` facade:

```php
use DH\AuditorLaravel\Facades\Auditor;

$entries = Auditor::createQuery(App\Models\Post::class)->execute();
```

---

## 🔍 Filtering by Extra Data (JsonFilter)

You can filter audit entries by `extra_data` content using the `JsonFilter` class:

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\JsonFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Reader;

$reader = app(Reader::class);
$query  = $reader->createQuery(App\Models\User::class, ['page_size' => null]);

// Filter by exact value
$query->addFilter(new JsonFilter('extra_data', 'route', 'posts.update'));

// Filter with LIKE pattern
$query->addFilter(new JsonFilter('extra_data', 'department', 'IT%', 'LIKE'));

// Filter by multiple values (IN)
$query->addFilter(new JsonFilter('extra_data', 'status', ['active', 'pending'], 'IN'));

// Nested JSON path: {"user": {"role": "admin"}}
$query->addFilter(new JsonFilter('extra_data', 'user.role', 'admin'));

// Key missing, set to null, or no extra data at all
$query->addFilter(new JsonFilter('extra_data', 'department', operator: 'IS NULL'));

$entries = $query->execute();
```

### Supported Operators

| Operator      | Description          | Example                                                         |
|---------------|----------------------|-----------------------------------------------------------------|
| `=`           | Exact match (default)| `new JsonFilter('extra_data', 'dept', 'IT')`                    |
| `!=`          | Not equal            | `new JsonFilter('extra_data', 'dept', 'IT', '!=')`              |
| `LIKE`        | Pattern matching     | `new JsonFilter('extra_data', 'dept', 'IT%', 'LIKE')`           |
| `NOT LIKE`    | Negative pattern     | `new JsonFilter('extra_data', 'dept', '%temp%', 'NOT LIKE')`    |
| `IN`          | Multiple values      | `new JsonFilter('extra_data', 'dept', ['IT', 'HR'], 'IN')`      |
| `NOT IN`      | Exclude values       | `new JsonFilter('extra_data', 'dept', ['IT'], 'NOT IN')`        |
| `IS NULL`     | Key missing or null  | `new JsonFilter('extra_data', 'dept', operator: 'IS NULL')`     |
| `IS NOT NULL` | Value exists         | `new JsonFilter('extra_data', 'dept', operator: 'IS NOT NULL')` |

With native JSON support (MySQL 5.7, MariaDB 10.2.3, PostgreSQL 9.4, SQLite 3.38 or later), the value at the path is
read with the JSON functions of the database (`JSON_EXTRACT()` on MySQL and MariaDB, `#>>` on PostgreSQL,
`json_extract()` on SQLite) and compared as JSON writes it: `3` and `'3'` both match the number `3` and the string
`"3"`, a boolean is compared as `true` or `false`. A missing key, a JSON `null` and an entry without extra data only
match `IS NULL`: they never match `!=`, `NOT IN` nor `NOT LIKE`. The value must be a scalar or a `Stringable` (a finite
number), and that of `IN` and `NOT IN` a non-empty array of them.

> [!NOTE]
> Without native JSON support, the filter falls back to `LIKE` patterns on the raw JSON text: they look for the last
> key of the path anywhere in the document, compare typed values (`3` no longer matches `"3"`), `LIKE` and `NOT LIKE`
> only match string values, and the negative operators may match entries without the key. Pass `strict: true` (fifth
> argument) to throw an `InvalidArgumentException` instead, which a filter that protects data should do. See the
> provider's [filters](https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/querying/filters.md#-jsonfilter)
> documentation for the details.

---

## 🗄️ Schema Update

The `extra_data` column is added by the schema update, run after `php artisan migrate` or on demand:

```bash
php artisan audit:schema:update
```

---

## ⚠️ Important Caveats

### JSON Encoding (Listener Only)

> [!WARNING]
> When setting `extra_data` in a **listener**, the value must be either `null` or a **JSON-encoded string** (not an array). Always use `json_encode()`:
>
> ```php
> // ✅ Correct
> $payload['extra_data'] = json_encode(['key' => 'value'], JSON_THROW_ON_ERROR);
>
> // ❌ Incorrect — will not be stored properly
> $payload['extra_data'] = ['key' => 'value'];
> ```
>
> The `extra_data_provider` callable is exempt from this rule — return a plain `?array` and encoding is handled automatically.

### Model State in `remove` Operations

> [!WARNING]
> During a `deleted` event, the model object is still in memory but has been detached from its lifecycle.
>
> - Direct attribute access works (e.g., `$entity->department`)
> - **Lazy-loaded relationships may not be accessible**
>
> If you need relationship data during deletions, ensure those relations are eagerly loaded before the delete.

### Do Not Write to the Database from Within the Listener

> [!CAUTION]
> The `LifecycleEvent` is dispatched **during** the Eloquent event lifecycle.
>
> - **Read queries are safe**
> - **Write operations on the same connection may interfere** with the ongoing transaction
>
> If you need to perform write operations based on audit data, defer them (e.g., using Laravel queued jobs).

---

## 📚 Full Documentation

For complete documentation including advanced filtering options and performance considerations, see the [auditor documentation](https://github.com/DamienHarper/auditor).
