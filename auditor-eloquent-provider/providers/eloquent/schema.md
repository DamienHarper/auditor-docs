---
title: "Schema Management"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/schema
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/providers/eloquent/schema.md
---
# Schema Management

> **Create and manage audit tables in your database**

This guide covers how to create and manage audit tables using the `SchemaManager`.

## 🔍 Overview

For each audited model, the provider creates a corresponding audit table to store the change history. The `SchemaManager` class handles all schema operations using the Illuminate Schema Builder.

## 🏗️ Audit Table Structure

Each audit table has the following structure (audit format **schema v2**, shared with the Doctrine provider):

```sql
CREATE TABLE posts_audit (
    id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    schema_version  SMALLINT UNSIGNED NOT NULL DEFAULT 2,
    type            VARCHAR(11)   NOT NULL,
    object_id       VARCHAR(255)  NOT NULL,
    discriminator   VARCHAR(255)  NULL,
    transaction_id  CHAR(26)      NULL,
    diffs           JSON          NULL,
    extra_data      JSON          NULL,
    blame_id        VARCHAR(255)  NULL,
    blame           JSON          NULL,
    created_at      DATETIME(6)   NOT NULL,

    INDEX type_<hash>_idx                (type),
    INDEX transaction_id_<hash>_idx      (transaction_id),
    INDEX created_at_<hash>_idx          (created_at),
    INDEX object_id_type_<hash>_idx      (object_id, type),
    INDEX blame_id_created_at_<hash>_idx (blame_id, created_at)
);
```

### Column Details

| Column           | Type          | Description                                                                 |
|------------------|---------------|-----------------------------------------------------------------------------|
| `id`             | BIGINT (PK)   | Auto-increment primary key                                                  |
| `schema_version` | SMALLINT      | Audit format of the entry: `2` (current), `1` for legacy entries            |
| `type`           | VARCHAR(11)   | Action: insert, update, remove, associate, dissociate                       |
| `object_id`      | VARCHAR(255)  | The primary key of the audited model                                        |
| `discriminator`  | VARCHAR(255)  | Reserved (model class, for future inheritance support)                      |
| `transaction_id` | CHAR(26)      | ULID shared by every entry of the same database transaction                 |
| `diffs`          | JSON          | Change data: `source` (summary of the model) and `changes`, see below       |
| `extra_data`     | JSON          | Custom extra data (see [Extra Data](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/extra-data.md))                   |
| `blame_id`       | VARCHAR(255)  | Identifier of the user who made the change                                  |
| `blame`          | JSON          | Who and how: `username`, `user_fqdn`, `user_firewall`, `ip`, plus `impersonator` and `via` when set |
| `created_at`     | DATETIME(6)   | When the audit entry was created (to the microsecond)                       |

### The `diffs` column

```json
{
    "source": {"id": 1, "class": "App\\Models\\Post", "label": "My post", "table": "posts"},
    "changes": {
        "title": {"new": "New title", "old": "Old title"},
        "body": {"new": "Some text", "old": null}
    }
}
```

- `old` and `new` are always both present (an insert has `old: null`, a field set to null has `new: null`).
- A generated (incrementing) key is not a change, unless the `audited_columns` of the model list it: the `source` block holds it. A natural key is recorded.
- A removal has empty `changes`, unless `full_snapshot_on_remove` is on: it then records every audited attribute as `old`, with a null `new` (see [Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md#-full-snapshot-on-remove)).
- Associations and dissociations (pivot models) carry `source`, `target`, `is_owning_side` and `join_table` instead of `changes`.
- `source.label` is the label given by the `entity_label_resolver`, or else the string representation of the model when its class defines `__toString()`, or else `Class#id`.
- The values of a `#[Mask]` field are replaced (see [Attributes](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#-mask)), the values of a `#[DiffLabel]` field are `{"value": …, "label": …}` (see [Attributes](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#-difflabel)).
- A JSON field is recorded as a deep diff, listed under `deep_diffs` (see [Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md#-json-deep-diffs)).

### The `blame` column

```json
{
    "username": "jane",
    "user_fqdn": "App\\Models\\User",
    "user_firewall": "web",
    "ip": "203.0.113.7",
    "impersonator": {"id": "1", "username": "admin", "fqdn": "App\\Models\\Admin"},
    "via": {"type": "import", "label": "Batch #42"}
}
```

`impersonator` is written when the user returned by the user provider has one, `via` when a blame context is
pushed on `$auditor->getConfiguration()->getBlameContextStack()`. The blame context in force when the first change of
a database transaction is recorded applies to every entry of that transaction. The column is `NULL` when there is
neither user, IP, firewall nor blame context.

### The audit root index

When an audited model declares audit roots (`#[AuditRoot]`, the `roots` entity option or a `root_resolver`), `updateAuditSchema()` also
creates a `{table_prefix}audit_root` table in each storage. It indexes the entries under their roots, so that the
history of a root also shows the changes made to its satellites:

| Column           | Type          | Description                                              |
|------------------|---------------|----------------------------------------------------------|
| `root_class`     | VARCHAR(191)  | FQCN of the root model                                   |
| `root_id`        | VARCHAR(191)  | Key of the root                                          |
| `root_path`      | VARCHAR(255)  | Root path that led to the root, such as `post.author`    |
| `audit_table`    | VARCHAR(191)  | Audit table of the entry                                 |
| `object_id`      | VARCHAR(255)  | Key of the audited model                                 |
| `transaction_id` | CHAR(26)      | Transaction of the entry                                 |
| `created_at`     | DATETIME(6)   | When the entry was created                               |

A root is indexed once per model and transaction, however many entries the model has in that transaction.
`RootIndexRebuilder` indexes existing entries (see [Rebuilding the index](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md#rebuilding-the-index)).

### Upgrading a legacy audit table

`updateAuditSchema()` upgrades an audit table created before schema v2 in place: it adds the `schema_version`,
`transaction_id` and `blame` columns, widens `type` to 11 characters and `created_at` to the microsecond. The
`schema_version` column is added with a default of `1`, so the existing entries are marked as legacy by the statement
that adds it, then its default becomes `2`. The legacy columns
(`transaction_hash`, `blame_user`, `blame_user_fqdn`, `blame_user_firewall`, `ip`) are kept and still read:
`Entry::fromArray()` uses `transaction_hash` as the transaction id of a legacy entry and builds its blame from the
legacy columns, and `Reader::getAuditsByTransactionId()` finds legacy entries by their `transaction_hash`. Drop the
legacy columns yourself once you no longer need the legacy entries.

## 🛠️ Using SchemaManager

### Creating the Schema Manager

```php
<?php

use DH\Auditor\Provider\Eloquent\Persistence\Schema\SchemaManager;

$schemaManager = new SchemaManager($provider);
```

### Updating the Schema

Creates audit tables for models that don't have one yet, and adds missing columns to existing ones:

```php
// Create / update all audit tables
$schemaManager->updateAuditSchema();
```

> [!NOTE]
> `updateAuditSchema()` is safe to run repeatedly. It checks for existing tables and columns before making changes.

### Getting the Audit Table Name

```php
// Get the computed audit table name for a model class
$tableName = $schemaManager->getAuditTableName(App\Model\Post::class);
// e.g., "posts_audit"
```

## 📛 Table Naming

### Default Naming

By default, audit tables are named: `{model_table}_audit`

| Model Table | Audit Table       |
|-------------|-------------------|
| `users`     | `users_audit`     |
| `posts`     | `posts_audit`     |
| `blog_posts`| `blog_posts_audit`|

### Custom Prefix/Suffix

```php
use DH\Auditor\Provider\Eloquent\Configuration;

// Prefix only: audit_posts
$config = new Configuration([
    'table_prefix' => 'audit_',
    'table_suffix' => '',
]);

// Suffix only: posts_history
$config = new Configuration([
    'table_prefix' => '',
    'table_suffix' => '_history',
]);

// Both: audit_posts_log
$config = new Configuration([
    'table_prefix' => 'audit_',
    'table_suffix' => '_log',
]);
```

## 🔄 Schema Changes

### Adding a New Audited Model

When you add `#[Auditable]` to a new model and add it to the configuration:

1. Call `$schemaManager->updateAuditSchema()` to create the new audit table (a model disabled by its configuration
   gets none with the `skip_disabled_entities` option, see [Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md#-skipping-disabled-entities)).

### Removing an Audited Model

> [!NOTE]
> When you remove a model from the auditing configuration, the audit table is **not** automatically deleted. Historical data is preserved. Drop the table manually if you no longer need it.

### Modifying Model Fields

> [!TIP]
> Adding or removing fields from a model requires **no schema changes** to the audit table. Diffs are stored as JSON, so new fields appear in future audits automatically and removed fields simply won't appear in new entries.

## 🗄️ Database-Specific Notes

### MySQL / MariaDB

- Native `JSON` column type is used for `diffs`, `extra_data` and `blame`
- InnoDB engine is recommended for transactional integrity
- On MariaDB, the [`compression`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md#-compression) option stores `diffs` and `extra_data` as compressed
  columns (`JSON COMPRESSED`); MySQL has no column compression

### PostgreSQL

- Native `JSON` support
- Consider `JSONB` for better indexing performance — this would require a custom migration

### SQLite

> [!NOTE]
> SQLite supports JSON operations natively from version 3.38+. Older versions store JSON as TEXT. SQLite is recommended for development and testing only.

## 🧹 Retention, snapshots and export

Three services work on the audit tables. They write nothing on their own: call them from a command or a scheduled job
(auditor-laravel wraps them in Artisan commands).

### Retention: `RetentionPruner`

```php
use DH\Auditor\Provider\Eloquent\Persistence\Retention\RetentionPruner;

$pruner = new RetentionPruner($provider);
$entities = $pruner->getAuditableEntities();     // every model with an audit table
$policies = $pruner->getPolicies($entities);     // throws once, listing every invalid policy
$defaultCutoff = $pruner->now()->sub(new \DateInterval('P12M'));

foreach ($entities as $entity) {
    // returns the DELETE statements, parameters inlined; nothing is deleted with $dryRun = true
    $statements = $pruner->pruneEntity($entity, $policies[$entity] ?? null, $defaultCutoff, dryRun: false);
}
```

An entry is deleted when it is older than the model `max_age` (or, without one, than the default cutoff; no cutoff at
all keeps every entry), or when it is not among the `max_entries` most recent entries of the model (ties on the
creation date broken by id). Dates are compared in the `timezone` of auditor. The rows of the
[audit root index](#the-audit-root-index) whose entry is gone are deleted with the entries. Models that share a
database table share an audit table: the policy of one of them applies to all their entries.

### Snapshots: `Snapshotter`

The history of a model that existed before auditing starts with its first change. A snapshot records its current state
as an `insert` entry flagged with `"snapshot": true` in the diffs:

```php
use DH\Auditor\Provider\Eloquent\Auditing\Snapshot\Snapshotter;

$snapshotter = new Snapshotter($provider);
$snapshotter->count(Post::class);                // rows to read
$result = $snapshotter->snapshot(Post::class, batchSize: 500, force: false, dryRun: false, onBatch: static function (int $read, int $snapshotted): void {
    // progress
});
$result->snapshotted;                            // entries written (or that would be, in a dry run)
$result->skipped();                              // models that already have an audit history
```

The rows are read by key, without the global scopes of the model (soft deleted rows included). The attributes are
recorded as stored (foreign keys as they are), with the usual ignored columns, masks and labels; a generated key is left
out of the changes, as for an insert. Each batch is written in its own database transaction of the storage connection,
with multi-row `INSERT` statements and one transaction id, under the current blame context. Models that already have an
entry are skipped unless `force` is `true`. Pass `dryRun: true` to count without writing.

### Export: `AuditExporter`

```php
use DH\Auditor\Provider\Eloquent\Persistence\Export\AuditExporter;

$stream = fopen('audit.ndjson', 'w');
$count = new AuditExporter($provider)->export(
    static fn (string $data) => fwrite($stream, $data),
    format: 'ndjson',                            // or 'json' (one array), 'csv' (diffs and extra data as JSON)
    entities: [Post::class],                     // every model the user may view when empty
    objectId: null,
    from: new \DateTimeImmutable('2026-01-01'),
    to: null,
    blameId: null,
    anonymize: true,                             // leaves the user, impersonator, IP and context out
);
```

The entries are read through the `Reader` (the `view` roles and the `read_scope` option apply), model after model, most
recent first, and hydrated one at a time. An unknown format or a model named in `entities` that cannot be read throws
before anything is written; without `entities`, the models the current user may not view are left out. Each entry is
written as `Entry::toArray()`.

- `from` and `to` are converted to the timezone of the auditor, in which the entries are stored.
- CSV follows RFC 4180 (quotes doubled, no escape character: `fgetcsv($handle, escape: '')` reads it back). An export
  without any entry writes nothing, not even the header line. Cells are written as they are: a value starting with `=`,
  `+`, `-` or `@` (a user name, a field value) may be read as a formula by a spreadsheet, so import the file as text.
- `to` is compared to the microsecond: to include a whole day, pass the end of the day
  (`->setTime(23, 59, 59, 999_999)`).
- PDO MySQL buffers the whole result set of a query by default: to keep the memory flat on a large table, give the
  storage connection `PDO::MYSQL_ATTR_USE_BUFFERED_QUERY => false` (in its `options`).

## ⚡ Performance Considerations

1. **Indexed columns** - `type`, `transaction_id`, `created_at`, `(object_id, type)` and `(blame_id, created_at)` are indexed at creation time
2. **JSON storage** - Use native JSON types (MySQL, PostgreSQL) for the best query performance on `diffs`
3. **Archiving** - Prune old entries on a schedule with [`RetentionPruner`](#retention-retentionpruner), or export them first
4. **Separate database** - Consider storing audits in a dedicated database to avoid impacting your application's performance
5. **Batch INSERT** - The [`batch_size`](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md#-batch-insert) option writes the entries of a transaction with
   multi-row `INSERT` statements

---

## Next Steps

- 🔍 [Querying Audits](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/querying.md)
- 🗄️ [Multi-Database Setup](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/multi-database.md)
- 💡 [Extra Data](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/extra-data.md)
