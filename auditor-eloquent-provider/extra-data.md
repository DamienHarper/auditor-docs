---
title: "Extra Data"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/extra-data
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/extra-data.md
---
# Extra Data

> **Attach custom contextual information to audit entries**

The `extra_data` field allows you to store arbitrary JSON alongside each audit entry. It is populated via the auditor's `LifecycleEvent` system.

## 🔍 Overview

Every audit entry has an `extra_data` JSON column that is `null` by default. You can populate it in two ways:

1. **`extra_data_provider`** — A global callable on the auditor `Configuration` that returns data for every audit entry
2. **`LifecycleEvent` listener** — A Symfony event listener that inspects the model and populates `extra_data` before persistence

## 🚀 Option 1: Extra Data Provider (Global)

The simplest approach is to configure a global `extra_data_provider` on the auditor `Configuration`:

```php
<?php

use DH\Auditor\Configuration;

$configuration = new Configuration([
    'enabled'  => true,
    'timezone' => 'UTC',
]);

$configuration->setExtraDataProvider(function (): ?array {
    // Return null to skip extra_data for this entry
    return [
        'app_version' => '2.1.0',
        'request_id'  => $_SERVER['HTTP_X_REQUEST_ID'] ?? null,
    ];
});
```

> [!NOTE]
> The `extra_data_provider` is called for every audit entry, without arguments. Its value is JSON-encoded; if it
> returns `null`, `extra_data` is stored as `null`.

## 🎧 Option 2: LifecycleEvent Listener (Per-Entry)

For more control — particularly when you need access to the audited model — register a listener on `LifecycleEvent`:

```php
<?php

use DH\Auditor\Event\LifecycleEvent;
use Symfony\Component\EventDispatcher\EventDispatcher;

$eventDispatcher = new EventDispatcher();

$eventDispatcher->addListener(LifecycleEvent::class, function (LifecycleEvent $event): void {
    $payload = $event->getPayload();
    $entity  = $event->entity;  // The audited Eloquent model

    // Only enrich specific models
    if (!$entity instanceof App\Model\Order) {
        return;
    }

    $extra = [
        'status'       => $entity->status,
        'total_amount' => $entity->total_amount,
        'currency'     => $entity->currency,
    ];

    $payload['extra_data'] = json_encode($extra, JSON_THROW_ON_ERROR);
    $event->setPayload($payload);
});

$auditor = new Auditor($configuration, $eventDispatcher);
```

> [!IMPORTANT]
> The `LifecycleEvent` listener receives both the audit `$payload` and the `$entity` (the actual Eloquent model instance). This gives you access to all model state at the moment of the change.

## 🔀 Priority: Listener vs. Provider

When both a `LifecycleEvent` listener and an `extra_data_provider` are configured:

- The **provider** value is computed first and stored in `payload['extra_data']`
- A **listener** can then **override** `payload['extra_data']` with a custom value

This allows the provider to set a sensible default and let listeners refine it for specific models.

## 💡 Common Use Cases

### Audit Reason / Comment

```php
$eventDispatcher->addListener(LifecycleEvent::class, function (LifecycleEvent $event): void {
    $payload = $event->getPayload();

    // Read a reason injected by the application layer
    $reason = AuditContext::getReason();

    if (null !== $reason) {
        $payload['extra_data'] = json_encode(['reason' => $reason], JSON_THROW_ON_ERROR);
        $event->setPayload($payload);
    }
});
```

### Soft Delete Flag

The provider sets it itself: the `remove` entry of a soft delete gets `"soft_delete": true` in its `extra_data`, added
to the array returned by the `extra_data_provider` (or in place of its value when it is not an array). A listener that
changes `extra_data` should keep it:

```php
$eventDispatcher->addListener(LifecycleEvent::class, function (LifecycleEvent $event): void {
    $payload = $event->getPayload();
    $extra = null === $payload['extra_data'] ? [] : json_decode($payload['extra_data'], true, 512, JSON_THROW_ON_ERROR);

    $extra['request_id'] = $_SERVER['HTTP_X_REQUEST_ID'] ?? null;  // soft_delete is kept

    $payload['extra_data'] = json_encode($extra, JSON_THROW_ON_ERROR);
    $event->setPayload($payload);
});
```

### Request Metadata

```php
$eventDispatcher->addListener(LifecycleEvent::class, function (LifecycleEvent $event): void {
    $payload = $event->getPayload();

    $payload['extra_data'] = json_encode([
        'request_id' => $_SERVER['HTTP_X_REQUEST_ID'] ?? null,
        'user_agent' => $_SERVER['HTTP_USER_AGENT'] ?? null,
    ], JSON_THROW_ON_ERROR);

    $event->setPayload($payload);
});
```

## 🔍 Reading Extra Data

```php
<?php

$entries = $reader->createQuery(App\Model\Order::class)->execute();

foreach ($entries as $entry) {
    $data = $entry->extraData; // already decoded: array or null

    if (null !== $data) {
        echo 'Status: '        . ($data['status'] ?? '-') . "\n";
        echo 'Total Amount: '  . ($data['total_amount'] ?? '-') . "\n";
    }
}
```

## ✅ Best Practices

1. **Keep extra data small** - It's stored as JSON per entry; avoid large payloads
2. **Use `null` to skip** - Return `null` from the provider when there's nothing to add
3. **Avoid PII unless necessary** - Extra data is as visible as the audit entry itself
4. **Encode consistently** - Always use `json_encode()` with `JSON_THROW_ON_ERROR`

---

## Related

- 🚀 [Quick Start](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/getting-started/quick-start.md)
- 📦 [Entry Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/entry.md)
- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration.md)
