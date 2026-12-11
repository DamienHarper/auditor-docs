---
title: "Snapshots"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/snapshots
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/maintenance/snapshots.md
---
# Snapshots

> **Record the current state of existing models with `audit:snapshot`**

The history of a model starts with its first change once auditing is on: the models that existed before have no
entry. `php artisan audit:snapshot` writes one `insert` entry per existing model, flagged with `"snapshot": true` in
the diffs, that holds its current attributes. It wraps the `Snapshotter` of the Eloquent provider, as `audit:snapshot`
of the Doctrine provider wraps its own.

## 📸 Snapshotting

```bash
php artisan audit:snapshot "App\Models\Post" "App\Models\Comment"   # these models
php artisan audit:snapshot --all                                   # every audited model
php artisan audit:snapshot --all --dry-run                         # count the models to snapshot, write nothing
php artisan audit:snapshot "App\Models\Post" --force               # snapshot them all, history or not
```

| Argument / option    | Description                                                                         |
|----------------------|-------------------------------------------------------------------------------------|
| `models`             | Audited models to snapshot (class names)                                            |
| `--all`, `-a`        | Snapshot every audited model (give either the models or `--all`)                    |
| `--batch-size`, `-b` | Models read and written per database transaction (`500` by default)                 |
| `--force`, `-f`      | Also snapshot the models that already have an audit history                         |
| `--dry-run`          | Count the models to snapshot without writing anything                               |
| `--isolated`         | Do nothing if another `audit:snapshot --isolated` is running                        |

The command prints, per model, the rows read, the models snapshotted and the ones skipped.

- Models that already have an entry are skipped, so the command can run again safely (after a failure, or once more
  models are audited). `--force` writes a snapshot for them too: a manual checkpoint of the current state.
- The rows are read by key, without the global scopes of the model: soft deleted rows are snapshotted too.
- The attributes are recorded as stored (foreign keys as they are), with the usual ignored columns, masks and labels;
  a generated key is left out of the changes, as for an insert.
- Each batch is written in its own database transaction, with multi-row `INSERT` statements and one transaction id.
  A failure leaves the batches already written: run the command again to finish.
- The entries are blamed on the command (user `audit:snapshot`, `console` context), as every change made by an
  Artisan command.
- Models of the same table (same connection) share an audit table: their rows are snapshotted once, as the first of
  them (the command says so).
- Models of different tables (another connection, a `storage_mapper` or table prefix that maps them together) that
  share an audit table are refused without `--force`: the history of a row is found by its key in the audit table,
  so a row would be skipped when a row of the other table has the same key.
- A model named that is not audited (unknown, or disabled) makes the command fail before anything is written.

---

## 🚀 Next Steps

- 📤 [Export](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/export.md)
- 🧹 [Retention](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/retention.md)
