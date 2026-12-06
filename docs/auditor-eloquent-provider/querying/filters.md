# Filters Reference

> **Fine-grained control over audit queries**

Filters allow you to restrict the results returned by a `Query`. They can be added via `createQuery()` options or directly on the `Query` object.

## 📋 Available Filters

| Filter             | Class             | Description                              |
|--------------------|-------------------|------------------------------------------|
| `SimpleFilter`     | `SimpleFilter`    | Equality or `IN` match on a column       |
| `DateRangeFilter`  | `DateRangeFilter` | Filter by a date range on a datetime column |
| `RangeFilter`      | `RangeFilter`     | Filter by a numeric range                |
| `JsonFilter`       | `JsonFilter`      | Filter by a value inside a JSON column   |
| `NullFilter`       | `NullFilter`      | Filter for NULL / NOT NULL values        |

## 🔵 SimpleFilter

Matches a single value or a list of values (generates `= ?` or `IN (?,?)` SQL).

### Namespace

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\SimpleFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;
```

### Usage

```php
// Match a single value
$query->addFilter(new SimpleFilter(Query::TYPE, 'update'));

// Match multiple values (IN clause)
$query->addFilter(new SimpleFilter(Query::TYPE, ['insert', 'update']));

// Filter by user ID
$query->addFilter(new SimpleFilter(Query::USER_ID, 'user-42'));

// Filter by object ID
$query->addFilter(new SimpleFilter(Query::OBJECT_ID, '100'));
```

### Supported Columns

| Constant                         | Column                               |
|----------------------------------|--------------------------------------|
| `Query::ID`                      | `id`                                 |
| `Query::TYPE`                    | `type`                               |
| `Query::OBJECT_ID`               | `object_id`                          |
| `Query::DISCRIMINATOR`           | `discriminator`                      |
| `Query::TRANSACTION_ID`          | `transaction_id`                     |
| `Query::LEGACY_TRANSACTION_HASH` | `transaction_hash` (legacy entries)  |
| `Query::USER_ID`                 | `blame_id`                           |

## 📅 DateRangeFilter

Filters entries by a date range on `created_at`.

### Namespace

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\DateRangeFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;
```

### Usage

```php
// Entries created in January 2024
$query->addFilter(new DateRangeFilter(
    Query::CREATED_AT,
    new \DateTimeImmutable('2024-01-01'),
    new \DateTimeImmutable('2024-01-31')
));

// Entries created after a given date (open end)
$query->addFilter(new DateRangeFilter(
    Query::CREATED_AT,
    new \DateTimeImmutable('2024-06-01'),
    null
));

// Entries created before a given date (open start)
$query->addFilter(new DateRangeFilter(
    Query::CREATED_AT,
    null,
    new \DateTimeImmutable('2024-06-01')
));
```

## 🔢 RangeFilter

Filters entries by a numeric range (e.g., `id` between two values).

### Namespace

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\RangeFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;
```

### Usage

```php
// Entries with ID between 100 and 200
$query->addFilter(new RangeFilter(Query::ID, 100, 200));

// IDs greater than 500 (open end)
$query->addFilter(new RangeFilter(Query::ID, 500, null));
```

## 🔍 JsonFilter

Filters entries by a value inside the `diffs` JSON column.

### Namespace

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\JsonFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;
```

### Usage

```php
// Entries where the 'title' field was changed
$query->addFilter(new JsonFilter(Query::JSON, 'title'));
```

> [!NOTE]
> The exact JSON filtering behaviour depends on the underlying database engine. MySQL and PostgreSQL support JSON path queries natively; SQLite has more limited support.

## ❌ NullFilter

Filters entries where a column is `NULL` or `NOT NULL`.

### Namespace

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\NullFilter;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Query;
```

### Usage

```php
// Entries where blame_id IS NULL (anonymous changes)
$query->addFilter(new NullFilter(Query::USER_ID, isNull: true));

// Entries where blame_id IS NOT NULL (authenticated changes)
$query->addFilter(new NullFilter(Query::USER_ID, isNull: false));
```

## 🔗 Combining Filters

Multiple filters are combined with `AND`:

```php
$query = $reader->createQuery(Post::class);

// All updates by user '42' in the last 30 days
$query->addFilter(new SimpleFilter(Query::TYPE, 'update'));
$query->addFilter(new SimpleFilter(Query::USER_ID, '42'));
$query->addFilter(new DateRangeFilter(
    Query::CREATED_AT,
    new \DateTimeImmutable('-30 days'),
    null
));

$entries = $query->execute();
```

## 📐 Ordering Results

```php
// Default order: created_at DESC, id DESC
// Override ordering:
$query->resetOrderBy();
$query->addOrderBy(Query::CREATED_AT, 'ASC');
$query->addOrderBy(Query::ID, 'ASC');
```

## 📄 Manual Pagination

```php
// 20 results starting at offset 40 (page 3)
$query->limit(20, 40);
$entries = $query->execute();
```

---

## Related

- 🔍 [Querying Audits](index.md)
- 📦 [Entry Reference](entry.md)

## 🌳 RootFilter

Keeps the entries indexed under an audit root (see [`#[AuditRoot]`](../providers/eloquent/attributes.md#-auditroot)),
optionally through some paths only. The entries it returns carry the path they were indexed under
(`$entry->rootPath`).

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\RootFilter;

$query = $reader->createQuery(Comment::class);
$query->addFilter(new RootFilter(Post::class, 42));             // every path
$query->addFilter(new RootFilter(Author::class, 7, ['post.author'])); // one path
```

`createQuery()` sets the name of the root index table on the query; the `root` option of `createQuery()` adds the
same filter.
