---
title: "Retention"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/retention
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/maintenance/retention.md
---
# Retention

> **Delete the old audit entries with `audit:clean`, by hand or on a schedule**

Audit tables only grow. `php artisan audit:clean` deletes the entries created before a cutoff, following the
retention policies of the models. It wraps the `RetentionPruner` of the Eloquent provider, as `audit:clean` of
auditor-bundle wraps the Doctrine one.

## 🧹 Cleaning by Hand

```bash
php artisan audit:clean                                    # keep the last 12 months
php artisan audit:clean P90D                               # keep the last 90 days
php artisan audit:clean --date=2026-01-01                  # delete the entries created before this date
php artisan audit:clean --include="App\Models\Post"        # only these models (repeatable, -i)
php artisan audit:clean --exclude="App\Models\Payment"     # all models but these (repeatable, -x)
php artisan audit:clean --dry-run --dump-sql               # print the DELETE statements, delete nothing
```

| Argument / option | Description                                                                                  |
|-------------------|----------------------------------------------------------------------------------------------|
| `keep`            | Entries to keep, as an ISO 8601 duration greater than zero (`P12M` by default, `P7D`, `P1Y`…) |
| `--date`          | Delete the entries created before this date instead (any date PHP reads, e.g. `2026-01-31`), which must be in the past |
| `--policies`      | Apply the retention policies of the models only (see [Scheduled Pruning](#-scheduled-pruning)); not with `keep` nor `--date` |
| `--include`, `-i` | Models to clean (class names), all the audited models by default                            |
| `--exclude`, `-x` | Models not to clean                                                                         |
| `--dry-run`       | Compute the `DELETE` statements without running them                                        |
| `--dump-sql`      | Print the `DELETE` statements                                                               |
| `--force`         | Do not ask for confirmation (asked in production only)                                      |
| `--isolated`      | Do nothing if another `audit:clean --isolated` is running (Laravel's isolatable commands)   |

- Dates are compared in the auditor [`timezone`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#timezone), in which the entries are written:
  `--date` is read in that timezone too.
- A model named in `--include` or `--exclude` that has no audit table makes the command fail before anything is
  deleted, and so does a `--date` that is not in the past (`now`, `tomorrow`, a typo in the year), which would delete
  every entry.
- The command cleans audit tables: it prints each one with its models (see [Shared audit tables](#shared-audit-tables)).
- When the entries of an audit table are cleaned, the rows of the [audit root index](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md#-auditroot)
  of that table whose entry is gone are deleted too, also once no model has roots any more (the index is then only
  queried while it has rows of the table).
- The command does not count the deleted entries: `--dump-sql` prints the statements it ran.
- The command does not read through the reader: the [`read_scope`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#read_scope) and the
  `view` roles do not apply, the entries of every tenant are cleaned.

## 📜 Retention Policies

A model can keep its entries longer or shorter than the global cutoff, or keep only its most recent entries:

```php
// config/auditor.php
'entities' => [
    App\Models\Payment::class => [
        'max_age' => 'P7Y',          // ISO 8601 duration
    ],
    App\Models\Session::class => [
        'max_entries' => 10000,      // keep the 10,000 most recent entries
    ],
],
```

Or with the attribute:

```php
use DH\Auditor\Attribute\Auditable;

#[Auditable(maxAge: 'P7Y')]
class Payment extends Model {}
```

- `max_age` replaces the global cutoff for the model, even a `--date` given explicitly (as the Doctrine provider's
  command); `max_entries` applies on top of the age rule (ties on the creation date are broken by id). Exclude the
  model (`--exclude`) to keep its entries out of a run.
- The options of `entities` override the attribute key by key: setting only `max_age` keeps the attribute
  `maxEntries`, and `'max_age' => null` disables the attribute `maxAge` (per environment, for instance).
- `max_age` must be an ISO 8601 duration greater than zero, `max_entries` a positive integer (a string of digits is
  accepted, as environment values, and an empty string is `null`): an invalid option throws when the configuration is
  loaded, an invalid attribute value when the attribute is read, so that `audit:clean` never runs with a typo.

`audit:clean` prints the policies it applies before deleting anything, and checks all of them first: one invalid
policy and nothing is deleted.

### Shared audit tables

Models that share a database table (a model and its subclasses, two models of the same table) share an audit table,
which the provider cleans as a whole. `audit:clean` cleans it once, with the policy of the model of the table that has
one. The command fails before deleting anything when:

- `--include` or `--exclude` selects some of the models of the table only: select all of them or none;
- several models of the table have different policies (`P1Y` and `P12M` are the same): give them the same one.

## ⏰ Scheduled Pruning

Set `retention.schedule` to a cron expression to prune the entries with the
[Laravel scheduler](https://laravel.com/docs/scheduling):

```php
// config/auditor.php
'retention' => [
    'schedule'        => env('AUDITOR_RETENTION_SCHEDULE'),         // e.g. "0 3 * * *" or "@daily"
    'default_max_age' => env('AUDITOR_RETENTION_DEFAULT_MAX_AGE'),  // e.g. "P12M"
],
```

```dotenv
AUDITOR_RETENTION_SCHEDULE="0 3 * * *"
```

The scheduler then runs `audit:clean --policies --force --isolated`. **There is no global cutoff in that run**: only
the retention policies of the models apply, and a model without policy is left alone, unless `default_max_age` is set
(it is then the `max_age` of the models without one). Nothing is ever deleted automatically while `schedule` is
`null`, the default.

- The scheduler must run, as for any scheduled task: `php artisan schedule:work`, or a cron entry calling
  `php artisan schedule:run` every minute. `php artisan schedule:list` shows the task.
- `--isolated` skips a run while another `audit:clean --isolated` is running; the lock is held in the default cache
  store, which must be shared by the servers that run the scheduler (or schedule the command yourself with
  `onOneServer()`).
- Both values are checked when the application boots: an invalid cron expression or duration throws. An empty value
  (the environment variable set to nothing) is `null`.
- To log the output, choose the servers or the time zone of the run, schedule the command yourself instead, in
  `routes/console.php`, and leave `schedule` to `null`:

```php
use Illuminate\Support\Facades\Schedule;

Schedule::command('audit:clean --policies --force --isolated')
    ->dailyAt('03:00')
    ->onOneServer()
    ->appendOutputTo(storage_path('logs/audit-clean.log'));
```

## ⬆️ From the Earlier `audit:clean`

Before 1.0, `audit:clean` took `--keep-days` (90 by default) and `--entity`, cleaned without confirmation and had no
retention policies. Use the `keep` argument (`php artisan audit:clean P90D` keeps 90 days, the default is now 12 months,
as the Doctrine provider's command) and `--include`, and `--force` where the command runs unattended in production.
`CleanAuditLogsCommand` is now `final`: wrap the command (`$this->call('audit:clean', …)`) instead of extending it.

---

## 🚀 Next Steps

- 📤 [Export](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/export.md) the entries before deleting them
- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md)
- 🏷️ [Entity Attributes](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md)
