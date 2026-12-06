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
| `extra_data`     | JSON          | Custom extra data (see [Extra Data](../../extra-data.md))                   |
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
- A removal has empty `changes`.
- Associations and dissociations (pivot models) carry `source`, `target`, `is_owning_side` and `join_table` instead of `changes`.
- `source.label` is the string representation of the model when its class defines `__toString()`, `Class#id` otherwise.
- The values of a `#[Mask]` field are replaced (see [Attributes](attributes.md#-mask)).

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

When an audited model declares audit roots (`#[AuditRoot]` or the `roots` entity option), `updateAuditSchema()` also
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

1. Call `$schemaManager->updateAuditSchema()` to create the new audit table.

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

### PostgreSQL

- Native `JSON` support
- Consider `JSONB` for better indexing performance — this would require a custom migration

### SQLite

> [!NOTE]
> SQLite supports JSON operations natively from version 3.38+. Older versions store JSON as TEXT. SQLite is recommended for development and testing only.

## ⚡ Performance Considerations

1. **Indexed columns** - `type`, `transaction_id`, `created_at`, `(object_id, type)` and `(blame_id, created_at)` are indexed at creation time
2. **JSON storage** - Use native JSON types (MySQL, PostgreSQL) for the best query performance on `diffs`
3. **Archiving** - Implement a periodic cleanup or archiving strategy for high-volume applications
4. **Separate database** - Consider storing audits in a dedicated database to avoid impacting your application's performance

---

## Next Steps

- 🔍 [Querying Audits](../../querying/index.md)
- 🗄️ [Multi-Database Setup](multi-database.md)
- 💡 [Extra Data](../../extra-data.md)
