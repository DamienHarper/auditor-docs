---
title: "Filters Reference"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/filters
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/querying/filters.md
---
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
| `ChangedFieldFilter` | `ChangedFieldFilter` | Entries whose diff touches a field     |
| `BlameOriginFilter` | `BlameOriginFilter` | Entries made from some origins (web request, command…) |
| `ImpersonatorFilter` | `ImpersonatorFilter` | Entries made while a user impersonated another one |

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

Both bounds are inclusive and compared as they are, without conversion: give them in the timezone of the auditor.
`created_at` keeps microseconds, and the bounds are compared to the microsecond: `2024-01-31` alone stops at midnight,
so end the range at `23:59:59.999999` (`->setTime(23, 59, 59, 999_999)`) to include a whole day.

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

Filters entries by a scalar value inside a JSON column (`extra_data`, `diffs` or `blame`).

### Namespace

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\JsonFilter;
```

### Usage

```php
// Entries whose extra data has "department": "IT"
$query->addFilter(new JsonFilter('extra_data', 'department', 'IT'));

// Nested key: {"user": {"role": "admin"}}
$query->addFilter(new JsonFilter('extra_data', 'user.role', 'admin'));

// Pattern on the value
$query->addFilter(new JsonFilter('extra_data', 'department', 'IT%', 'LIKE'));

// One of several values
$query->addFilter(new JsonFilter('extra_data', 'status', ['active', 'pending'], 'IN'));

// Key missing, set to null, or no extra data at all
$query->addFilter(new JsonFilter('extra_data', 'department', operator: 'IS NULL'));
```

### Parameters

| Parameter  | Description                                                                                       |
|------------|---------------------------------------------------------------------------------------------------|
| `column`   | JSON column of the audit table                                                                    |
| `path`     | Key of the value, nested keys separated by dots (`user.role`), without double quotes, backslashes nor brackets |
| `value`    | Scalar (or `Stringable`) to compare with; a non-empty array for `IN` and `NOT IN`; ignored by `IS NULL` and `IS NOT NULL` |
| `operator` | `=` (default), `!=`, `<>`, `LIKE`, `NOT LIKE`, `IN`, `NOT IN`, `IS NULL`, `IS NOT NULL`          |
| `strict`   | `true` to throw when the database has no JSON support, instead of falling back to `LIKE` patterns |

The value at the path is read as text with the JSON functions of the database (`JSON_EXTRACT()` on MySQL and MariaDB,
`#>>` on PostgreSQL, `json_extract()` on SQLite), then compared with the value as JSON writes it: a number as its JSON
text, a boolean as `true` or `false`. So `3` and `'3'` both match the number `3` and the string `"3"`. A missing key, a
JSON `null` and a `NULL` column only match `IS NULL`: they never match `!=`, `NOT IN` nor `NOT LIKE`. `LIKE` follows the
database (case-insensitive on SQLite for ASCII letters). Only scalar values can be compared: a key holding an object or
an array is read as its JSON text. The keys of the path address the members of objects: a key made of digits (`tags.0`)
reads an element of an array on PostgreSQL only (counted from the end when negative); the `items[0]` syntax is refused.
Floats are compared as text too: one that JSON writes with an exponent (`1.0e+20`) may not match.

> [!NOTE]
> Native JSON support is needed: MySQL 5.7, MariaDB 10.2.3, PostgreSQL 9.4 or SQLite 3.38. Otherwise the filter falls
> back to `LIKE` patterns on the raw JSON text, without a PHP warning (Laravel would turn it into an exception): they
> look for the last key of the path anywhere in the document (a `null` under the same key elsewhere leaves the row out
> of `!=`, `NOT IN` and `NOT LIKE`), compare typed values (`3` matches the number `3` only, not `"3"` nor `30`), and
> `LIKE` only matches string values. Pass `strict: true` to throw an `InvalidArgumentException` instead.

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

## ✏️ ChangedFieldFilter

Restricts the results to the entries whose diff touches a given field, whatever the operation:

- inserts and updates that changed the field;
- removes recorded with `full_snapshot_on_remove` enabled (removes without a snapshot carry no field);
- legacy entries (`schema_version = 1`) of type insert or update that have the field.

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\ChangedFieldFilter;

// Through the createQuery() option
$query = $reader->createQuery(Post::class, ['changed_field' => 'title']);

// Or directly on the query
$query->addFilter(new ChangedFieldFilter('status'));

// Entries that changed any of several fields
$query = $reader->createQuery(Post::class, ['changed_field' => ['title', 'body']]);
```

The field name must be made of letters, digits and underscores (possibly dotted), otherwise an
`InvalidArgumentException` is thrown. It is always passed to the database as a bound parameter. The pivot entries
(`associate`, `dissociate`) are not found: they do not record the relation they were made through.

> [!NOTE]
> `ChangedFieldFilter` requires native JSON support (MySQL 5.7+, MariaDB 10.2.3+, PostgreSQL 9.4+, SQLite 3.38+) and
> throws an `InvalidArgumentException` otherwise; check `JsonPlatformHelper::isJsonSearchSupported($connection)`
> (`DH\Auditor\Provider\Eloquent\Persistence\Helper\JsonPlatformHelper`) beforehand to offer the filter only where
> it works.

> [!TIP]
> The predicate cannot use an index: the database reads the `diffs` of every row left by the other filters. Combine it
> with `object_id` or a date range on large audit tables.

## 🧭 BlameOriginFilter

Keeps the entries made from some origins (`DH\Auditor\History\BlameOrigin`): `http` (a user with a firewall, i.e.
a guard), `console`, `messenger` (blame context types) or `system` (anything else). Several origins are combined with
`OR`. It reads the `blame` JSON column, so it needs native JSON support; in an upgraded legacy table, the entries
written before schema v2 are told by their legacy `blame_user_firewall` column, as `BlameOrigin::fromEntry()` does.

```php
use DH\Auditor\History\BlameOrigin;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\BlameOriginFilter;

$query->addFilter(new BlameOriginFilter([BlameOrigin::Console, BlameOrigin::Messenger]));

// Or through the createQuery() option
$query = $reader->createQuery(Post::class, ['blame_origin' => 'http']);
```

## 🎭 ImpersonatorFilter

Keeps the entries made while a user impersonated another one: those whose `blame` JSON has an `impersonator` key,
written when the user provider returns a user with an impersonator. Given an identifier, it keeps those of that
impersonator only. It reads the `blame` JSON column, so it needs native JSON support.

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Filter\ImpersonatorFilter;

$query->addFilter(new ImpersonatorFilter());     // made by impersonating someone
$query->addFilter(new ImpersonatorFilter('1'));  // made by impersonator #1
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

- 🔍 [Querying Audits](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md)
- 📦 [Entry Reference](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying/entry.md)

## 🌳 RootFilter

Keeps the entries indexed under an audit root (see [`#[AuditRoot]`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#-auditroot)),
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
