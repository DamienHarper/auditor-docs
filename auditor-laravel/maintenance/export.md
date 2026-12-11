---
title: "Export"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/export
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/maintenance/export.md
---
# Export

> **Export audit entries as NDJSON, JSON or CSV with `audit:export`**

`php artisan audit:export` writes audit entries, model after model, most recent first, to the standard output or a
file. It wraps the `AuditExporter` of the Eloquent provider, with the options of `audit:export` of the Doctrine
provider. The [viewer](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md#-export) offers the same export over HTTP, at `/audit/export`.

## 📤 Exporting

```bash
php artisan audit:export > audit.ndjson                                     # every model, NDJSON
php artisan audit:export "App\Models\Post" --id=42 --format=json            # the history of one post
php artisan audit:export --from=2026-01-01 --to="2026-01-31 23:59:59" \
    --format=csv --output=storage/app/audit-2026-01.csv --anonymize
```

| Argument / option | Description                                                                                 |
|-------------------|---------------------------------------------------------------------------------------------|
| `models`          | Models to export (class names); all the models you may view by default                      |
| `--id`            | Only the entries of this object id                                                          |
| `--from`          | Only the entries created on or after this date                                              |
| `--to`            | Only the entries created on or before this date                                             |
| `--blame-id`      | Only the entries of this user id                                                            |
| `--format`        | `ndjson` (default: one entry per line, for large exports), `json` (one array) or `csv`      |
| `--anonymize`     | Leave the blame out: user id, user, impersonator, IP and context                            |
| `--output`        | Write to this file instead of the standard output                                           |

- Each entry is written as `Entry::toArray()`. In CSV (RFC 4180), the first line holds the column names, and the
  diffs and extra data are JSON; an export without any entry writes nothing, not even that line.
- Dates are read in the auditor [`timezone`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#timezone), in which the entries are stored. A
  date without time is its midnight: `--to=2026-01-31` stops at the start of that day.
- With `--output`, the file is created once the export can start (an invalid format or model leaves no file) and
  deleted when the export fails part way, and the command prints the number of entries written. Without it, the
  standard output holds the export only, whatever the verbosity (`-q`, `--silent`): errors go to the error output,
  and the exit code tells a failure.
- The entries are read through the reader: the `view` [roles](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/role-checker.md) of the models and the
  [`read_scope`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#read_scope) apply. Without models, the models you may not view are left
  out, and listed on the error output; a model named that cannot be read makes the command fail before anything is
  written.
- An Artisan command has no authenticated user: the models that set `view` abilities cannot be read, unless the
  [role checker grants the console](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/role-checker.md). Check the error output of an archive run.
- PDO MySQL buffers the whole result of a query by default: to keep the memory flat on a large table, give the
  storage connection `PDO::MYSQL_ATTR_USE_BUFFERED_QUERY => false` in its `options`.

---

## 🚀 Next Steps

- 📸 [Snapshots](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/snapshots.md)
- 🧹 [Retention](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/retention.md)
