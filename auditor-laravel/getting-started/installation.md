---
title: "Installation"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/getting-started/installation
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/getting-started/installation.md
---
# Installation

> **Install auditor-laravel in your Laravel application**

This guide covers the installation of auditor-laravel in a Laravel application.

## 📋 Requirements

| Requirement                           | Version    |
|---------------------------------------|------------|
| PHP                                   | >= 8.4     |
| Laravel                               | 13         |
| auditor                               | >= 5.1     |
| auditor-eloquent-provider             | >= 1.0     |

## 📦 Install via Composer

```bash
composer require damienharper/auditor-laravel
```

This installs the package along with the `auditor` core library and the Eloquent provider.

## 🔌 Service Provider Registration

### Auto-Discovery (Recommended)

Laravel's package auto-discovery automatically registers `AuditorServiceProvider` and the `Auditor` facade alias. No manual step is required.

### Manual Registration

If auto-discovery is disabled, add the service provider to `bootstrap/providers.php`:

```php
return [
    // ...
    DH\AuditorLaravel\AuditorServiceProvider::class,
];
```

And add the facade alias to `config/app.php`:

```php
'aliases' => [
    // ...
    'Auditor' => DH\AuditorLaravel\Facades\Auditor::class,
],
```

## ⚙️ Publish Configuration

Publish the configuration file to `config/auditor.php`, and the stylesheets and script of the viewer to
`public/vendor/auditor/`:

```bash
php artisan auditor:install
```

(`php artisan vendor:publish --tag=auditor-config` and `--tag=auditor-assets` do the same; `--force` overwrites a
published configuration, the assets are always replaced.)

The defaults audit the models of `app/Models` that declare `#[Auditable]`: you only need to edit
`config/auditor.php` to audit models elsewhere (`discover`) or to set the options of a model (`entities`):

```php
// config/auditor.php
'discover' => [
    app_path('Models'),
    base_path('modules'),
],

'entities' => [
    App\Models\Post::class => ['ignored_columns' => ['updated_at']],
],
```

> [!TIP]
> Without cache, the `discover` directories are scanned at every request. In production, `php artisan optimize`
> caches the list of the discovered models (`auditor:cache`), and `optimize:clear` removes it (`auditor:clear`).
> Rebuild it whenever you add or remove `#[Auditable]` or change `discover`.

## 🗄️ Database Schema

The audit tables are created or updated after each `php artisan migrate`, even when no migration was pending: one
table per audited model (e.g. `posts_audit` for the `Post` model). Deployments and the `RefreshDatabase` trait of your
tests get them without any step of their own.

To manage them yourself, turn this off (`AUDITOR_UPDATE_SCHEMA_ON_MIGRATE=false`) and run the command:

```bash
php artisan audit:schema:update
```

Nothing changes on a rollback, with `--pretend`, nor when the migrations run on another connection than the one of
the audited models (`--database=tenant`, the migrations of a tenancy package): run `audit:schema:update` for those
databases.

## 👁️ Viewer (Optional)

Set `AUDITOR_VIEWER_ENABLED=true` to browse the audits under `/audit`, and define the `viewAudit` gate to choose who
can open it. The assets of the viewer are part of the `laravel-assets` tag, which the `post-update-cmd` script of the
Laravel skeleton publishes after each `composer update`; otherwise, publish them again after an update of the package:

```bash
php artisan vendor:publish --tag=auditor-assets --force
```

To customise its pages, publish the Blade views to `resources/views/vendor/auditor/` (`--tag=auditor-views`) and its
texts to `lang/vendor/auditor/` (`--tag=auditor-translations`). See [Audit Viewer](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md).

## ✅ Verification

1. **Mark a model as auditable** using the `#[Auditable]` attribute:
   ```php
   use DH\Auditor\Attribute\Auditable;
   use Illuminate\Database\Eloquent\Model;

   #[Auditable]
   class Post extends Model {}
   ```

2. **Run the migrations** to create the `posts_audit` table:
   ```bash
   php artisan migrate
   ```

3. **Enable the viewer** in `config/auditor.php`:
   ```php
   'viewer' => [
       'enabled' => true,
   ],
   ```

4. **Make a change** to a `Post` record and visit `/audit` to verify it appears in the viewer.

> [!TIP]
> If you don't see the viewer at `/audit`, make sure `viewer.enabled` is `true` and the `web` and `auth` middleware are satisfied.

## 📦 What Gets Installed

The service provider registers these bindings automatically:

| Service                                                             | Purpose                          |
|---------------------------------------------------------------------|----------------------------------|
| `DH\Auditor\Auditor`                                                | Main auditor service             |
| `DH\Auditor\Provider\Eloquent\EloquentProvider`                     | Eloquent provider                |
| `DH\Auditor\Provider\Eloquent\Persistence\Reader\Reader`            | Audit reader                     |
| `DH\AuditorLaravel\User\UserProvider`                               | User info for audit entries      |
| `DH\AuditorLaravel\Security\RoleChecker`                            | Access control for viewer        |

---

## ♻️ Long-Running Queue Workers

When running auditor inside **Laravel Queue workers**, the database connection may be recycled between jobs. Without proper handling, subsequent jobs silently fail because:

- The `EloquentSubscriber` holds stale transaction state from the previous job.
- The `EloquentProvider` reuses cached `PDOStatement` objects bound to a closed connection.

`AuditorServiceProvider` automatically registers a `JobProcessing` listener that calls `EloquentProvider::reset()` before each job. **No additional configuration is required** — this is handled out of the box.

> [!NOTE]
> `reset()` clears the prepared statement cache and any pending transaction buffers accumulated by the previous job.

---

## 🚀 Next Steps

- 🏁 [Quick Start](https://damienharper.github.io/auditor-docs/auditor-laravel/getting-started/quick-start.md) - Audit your first model, query the logs
- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md) - All configuration options
- 🏷️ [Entity Attributes](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md) - Configure models with PHP attributes
- 👁️ [Audit Viewer](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md) - Using the web interface
- 🔧 [Customization](https://damienharper.github.io/auditor-docs/auditor-laravel/customization.md) - Custom providers
