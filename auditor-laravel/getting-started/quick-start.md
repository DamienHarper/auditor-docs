---
title: "Quick Start"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/getting-started/quick-start
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/getting-started/quick-start.md
---
# Quick Start

> **Audit your first Eloquent model**

This guide assumes auditor-laravel is [installed](https://damienharper.github.io/auditor-docs/auditor-laravel/getting-started/installation.md).

## 🏷️ Mark Your Models as Auditable

```php
use DH\Auditor\Attribute\Auditable;
use Illuminate\Database\Eloquent\Model;

#[Auditable]
class Post extends Model
{
    // ...
}
```

Models under `app/Models` are discovered (see the `discover` option). List a model in `config/auditor.php` to set
its options, or when it lives elsewhere:

```php
'entities' => [
    App\Models\Post::class => [
        'enabled'         => true,
        'ignored_columns' => ['updated_at'],
    ],
],
```

See [Entity Attributes](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md) for `#[Ignore]` and `#[Security]`.

## 🗄️ Create the Audit Tables

```bash
php artisan migrate
```

The audit tables are created or updated after the migrations, also when none was pending: run it again whenever you
audit a new model.

## 🔍 Query the Audit Logs

```php
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Reader;

$reader = app(Reader::class);
$entries = $reader->createQuery(Post::class)->execute();

foreach ($entries as $entry) {
    echo $entry->type;      // 'insert', 'update', 'remove', ...
    echo $entry->objectId;  // primary key of the model
    echo $entry->username;  // who made the change
    print_r($entry->getDiffs()); // what changed
}
```

Or through the `Auditor` facade:

```php
use DH\AuditorLaravel\Facades\Auditor;

$entries = Auditor::createQuery(Post::class)->execute();
```

To read the history of a model, with the models attached to it, and who changed a field last, see
[Histories](https://damienharper.github.io/auditor-docs/auditor-laravel/histories.md); to assert in your tests what was recorded, see [Testing](https://damienharper.github.io/auditor-docs/auditor-laravel/testing.md).

## 🔗 Many-to-Many Relations

Pivot changes are only audited when the relation uses a custom pivot model, with `->using()`:

```php
public function tags(): BelongsToMany
{
    return $this->belongsToMany(Tag::class)->using(PostTagPivot::class);
}
```

```php
use Illuminate\Database\Eloquent\Relations\Pivot;

class PostTagPivot extends Pivot
{
    // no extra code required
}
```

## 🧹 Artisan Commands

```bash
php artisan auditor:install                                       # publish the configuration
php artisan audit:schema:update                                   # create or update the audit tables
php artisan auditor:cache                                         # cache the discovered models (run by optimize)
php artisan auditor:clear                                         # remove that cache (run by optimize:clear)
php artisan audit:clean                                           # delete the entries older than 12 months (or the model's max_age)
php artisan audit:clean P90D --include="App\Models\Post"           # keep the last 90 days of one model
php artisan audit:roots:rebuild                                   # index existing entries under their audit roots
php artisan audit:snapshot --all                                  # record the current state of the existing models
php artisan audit:export --format=csv --output=audit.csv          # export the entries (ndjson, json or csv)
```

<a id="known-caveats"></a>

## ⚠️ Known Caveats

- **Bulk queries are not audited**: `Model::query()->update([...])` and `Model::query()->delete()` bypass the
  Eloquent model events.
- **Soft deletes**: a soft delete is recorded as a `remove` entry with `"soft_delete": true` in its `extra_data`;
  a restore is recorded as an `update` of `deleted_at`.

## 🚀 Next Steps

- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md) - All configuration options
- 👁️ [Audit Viewer](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md) - Browse the audit logs in your application
- 🔧 [Customization](https://damienharper.github.io/auditor-docs/auditor-laravel/customization.md) - User provider, role checker, extra data
