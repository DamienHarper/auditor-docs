---
title: "Entry Reference"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/entry
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/querying/entry.md
---
# Entry Reference

> **The audit log entry model**

An `Entry` object represents a single audit log record. It is returned by `Query::execute()` and is part of the `damienharper/auditor` core library.

## 📦 The Entry Class

```php
use DH\Auditor\Model\Entry;
```

`Entry` is a read-only value object hydrated from a database row.

## 📋 Properties and Methods

| Property / Method      | Type                   | Description                                                          |
|------------------------|------------------------|----------------------------------------------------------------------|
| `$id`                  | `?int`                 | Auto-increment primary key of the audit entry                        |
| `$schemaVersion`       | `int`                  | Audit format: `2` (current), `1` for legacy entries                  |
| `$type`                | `string`               | Action type: `insert`, `update`, `remove`, `associate`, `dissociate` |
| `$objectId`            | `string`               | Primary key of the audited model                                     |
| `$discriminator`       | `?string`              | Reserved for future use (model class discriminator)                  |
| `$transactionId`       | `?string`              | ULID shared by the entries of a transaction (the `transaction_hash` of a legacy entry) |
| `$entity`              | `?string`              | FQCN of the audited model (set by the reader)                        |
| `$rootPath`            | `?string`              | Path the entry was indexed under, in the history of an audit root    |
| `getDiffs()`           | `array`                | The changes: `field => ['old' => …, 'new' => …]`, or the whole diff of an association |
| `getDiffSource()`      | `?array`               | Summary of the audited model: `id`, `class`, `label`, `table`        |
| `getDiffTarget()`      | `?array`               | Summary of the target of an association / dissociation               |
| `$extraData`           | `?array`               | Custom extra data, already decoded                                   |
| `$userId`              | `int\|string\|null`    | Identifier of the user who made the change (`blame_id`)              |
| `$blame`               | `?array`               | The decoded `blame` JSON                                             |
| `$username`            | `?string`              | Display name of the user                                             |
| `$userFqdn`            | `?string`              | Class of the user                                                    |
| `$userFirewall`        | `?string`              | Context/firewall name                                                |
| `$ip`                  | `?string`              | Client IP address                                                    |
| `$impersonator`        | `?array`               | User who impersonated the user: `id`, `username`, `fqdn`             |
| `$via`                 | `?array`               | Blame context: `type`, `label`, `data`                               |
| `$createdAt`           | `?\DateTimeImmutable`  | When the audit entry was created                                     |
| `getSortKey()`         | `string`               | Key that sorts entries of several audit tables chronologically      |

## 🔍 Reading Diffs

```php
<?php

$audits = $reader->createQuery(Post::class, ['object_id' => 42])->execute();

foreach ($audits as $entry) {
    if (in_array($entry->type, ['insert', 'update'], true)) {
        foreach ($entry->getDiffs() as $field => $change) {
            echo "  $field: " . json_encode($change['old']) . ' → ' . json_encode($change['new']) . "\n";
        }
    }

    if ('remove' === $entry->type) {
        $source = $entry->getDiffSource();
        echo "  Deleted: " . $source['label'] . " (id=" . $source['id'] . ")\n";
    }
}
```

### Diff Structure by Action Type

The `diffs` column holds an envelope: `source` (summary of the model) and `changes`. `getDiffs()` returns the
`changes`, `getDiffSource()` the `source`.

**`insert`**
```json
{
  "source":  { "id": 42, "class": "App\\Model\\Post", "label": "Hello World", "table": "posts" },
  "changes": {
    "title":   { "new": "Hello World", "old": null },
    "content": { "new": "My first post.", "old": null }
  }
}
```

**`update`**
```json
{
  "source":  { "id": 42, "class": "App\\Model\\Post", "label": "Hello auditor!", "table": "posts" },
  "changes": { "title": { "new": "Hello auditor!", "old": "Hello World" } }
}
```

**`remove`**
```json
{
  "source":  { "id": 42, "class": "App\\Model\\Post", "label": "Hello auditor!", "table": "posts" },
  "changes": []
}
```

With `full_snapshot_on_remove`, `changes` holds every audited attribute before the deletion:
```json
{
  "source":  { "id": 42, "class": "App\\Model\\Post", "label": "Hello auditor!", "table": "posts" },
  "changes": { "title": { "new": null, "old": "Hello auditor!" }, "body": { "new": null, "old": "Some text" } }
}
```

**`associate` / `dissociate`** (`getDiffs()` returns the whole diff)
```json
{
  "source": { "id": 1, "class": "App\\Model\\Post", "label": "Post #1", "table": "posts", "field": null },
  "target": { "id": 5, "class": "App\\Model\\Tag", "label": "App\\Model\\Tag#5", "table": "tags", "field": null },
  "is_owning_side": true,
  "join_table": "post_tag"
}
```

The key of the model is written under the name of its key column; `pkName` names that column when it is not `id`.

## 💡 Reading Extra Data

```php
$extra = $entry->extraData; // already decoded

if (null !== $extra) {
    echo 'Reason: ' . ($extra['reason'] ?? 'unknown') . "\n";
}
```

## 📅 Timezone Handling

The `created_at` timestamp is returned as a `\DateTimeImmutable` object. Its timezone is set to the timezone configured in the auditor `Configuration`:

```php
$configuration = new Configuration(['timezone' => 'Europe/Paris']);

// ...

foreach ($entries as $entry) {
    echo $entry->createdAt->format('Y-m-d H:i:s.u T'); // e.g., 2024-06-15 14:30:00.123456 CEST
}
```

## 📝 Full Example

```php
<?php

use DH\Auditor\Provider\Eloquent\Persistence\Reader\Reader;

$reader = new Reader($provider);
$entries = $reader->createQuery(App\Model\Post::class, [
    'object_id' => 42,
    'page'      => 1,
    'page_size' => 10,
])->execute();

foreach ($entries as $entry) {
    printf(
        "[%s] %s #%s — by %s (%s) from %s at %s\n",
        $entry->type,
        $entry->entity,
        $entry->objectId,
        $entry->username ?? 'anonymous',
        $entry->userId ?? '-',
        $entry->ip ?? '-',
        $entry->createdAt?->format('Y-m-d H:i:s')
    );

    foreach ($entry->getDiffs() as $field => $change) {
        printf("  %s: %s → %s\n", $field, json_encode($change['old'] ?? null), json_encode($change['new'] ?? null));
    }
}
```

---

## Related

- 🔍 [Querying Audits](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md)
- 🔧 [Filters Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/filters.md)
- 💡 [Extra Data](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/extra-data.md)
