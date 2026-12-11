---
title: "Querying Audits"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/querying/index.md
---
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
| `changed_field`    | `string\|list<string>`  | `null`  | Entries whose diff touches this field, or one of these fields (see [ChangedFieldFilter](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/filters.md#-changedfieldfilter)) |
| `blame_origin`     | `string\|BlameOrigin\|array` | `null` | Entries made from these origins (see [BlameOriginFilter](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/filters.md#-blameoriginfilter)) |
| `root`             | `array\|null`           | `null`  | `[rootClass, rootId, paths?]`: only the entries indexed under an audit root |
| `page`             | `int\|null`             | `1`     | Page number (1-based)                     |
| `page_size`        | `int\|null`             | `50`    | Number of entries per page                |

## 📄 Executing a Query

```php
// Returns an array of Entry objects
$entries = $query->execute();

// Returns the total count (ignoring pagination)
$total = $query->count();

// Yields the raw rows one at a time, without loading the whole result in memory (exports)
foreach ($query->iterate() as $row) {
    // $row['created_at'] is the raw string the database returns: convert it before Entry::fromArray()
}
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

### Pages of transactions

A transaction (an action: every entry written in one database transaction shares its id) often writes several
entries, so pages of entries cut actions and hold a varying number of them. `transactions()` pages the transactions the
query reads instead, with its filters (its order and limit do not apply), most recent first:

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\SimpleFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;

$query = $reader->createQuery(App\Model\Post::class, ['page_size' => null]);

$total = $query->countTransactions();
$transactions = $query->transactions(limit: 25, offset: 25);   // list<TransactionSummary>, page 2

// then the entries of these transactions, with the same filters, most recent first
$ids = array_values(array_filter(array_map(static fn ($transaction) => $transaction->transactionId, $transactions)));
$entries = $query->transactionEntries($ids);                    // or transactionEntries($ids, limit: 1000)

// an entry without transaction id is a transaction of its own
foreach ($transactions as $transaction) {
    if (null === $transaction->transactionId && $transaction->table === $query->getTable()) {
        $entries = [...$entries, ...(clone $query)->addFilter(new SimpleFilter(Query::ID, (string) $transaction->entryId))->execute()];
    }
}
```

A `TransactionSummary` tells its `transactionId`, the date of its most recent entry (`createdAt`) and its number of
`entries`. Transactions are ordered by that date, then by transaction id (both descending). An entry written without
transaction id is a transaction of its own: `transactionId` is null, `entryId` and `table` identify it. In an upgraded
legacy audit table, an entry written before schema v2 stands for its transaction by its `transaction_hash`, as
`$entry->transactionId` does, and `transactionEntries()` reads it too.

`Query::transactionsOf($queries, $limit, $offset)` and `Query::countTransactionsOf($queries)` do the same across
several audit tables (one query per table): a transaction that wrote in several tables is one transaction. The tables
of one connection are read in one statement; across connections, each one is read for `$offset + $limit`
transactions. A transaction stored on two connections is listed once but counted twice (the last page may come out
short), and its number of `entries` only counts the part read on each connection.

When the transactions are read on one audit table (a query alone, or the only table of its connection), a page that
ends within the first 10,000 transactions walks the entries most recent first, on the `created_at` index, until it has
found them. The other pages group the entries the filters keep, in the database: deeper pages, a page whose walk
reads, or would read, more than 50,000 entries (very large transactions), an upgraded legacy table (it keeps its
`transaction_hash` column), and several tables of one connection, read in one statement. On a large table without a
selective filter, such a page costs a pass over the table, and so does `countTransactions()`.

`countTransactionsByDay()` counts the transactions the query reads by day of their entries, for an activity graph:

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\DateRangeFilter;

$query = $reader->createQuery(App\Model\Post::class, ['page_size' => null])
    ->addFilter(new DateRangeFilter(Query::CREATED_AT, new DateTimeImmutable('-29 days midnight')));

$query->countTransactionsByDay();   // ['2026-11-24' => 13, '2026-11-25' => 4]
```

Days are those of the `created_at` column as stored (`DATE(created_at)`), in ascending order; days without any
transaction are left out. A transaction whose entries span midnight counts on each of its days, as a filter on either
day finds it.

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

When models declare audit roots (see [`#[AuditRoot]`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#-auditroot)), the history of
a root holds its own entries and those of every model indexed under it:

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\RootQuery;

$query = $reader->createRootQuery(App\Model\Post::class, 42);

$page = $query->fetch(20);              // RootPage
foreach ($page->group() as $item) {     // list<HistoryItem>, one per transaction
    // $item->username, $item->origin, $item->getChanges()…
}

foreach ($page->entries as $entry) {
    $entry->entity;   // FQCN of the model of the entry
    $entry->rootPath; // path it was indexed under, such as "post" (null for the entries of the post itself)
}

$next = $query->fetch(20, after: $page->lastCursor);
$newer = $query->fetch(20, since: $page->firstCursor);   // entries written since the page was read

// The same filter on the query of one model
$query = $reader->createQuery(App\Model\Comment::class, ['root' => [App\Model\Post::class, 42]]);
```

The query reads the entries of the root itself and those indexed under it, in every audit table concerned, and
merges them: most recent first, then by transaction id, model and id. An entry of the root itself also indexed under
it (a `root_resolver` can return the model itself) is read once.

Pagination uses opaque cursors (keyset pagination), so a page never shifts when entries are written in the
meantime. `fetch()` extends a page past its size until the transaction of its last entry is complete, so that an
action is never split between two pages: pass the `HistoryGrouper` (or key callable) you display the page with to
keep its groups whole, or `false` to cut the page at its size exactly. `iterate()` yields every entry, keyed by
cursor, reading each table by batches; `count()` counts them.

`fetchTransactions()` counts a page in transactions instead: every page but the last holds exactly that many actions,
each one whole, whatever its number of entries. `countTransactions()` counts the transactions of the history, once
each even when they wrote in several audit tables (twice when these tables are on two connections).

```php
$page = $query->fetchTransactions(20);                        // 20 actions
$next = $query->fetchTransactions(20, after: $page->lastCursor);
$total = $query->countTransactions();
```

A cursor that is not one (edited by hand in a query string, for instance) makes `fetch()` and `iterate()` throw an
`InvalidArgumentException`. `RootQuery::isCursor($cursor)` tells it beforehand, to show the first page instead:

```php
$after = (string) request()->query('after', '');
$page = $query->fetch(20, after: RootQuery::isCursor($after) ? $after : null);
```

### Options of `createRootQuery()`

| Option | Type | Default | Description |
|---|---|---|---|
| `include` | `?list<string>` | `null` | FQCNs of the models to read (all by default) |
| `paths` | `list<string>` | `[]` | Root paths to keep (all by default). Leaves the entries of the root itself out |
| `self` | `bool` | `true` | Read the entries of the root itself |
| `type` | `string\|array` | `null` | Operation types (`insert`, `update`…) |
| `blame_id` | `int\|string\|array` | `null` | Authors |
| `changed_field` | `string\|list<string>` | `null` | Entries that changed one of the fields (native JSON needed) |
| `blame_origin` | `string\|BlameOrigin\|array` | `null` | `http`, `console`, `messenger`, `system` (native JSON needed) |

A model in `include` that is not audited, or a path in `paths` that no model declares (when no `root_resolver` is
set), throws an `InvalidArgumentException`, as does a root class that is not an Eloquent model.

Only the `view` role of the **root** is checked: reading the history of a root gives access to the entries of the
models indexed under it. Use the `read_scope` option to restrict them further.

## 🧩 Provider-agnostic reading (`find()`)

`Reader` implements the core read contract `DH\Auditor\Reader\AuditReaderInterface`: code that must work with any
provider (such as an MCP server) reads entries by criteria, across audit tables, most recent first, by cursor pages.

```php
use DH\Auditor\Reader\EntryCriteria;

$reader->getReadableEntities(); // audited models whose "view" role the current user has, sorted

// what a user did last week, across all readable models
$criteria = new EntryCriteria(blameIds: ['42'], since: new \DateTimeImmutable('-7 days'));
$page = $reader->find($criteria, limit: 20);

while (true) {
    foreach ($page->entries as $entry) { /* Entry */ }
    if (!$page->hasMore()) {
        break;
    }
    $page = $reader->find($criteria, 20, $page->nextCursor);
}

// history of an object, or of an audit root
$reader->find(new EntryCriteria(entities: [App\Model\Post::class], objectId: '42', types: ['update']));
$reader->find(new EntryCriteria(rootClass: App\Model\Author::class, rootId: '1', rootPaths: ['post.author']));
```

- A page is extended past `limit` to keep its last transaction whole.
- Without `entities`, the models the current user cannot read are skipped, in the history of a root too; naming one
  throws `AccessDeniedException`. The read scope applies to every audit table read.
- The audit tables read must be upgraded to schema v2 (`updateAuditSchema()`), otherwise `find()` throws an
  `InvalidArgumentException` (with a root, only the tables of the root and of the models with roots are read); in an
  upgraded table, the entries written before schema v2 stand for their transaction by their `transaction_hash`:
  `transactionId` finds them, and a page keeps them whole.
- `since` is inclusive and `until` exclusive, compared to the microsecond in the auditor timezone. `changedFields`
  needs a database with JSON search, like `ChangedFieldFilter`.
- With a root, `entities` narrows the models read (the root's own included), as the `include` option of
  `createRootQuery()`.

## 🔎 Field-level queries

```php
// last change of each field, or the creation for a field never changed since
$changes = $reader->getLastChanges(App\Model\Post::class, 42, ['title', 'status']);
$changes['title']?->getValue('title');  // value of the field: after the change, or at the creation (deep diff tree for a JSON field)
$changes['title']?->getLabel('title');  // its label (#[DiffLabel]), if any
$changes['title']?->entry->username;    // who, when: the Entry of the change
$changes['title']?->entry->createdAt;

// entries that changed a field, of one model or of all the models of a class
$entries = $reader->getFieldHistory(App\Model\Post::class, 42, 'title')->execute();
$entries = $reader->getFieldHistory(App\Model\Post::class, null, 'title')->execute();
```

`getLastChanges()` returns `array<string, ?Change>` (null when nothing was audited). For a field never changed, the
change is the creation of the model, which holds the requested fields: read the value with `getValue($field)` rather
than `new`. For a JSON field changed since, `getValue()` returns the deep diff tree of the last change, not the whole
value (`ChangeKind::Json`). Its last argument takes the options of `createQuery()`, which apply to the creation too. It
reads the entries that changed one of the fields when the database has native JSON support, and scans the history of the
model otherwise (and in a legacy audit table not upgraded yet).
`getFieldHistory()` returns a `Query` with a `ChangedFieldFilter`, which needs native JSON support.

## 🧱 Read scope

The `read_scope` option is a callable applied to every query the reader creates (`createQuery()`, and through it
`createRootQuery()`, `find()`, `getAuditsByTransactionId()`, `getLastChanges()`…). It receives the query and the FQCN of the
model it reads, and can add filters, for instance to keep the entries of the current tenant:

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\JsonFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;

$configuration->setReadScope(static function (Query $query, string $entity) use ($tenant): void {
    $query->addFilter(new JsonFilter('extra_data', 'tenant', $tenant->id));
});
```

The filters of the scope are kept apart (`Query::constrain()`): they are ANDed with the other filters of the query, even
a `SimpleFilter` on the same column (which would otherwise be merged into one `IN` clause), and
`resetQueryPart('filters')` keeps them. The callable sees the filters of the query (`getFilters()`), which does not
list those of the scope afterwards.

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

See [Filters Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/filters.md) for all available filters.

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

See [Entry Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/entry.md) for a complete description.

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

- 🔧 [Filters Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/filters.md)
- 📦 [Entry Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/entry.md)
- 💡 [Extra Data](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/extra-data.md)
