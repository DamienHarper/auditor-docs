# Querying Audits

> **Read and query audit entries with the Reader and Query APIs**

This guide covers how to read and query audit entries using the `Reader` and `Query` APIs.

## 🔍 Overview

The EloquentProvider includes a querying system built on top of the Illuminate Query Builder:

```mermaid
flowchart LR
    R["Reader"] --> Q["Query"]
    Q --> F["Filters"]
    Q --> E["Entry[]"]
```

- **Reader** - Factory for creating queries and utilities
- **Query** - Builds and executes audit queries
- **Filters** - Filter results by various criteria
- **Entry** - Represents a single audit log entry

## 📖 The Reader Class

### Creating a Reader

```php
<?php

use DH\Auditor\Provider\Eloquent\Persistence\Reader\Reader;

$reader = new Reader($provider);
```

### Creating a Query

```php
// Simple query for all audits of a model
$query = $reader->createQuery(App\Model\Post::class);
$audits = $query->execute();

// Query with options
$query = $reader->createQuery(App\Model\Post::class, [
    'object_id' => 42,        // Specific model ID
    'type'      => 'update',  // Action type
    'page'      => 1,         // Pagination
    'page_size' => 20,
]);
```

### Query Options

| Option             | Type                    | Default | Description                               |
|--------------------|-------------------------|---------|-------------------------------------------|
| `object_id`        | `int\|string\|array`    | `null`  | Filter by model ID(s)                     |
| `type`             | `string\|array`         | `null`  | Filter by action type(s)                  |
| `blame_id`         | `int\|string\|array`    | `null`  | Filter by user ID(s) who made changes     |
| `user_id`          | `int\|string\|array`    | `null`  | Alias for `blame_id`                      |
| `transaction_id`   | `string\|array`         | `null`  | Filter by transaction id(s) (ULID)        |
| `root`             | `array\|null`           | `null`  | `[rootClass, rootId, paths?]`: only the entries indexed under an audit root |
| `page`             | `int\|null`             | `1`     | Page number (1-based)                     |
| `page_size`        | `int\|null`             | `50`    | Number of entries per page                |

## 📄 Executing a Query

```php
// Returns an array of Entry objects
$entries = $query->execute();

// Returns the total count (ignoring pagination)
$total = $query->count();
```

## 📃 Pagination

```php
<?php

$query = $reader->createQuery(App\Model\Post::class);
$result = $reader->paginate($query, page: 2, pageSize: 25);

// $result contains:
// 'results'         → \ArrayIterator<Entry>
// 'currentPage'     → int
// 'hasPreviousPage' → bool
// 'hasNextPage'     → bool
// 'previousPage'    → int|null
// 'nextPage'        → int|null
// 'numPages'        → int
// 'haveToPaginate'  → bool
// 'numResults'      → int
// 'pageSize'        → int

foreach ($result['results'] as $entry) {
    echo $entry->type . ': ' . json_encode($entry->getDiffs());
}
```

## 🔎 Querying by Transaction

Every entry written in the same database transaction (or by the same auto-committed save) carries the same
`transaction_id`, a ULID. Nested transactions (savepoints) belong to the outermost one: the entries are written just
before it is committed, and the changes made inside a nested transaction that is rolled back are not audited. Retrieve all of
them across all configured models:

```php
<?php

$byEntity = $reader->getAuditsByTransactionId($entry->transactionId);

// Returns: ['App\Model\Post' => [Entry, ...], 'App\Model\Comment' => [Entry, ...]]
foreach ($byEntity as $entityClass => $entries) {
    echo "Model: $entityClass\n";
    foreach ($entries as $entry) {
        echo '  ' . $entry->type . ' #' . $entry->objectId . "\n";
    }
}
```

> [!NOTE]
> `getAuditsByTransactionId()` silently skips models for which the current user does not have the `view` role. It
> also finds the legacy entries of an upgraded audit table by their `transaction_hash`. `getAuditsByTransactionHash()`
> is a deprecated alias.

## 🌳 History of an Audit Root

When models declare audit roots (see [`#[AuditRoot]`](../providers/eloquent/attributes.md#-auditroot)), the history of
a root holds its own entries and those of every model indexed under it, most recent first:

```php
$history = $reader->getAuditsByRoot(App\Model\Post::class, 42);

foreach ($history as $entry) {
    $entry->entity;   // FQCN of the model of the entry
    $entry->rootPath; // path it was indexed under, such as "post" (null for the entries of the post itself)
}

// Only the entries indexed through some paths (the entries of the root itself are left out), at most 20
$comments = $reader->getAuditsByRoot(App\Model\Post::class, 42, ['post'], limit: 20);

// The same filter on the query of one model
$query = $reader->createQuery(App\Model\Comment::class, ['root' => [App\Model\Post::class, 42]]);
```

## 🔍 Filtering Examples

### Filter by Model ID

```php
// Single ID
$query = $reader->createQuery(Post::class, ['object_id' => 42]);

// Multiple IDs
$query = $reader->createQuery(Post::class, ['object_id' => [1, 2, 3]]);
```

### Filter by Action Type

```php
// Single type
$query = $reader->createQuery(Post::class, ['type' => 'update']);

// Multiple types
$query = $reader->createQuery(Post::class, ['type' => ['insert', 'update']]);
```

### Filter by User

```php
$query = $reader->createQuery(Post::class, ['blame_id' => 'user-123']);
```

### Filter by Transaction Hash

```php
$query = $reader->createQuery(Post::class, ['transaction_id' => '01JD8X3Y5Z6A7B8C9D0E1F2G3H']);
```

### Advanced Filtering

For advanced filtering not covered by the `createQuery` options, you can add filters manually:

```php
<?php

use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\DateRangeFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;

$query = $reader->createQuery(Post::class);

// Filter by date range
$query->addFilter(new DateRangeFilter(
    Query::CREATED_AT,
    new \DateTimeImmutable('2024-01-01'),
    new \DateTimeImmutable('2024-12-31')
));

$entries = $query->execute();
```

See [Filters Reference](filters.md) for all available filters.

## 📦 Working with Entries

```php
foreach ($entries as $entry) {
    $entry->id;             // int - audit entry ID
    $entry->schemaVersion;  // int - 2 (1 for legacy entries)
    $entry->type;           // string - 'insert', 'update', 'remove', 'associate', 'dissociate'
    $entry->objectId;       // string - model primary key
    $entry->transactionId;  // ?string - ULID of the transaction
    $entry->getDiffs();     // array - field => ['old' => ..., 'new' => ...]
    $entry->getDiffSource(); // ?array - id, class, label, table of the model
    $entry->extraData;      // ?array - already decoded
    $entry->userId;         // blame_id
    $entry->blame;          // ?array - decoded blame JSON
    $entry->username;       // ?string
    $entry->userFqdn;       // ?string - class of the user
    $entry->userFirewall;   // ?string
    $entry->ip;             // ?string
    $entry->impersonator;   // ?array - id, username, fqdn
    $entry->via;            // ?array - blame context: type, label, data
    $entry->createdAt;      // ?\DateTimeImmutable
}
```

See [Entry Reference](entry.md) for a complete description.

## 🔐 Access Control

`Reader::createQuery()` automatically checks the role checker before returning the query:

```php
use DH\Auditor\Exception\AccessDeniedException;

try {
    $query = $reader->createQuery(App\Model\Payment::class);
} catch (AccessDeniedException $e) {
    // Current user does not have permission to view Payment audits
}
```

---

## Next Steps

- 🔧 [Filters Reference](filters.md)
- 📦 [Entry Reference](entry.md)
- 💡 [Extra Data](../extra-data.md)
