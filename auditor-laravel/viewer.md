---
title: "Audit Viewer"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/viewer
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/viewer/index.md
---
# Audit Viewer

> **Web interface for browsing audit logs**

The package includes a Blade web interface for browsing audit logs, the same as the viewer of
[auditor-bundle](https://github.com/DamienHarper/auditor-bundle) for Symfony: same pages, same phrases, same theme.

## ✨ Enabling the Viewer

```dotenv
AUDITOR_VIEWER_ENABLED=true
```

Or in `config/auditor.php`, with all options:

```php
'viewer' => [
    'enabled'        => true,
    'page_size'      => 50,
    'middleware'     => ['web', 'auth'],
    'prefix'         => 'audit',
    'activity_graph' => [
        'enabled' => true,
        'days'    => 30,
        'layout'  => 'bottom',
        'cache'   => ['enabled' => true, 'store' => null, 'ttl' => 300],
    ],
],
```

Then publish its stylesheets and script (`php artisan auditor:install` does it too):

```bash
php artisan vendor:publish --tag=auditor-assets --force
```

They are published to `public/vendor/auditor/`: `app.css` (the viewer), `preflight.css` (the reset of Tailwind,
loaded by the layout of the package only) and `viewer.js` (its behaviours). The tag is also part of `laravel-assets`:
an application whose `composer.json` runs `vendor:publish --tag=laravel-assets --force` after `composer update` (the
Laravel skeleton does) gets them updated with the package.

## 🛤️ Routes

The viewer registers these routes, under the `viewer.prefix` (`audit` by default) and the `viewer.middleware`:

| Route name            | URL                              | Description                        |
|-----------------------|----------------------------------|------------------------------------|
| `auditor.index`       | `/audit`                         | Overview                           |
| `auditor.export`      | `/audit/export`                  | Export of audit entries (streamed) |
| `auditor.entity`      | `/audit/{entity}/{id?}`          | Stream of a model, or history of an object |
| `auditor.transaction` | `/audit/transaction/{hash}`      | One action (database transaction)  |
| `auditor.user`        | `/audit/user/{id}`               | Actions of one user                |
| `auditor.revisions`   | `/audit/{entity}/{id}/revisions` | Pick two revisions of an object    |
| `auditor.compare`     | `/audit/{entity}/{id}/compare`   | Compare two revisions of an object |

The identifier of an object may hold slashes (a string key such as `docs/intro`). Rather than building these URLs,
use the [URL generator](#-generating-urls).

## 📄 Pages

The viewer tells each action (a database transaction) as a phrase, such as *alice changed Status: Draft → Published
and added to Tags: laravel and audit*, with its technical details one click away. The phrases can be translated or
written by your own code: see [Phrases](#-phrases). The objects they name link to their history, and are marked
*(deleted)* when they no longer exist (an object hidden by a global scope, such as a soft delete, is marked as well).

### Overview (`/audit`)

- **Recent activity**: the last 10 actions across the audited models the reader may view, with what they were done on
  (*alice on Post “Why audit?”: …*). An action touching many objects is summed up by type (*deleted 38 Post*); it is
  read whole, whatever the number of its entries (a page reads 1,000 entries at most: past that, the largest actions
  tell only their most recent entries).
- **What is audited**: the audited models (their name from the `auditor::fields` language file, key FQCN), their number
  of actions (as their stream counts them, cached with the activity graph when its cache is on and no `read_scope` is
  set), their latest activity and, when enabled, their [activity graph](#-activity-graph). The list can be sorted by
  name, number of actions or latest activity (`?sort=name_asc`, `name_desc`, `count_desc`, `count_asc`,
  `activity_desc`, `activity_asc`).

### Object History (`/audit/{entity}/{id}`)

The history of one object and of the models attached to it (`#[AuditRoot]`, `roots` model option, see
[Histories](https://damienharper.github.io/auditor-docs/auditor-laravel/histories.md)), newest first, grouped by day:

- one row per action: icon, author (linked to their actions), phrase, time, origin (Web, Command line, System),
  blame context and, when the author was impersonated, who impersonated them; the whole row leads to the action page,
  the objects it names to their own history; its details list every change with its raw field and values (long texts
  compared word by word; a text shows between quotes only when it would be misread without them: empty, with spaces at
  its ends, or looking like a number, a boolean or null), the transaction and the blame, and link to the action page;
- **filters**: who, what (`insert`, `update`, `remove`, `associate`, `dissociate`), field (needs native JSON search),
  origin (`http`, `console`, `system`), when (last 7, 30 or 90 days), and, when models can be attached, with or without
  them;
- **Show older actions** reads the next `page_size` actions through a cursor (`?after=`): a link, which `viewer.js`
  loads in place; the header counts the actions of the history;
- **Who changed what last**: the 8 fields changed most recently, with who changed them and when (or *at creation*);
- **Technical side**: class, identifier, audit tables read, number of entries.

```
/audit/App-Models-Post/42?who=12&what=update&field=status
/audit/App-Models-Post/42?origin=console&when=30&attached=0
```

The origin of an action comes from its blame context: `console` for an Artisan command, `system` for a queued job
(the `queue` context) and for anything else without HTTP request.

Only the `view` role of the object's class is checked: its history shows the entries of the attached models even to a
reader who cannot view their class (their links to their own history are hidden).

### Model Stream (`/audit/{entity}`)

Every action on a model, with the filters of the stream: type, user (`__anonymous__` for the entries without user),
changed field, and period.

> [!NOTE]
> The changed field filter requires native JSON support (MySQL 5.7+, MariaDB 10.2.3+, PostgreSQL 9.4+, SQLite 3.38+)
> and an audit table of the current format (`audit:schema:update` upgrades the older ones).
> It is hidden otherwise. On large audit tables, combine it with a period: the database has to read the diffs of every
> entry left by the other filters.

```
/audit/App-Models-User?type=update&user=42
/audit/App-Models-User?type=insert&user=__anonymous__
/audit/App-Models-User?field=email
/audit/App-Models-User?date_from=2026-01-01&date_to=2026-03-31
```

The dates are days, inclusive (the end date up to its last microsecond), in the `timezone` of the configuration.
Filters are kept by the pager.

Pages hold `page_size` actions (transactions), whatever their number of entries: every page but the last holds as many
actions, each one whole. A page reads 1,000 entries at most: past that, the small actions stay whole and the largest
ones share the rest, each telling only its most recent entries. The header counts the actions the filters keep, and a
page beyond the last one shows the last one.

### Action (`/audit/transaction/{hash}`)

One action: its phrase, the list of what it did, then every entry it wrote (up to 200), with its table and id, raw
fields and values, the transaction (and the date of its ULID), the blame and the raw diffs, which can be copied as
JSON. Opened from the history of an object (`?root=App\Models\Post:42`), it links to the previous and next actions of
that history.

### Actions of a User (`/audit/user/{id}`)

Everything a user did, across the audited models the reader may view, newest first, each action with what it was done
on (*On Post “Why audit?”: …*), with filters on the model (`on`), the type (`what`) and the period (`when`). The user is
identified by the `blame_id` recorded with each entry (up to 255 characters). Anonymous entries (no `blame_id`) have no
page.

### Compare Revisions (`/audit/{entity}/{id}/compare`)

From the history of an object, **Compare two states** lists its revisions: pick two of them to see the state of the
object before and after the changes made between them, field by field. The page links to the previous and next
revisions, so that the comparison can be moved along the history.

## 📤 Export

`/audit/export` streams audit entries, so that large exports do not load everything in memory. The history of an
object links to the export of its entries.

| Parameter    | Description                                                                         |
|--------------|-------------------------------------------------------------------------------------|
| `format`     | `ndjson` (default, recommended for large exports), `json` or `csv`                  |
| `entity`     | Model to export (`App-Models-Post`); all the models the user can view when omitted  |
| `id`         | Object ID                                                                           |
| `from`, `to` | Creation date range (`2026-01-01`, `2026-01-31 23:59:59`), read in the auditor timezone |
| `blame_id`   | User ID                                                                             |
| `anonymize`  | `1` to remove the user (ID, name, class, guard, impersonator) and the IP address    |

```
/audit/export?entity=App-Models-Post&format=csv&from=2026-01-01
```

It is the `AuditExporter` of the Eloquent provider, as the [`audit:export`](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/export.md) command: the same
columns (`Entry::toArray()`, diffs and extra data as JSON in CSV), and a date without time is its midnight. The export
follows the access rules of the viewer (see [Access Control](#-access-control)): a model the user cannot view is
refused (403, before the model is even looked up), or left out when no model is given; a model that is not audited
answers 404; an unknown format or an invalid date answers 400. The parameters are checked, and the queries built
through the [`read_scope`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#read_scope), before the download starts: a model the read scope
refuses answers 403 too (and is left out when no model is given). Once the download has started, an error (a database
failure) can only cut it short.

## 📊 Activity Graph

Each model card of the overview displays a sparkline: one bar per day, the number of actions (database transactions)
of that day, as the stream of the model counts them on that day. A bar leads to that stream.

| Option                       | Default    | Description                                                     |
|------------------------------|------------|-----------------------------------------------------------------|
| `activity_graph.enabled`     | `true`     | Show the graph (`AUDITOR_VIEWER_ACTIVITY_GRAPH`); `false` for the whole key hides it |
| `activity_graph.days`        | `30`       | Number of days, from 1 to 30                                    |
| `activity_graph.layout`      | `'bottom'` | `bottom`: below the model, full width; `inline`: next to the number of actions |
| `activity_graph.cache.enabled` | `true`   | Keep the counts in the cache (`false` for the whole key turns it off) |
| `activity_graph.cache.store` | `null`     | Cache store of `config/cache.php` (null: the default store)     |
| `activity_graph.cache.ttl`   | `300`      | Lifetime of the cached counts, in seconds                       |

The number of actions shown for each model on the overview is counted as the model stream counts them, and cached
with the graph (same lifetime): a count may lag behind by up to the cache lifetime, as the graph does. Without the
activity graph, or with its cache disabled, the actions are counted on every page load.

With a `read_scope`, the graph and the number of actions count only the actions the scope lets the reader see, and are
never cached: the scope depends on the reader (a tenant, for instance), so they are computed on every page load.

### 🗑️ Clear Cache Command

```bash
# Clear the whole activity graph cache (needs a store with tags: redis, memcached, array…)
php artisan audit:cache:clear

# Clear the cache of one model (any store)
php artisan audit:cache:clear --entity="App\Models\User"
```

With a store that supports tags, the entries carry the tag `dh_auditor.activity`. With another store (`file`,
`database`), only the cache of a model can be cleared; the rest expires after its lifetime.

## 🎨 Theme

The viewer follows the conventions of [shadcn/ui](https://ui.shadcn.com) without depending on it: every color of its
views is a CSS variable, exposed to Tailwind as a `dh-*` color (`dh:bg-dh-card`, `dh:text-dh-muted-foreground`,
`dh:border-dh-input`…). The palette is neutral and the primary button near black; the teal of the auditor logo marks
the activity bars, the selected revision and the focus ring (`dh-brand`), and, darkened to read as text, the links, the
time of an action and the current page (`dh-link`). The icon of an action tells its meaning: green for a creation, red
for a deletion, blue for any other change.

Every Tailwind class of the views carries the `dh:` prefix (`dh:hidden`, `dh:sm:inline`, `dh:hover:bg-dh-accent`…),
and the theme variables of Tailwind in `vendor/auditor/app.css` are `--dh-*` ones (`--dh-spacing`, `--dh-text-sm`…):
none of them meets a class or a variable of an application that uses Tailwind too, whatever the order of the
stylesheets on the page.

| Token                                         | Role                                             |
|-----------------------------------------------|--------------------------------------------------|
| `--dh-background`, `--dh-foreground`          | Page                                             |
| `--dh-card`, `--dh-card-foreground`           | Cards, tables                                    |
| `--dh-primary`, `--dh-primary-foreground`     | Primary button (Apply), checkboxes               |
| `--dh-muted`, `--dh-muted-foreground`         | Table headers, icons, secondary text             |
| `--dh-accent`, `--dh-accent-foreground`       | Hovered and selected rows                        |
| `--dh-border`, `--dh-input`, `--dh-ring`      | Borders, control borders, focus ring             |
| `--dh-brand`, `--dh-brand-from`, `--dh-brand-to` | Teal of the logo (bars, selection), its gradient |
| `--dh-deleted`, `--dh-inserted` (+ `-foreground`) | Removed and added text in the diffs          |
| `--dh-warning` (+ `-foreground`, `-border`)   | Notices of the comparison page                   |
| `--dh-link`, `--dh-link-foreground`           | Links, the clickable time of an action, current page |
| `--dh-create`, `--dh-update`, `--dh-delete` (+ `-foreground`) | Icon of an action by its meaning     |

Redefine any of them to restyle the viewer, after the stylesheet of the package (for instance in the `stylesheets`
section of an overridden `layout.blade.php`):

```css
:root { --dh-primary: #4f46e5; --dh-brand: #4f46e5; }
.dark { --dh-primary: #a5b4fc; --dh-brand: #a5b4fc; }
```

## 🌙 Dark Mode

The header holds a dark/light toggle. The dark values of the tokens apply under a `dark` class on an ancestor, set on
`<html>` by `viewer.js`: it follows the system preference (`prefers-color-scheme`) until the reader clicks the toggle,
whose choice is kept in `localStorage`.

## 🔐 Content Security Policy

The viewer carries no inline script, event handler attribute nor `style` attribute: its behaviours (theme, sort of the
model list, filters submitted on change, technical mode, copy of the raw diffs, older actions loaded in place) live in
`vendor/auditor/viewer.js`, and its styles in `vendor/auditor/app.css` and `vendor/auditor/preflight.css`. It
therefore works under a strict policy such as `script-src 'self'; style-src 'self'`, as long as the published assets
are served from your origin.

## 🔒 Access Control

### The `viewAudit` Gate

Define the `viewAudit` gate to choose who can open the viewer at all, in the `boot()` method of a service provider:

```php
use Illuminate\Support\Facades\Gate;

Gate::define('viewAudit', fn (User $user): bool => $user->is_admin);
```

Every page of the viewer checks it (403 when it denies). A gate whose closure takes a non-nullable user denies guests;
give it a nullable one (`?User $user`) to decide for them too.

> [!WARNING]
> Without a `viewAudit` gate, the viewer only relies on its middleware (`['web', 'auth']` by default: any logged-in
> user) and on the `view` roles of the models. When a model requires no role, every user who passes the middleware sees
> its audits. Define the gate unless that is what you want.

### Middleware

The `viewer.middleware` option sets the middleware of every route of the viewer and of the export. The package adds
its own around them: the [access log](#access-log) first (when it is on), then `EnsureAuditorIsEnabled` (404 while
auditor is disabled), then yours, then `AuthorizeViewer`, which checks the gate:

```php
'viewer' => [
    'middleware' => ['web', 'auth', 'verified'],
],
```

### Model Roles

Restrict the audits of a model to the users granted the abilities of its `view` roles (see
[Role Checker](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/role-checker.md)):

```php
'entities' => [
    App\Models\User::class => [
        'roles' => ['view' => ['admin', 'auditor']],
    ],
],
```

Or with an attribute:

```php
use DH\Auditor\Attribute\Auditable;
use DH\Auditor\Attribute\Security;

#[Auditable]
#[Security(view: ['admin'])]
class User extends Model {}
```

A model the reader cannot view is left out of the overview and of the actions of a user, and its pages answer 403. In
the phrases and diffs, an object of such a model is shown as plain text, without link.

### Restricting the Entries (Read Scope)

Roles decide whether the history of a model can be viewed at all. To restrict which entries are shown, for instance
those of the current tenant, set the [`read_scope`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#read_scope) option: the viewer reads
through it, as the `Auditor` facade and the `Reader` do, and the counts and pages only cover the entries in the scope.
The user and type lists of a model stream then come from the 2,000 most recent entries in the scope, and the activity
graph, the counts and the authors of a history are not cached.

### Access Log

The access log tells who read or exported the audit: one line per request of the viewer and of the export, at the
`info` level, in a log channel of `config/logging.php`. It is off by default:

```dotenv
AUDITOR_VIEWER_ACCESS_LOG=true
AUDITOR_VIEWER_ACCESS_LOG_CHANNEL=audit_access   # the default channel when empty
```

```
Audit viewer request: auditor.export {"route":"auditor.export","route_params":[],"query":{"format":"csv","entity":"App-Models-Post","from":"***"},"unknown_params":0,"status":200,"user":"admin@example.com","impersonator":null,"ip":"192.168.1.42"}
```

The context holds:

- `route` and `route_params`: the page (the model, the object id, the transaction or the user it shows);
- `query`: the parameters of the query string that the viewer and the export read, with the values of the filters
  replaced with `***`. Only values from a closed set are kept: `format`, `anonymize`, `attached`, `what`, `type`,
  `origin`, `when`, `sort` and `page` when the value is one they accept, `entity` when it names an audited model. A
  searched value, or a value that `#[Mask]` keeps out of the audit, never reaches the log;
- `unknown_params`: the number of the other parameters, whose names are not logged either;
- `status`: the status code of the response. A request refused by the middleware (a guest sent to the login page),
  by the `viewAudit` gate or by the `view` roles is logged (`302`, `403`…). For an export, the status is known when
  the download starts: a `200` does not tell that the stream ended without error. Nothing is logged while auditor is
  disabled;
- `user`: the user of the [user provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/user-provider.md), as in the audit entries (the email of
  the user, or their id), null for a guest; `impersonator`: the user who impersonates them (the
  [`impersonator_resolver`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#impersonator_resolver)), null otherwise;
- `ip`: the client IP given by the [security provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/security-provider.md), as in the audit
  entries: anonymized when [`anonymize_ip`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#anonymize_ip) is on.

To keep these lines apart, give them a channel of their own:

```php
// config/logging.php
'channels' => [
    'audit_access' => [
        'driver' => 'daily',
        'path' => storage_path('logs/audit-access.log'),
        'level' => 'info',
        'days' => 90,
    ],
],
```

> [!NOTE]
> It is an application log, not an audit of reads: nothing is written to the audit tables. The histories that your
> own pages read (the [`<x-auditor::history>`](https://damienharper.github.io/auditor-docs/auditor-laravel/histories.md#-in-your-pages) component, `auditHistory()`) are not
> logged.

## 🔗 URL Format

Model namespaces use dashes instead of backslashes in URLs:

```
App\Models\User → App-Models-User
```

```php
use DH\AuditorLaravel\Helper\UrlHelper;

UrlHelper::namespaceToParam('App\Models\User'); // 'App-Models-User'
UrlHelper::paramToNamespace('App-Models-User'); // 'App\Models\User'
```

## 🔧 Generating URLs

Link your own pages to the viewer with `DH\AuditorLaravel\Viewer\AuditViewerUrlGenerator` (resolved by the container).
It hides the route names and parameters of the viewer, and the encoding of the model class in its URLs:

```php
use DH\AuditorLaravel\Viewer\AuditViewerUrlGenerator;

$urls = app(AuditViewerUrlGenerator::class);

// History of a model instance (its key is read from the model)
$url = $urls->generateEntityUrl($post);

// Stream of a class, history of one object, with viewer filters
$url = $urls->generateEntityUrl(Post::class);
$url = $urls->generateEntityUrl(Post::class, 42, ['what' => 'update', 'who' => '42']);

// Absolute URL, e.g. in an e-mail
$url = $urls->generateEntityUrl($post, absolute: true);

// Action and user timeline
$url = $urls->generateTransactionUrl($entry->transactionId);
$url = $urls->generateTransactionUrl($entry->transactionId, root: Post::class.':42'); // with previous / next actions of that history
$url = $urls->generateUserUrl($entry->userId);
```

The URLs are relative unless `absolute` is true. Each method returns `null` when the viewer cannot show the page:
viewer disabled, auditor disabled, model not audited, model without key yet, or an entry without user (anonymous
change) or without transaction id. Access rights are not checked: combine the link with `isViewable()` of the
[view helpers](#view-helpers) to show it only to users allowed to open it.

The filters are the query parameters of the page: `type`, `user`, `field`, `date_from`, `date_to` and `page` for the
stream of a model; `what`, `who`, `field`, `origin`, `when` and `attached` for the history of an object, which gets the
`type` and `user` filters as `what` and `who`.

## 💬 Phrases

The viewer tells an action (a `HistoryItem`) with `DH\AuditorLaravel\History\HistoryPhraser`: `phrase()` gives a
`Phrase`, `author()` its author. A phrase is made of fragments, one per change or group of changes (`fragments`, each
with its `parts`, its `icon` and the `changes` it tells), and `getParts()` lists the parts of the whole phrase:
`TextPart`, `ValuePart` and `ObjectReference` (`class`, `id`, `label`), each with a `kind` (`text`, `value`,
`object`). No part holds HTML.

The icon of a phrase is the one of its main change: `created`, `snapshot`, `deleted`, `edited`, `status` (an enum),
`toggle` (a boolean), `text` (a long text), `added`, `removed` or `json`. A describer may give another name, which your
views then need to know.

Each change, or group of changes, gives one fragment: the changes of the root first, then those of the attached models;
the fields of an entry in the order of its diff. Elements added to (or removed from) the same relation make one
fragment, and the same change made to more than 5 objects of a model is summed up (*deleted 38 Post*). In an action
that changes the fields of several objects, a field change names its object (*changed Colour of Tag “php”: blue →
red*), unless its phrase names it already or it is the object whose history is shown. Lists read "a, b and c" ("a, b,
c and 4 others" beyond 5), and values longer than 80 characters are cut.

### Without configuration

| Change | Phrase |
|---|---|
| created, snapshot, deleted | created Post “Why audit?” |
| set | set Published at: Nov 22, 2026, 6:41 PM |
| changed | changed Status: Draft → Published |
| changed (long text) | edited Body |
| cleared | cleared Deadline (Nov 30, 2026) |
| added, removed | added to Tags: laravel and audit |
| JSON attribute | edited Metadata (seo.description) |

Values are read through the casts of the model: an enum gives its label when it implements Symfony's
`TranslatableInterface` (its value otherwise), a `date` or `datetime` cast the format of the locale (medium date, short
time), a boolean "yes" or "no", no value "empty"; a value that cannot be read as its type is shown as stored. A value
written with a label (`#[DiffLabel]`, the label of a related model) shows that label.

Eloquent has no cast for a long text nor for a time: a text change is told as *edited Body* when one of its values is
longer than 80 characters, and a time column shows its value as stored. A model without label (no
`entity_label_resolver`) is named by its key: *created Post “#42”*.

The package ships its phrases in the languages of the viewer (de, en, es, et, fr, it, nl, ru, uk). Another locale gets
the phrases of the fallback locale of the application (`app.fallback_locale`), or translations of its own (below).

### With translations

The phrases and labels come from two language files of the package, overridable in `lang/vendor/auditor/{locale}/`:

- `fields.php`: model names (key FQCN, the short class name otherwise) and attribute labels (key `FQCN.attribute`,
  the humanized attribute otherwise: `published_at` gives "Published at");
- `history.php`: phrases, keyed `FQCN.kind` for a creation, a snapshot or a deletion and `FQCN.attribute.kind` for a
  field change, where kind is `created`, `snapshot`, `deleted`, `set`, `changed`, `cleared`, `added`, `removed` or
  `json`; add `.bulk` for the summary of several objects (followed by their names, `named` key, up to 5 objects). The
  `field_of` key gives the `{field}` of a field change that names its object (*Colour of Tag “php”*).

Both are [ICU MessageFormat](https://unicode-org.github.io/icu/userguide/format_parse/messages/) messages (`{count,
plural, …}`), not the `:placeholder` syntax of Laravel. Write the keys flat, as one string each:

```php
// lang/vendor/auditor/fr/fields.php
return [
    'App\Models\Post' => '{count, plural, one {article} other {articles}}',
    'App\Models\Post.status' => 'Statut',
];
```

```php
// lang/vendor/auditor/fr/history.php
return [
    'App\Models\Post.created' => "a créé l'article « {label} »",
    'App\Models\Post.status.changed' => 'a passé le statut de {old} à {new}',
    'App\Models\Post.tags.added' => '{count, plural, one {a ajouté le tag {names}} other {a ajouté les tags {names}}}',
    'App\Models\Post.deleted.bulk' => 'a supprimé {count} {entity}',
];
```

The messages of the package stay for the keys you leave out. `php artisan vendor:publish --tag=auditor-translations`
copies all of them to `lang/vendor/auditor/`, those of the viewer pages (`viewer.php`, Laravel syntax) included.

| Parameter | Value |
|---|---|
| `{label}` | label of the object (or `#id`) |
| `{old}`, `{new}` | formatted values of a field change |
| `{names}` | added or removed elements, changed paths of a JSON attribute, as "a, b and c" |
| `{count}` | number of elements, or of objects of a summary |
| `{field}` | label of the attribute |
| `{entity}` | name of the model, translated with the number of objects of a summary (1 otherwise) |

Only `{count}` is a number an ICU `plural` or `select` can test: the other parameters are inserted after the
translation, as parts of the phrase (the object of `{label}`, the values of `{old}` and `{new}`…).

To label attributes another way than the language file, bind `DH\Auditor\Contract\FieldLabelResolverInterface` to your
own implementation.

### With PHP

A change that needs the rest of the action to be told takes a describer: a class implementing
`DH\AuditorLaravel\History\ChangeDescriberInterface`, marked `#[AsChangeDescriber]` and listed in the
`change_describers` option. It returns the fragments of the change, built from text, values and object references, or
null (or an empty phrase) to hand the change on: to the describer of the model for an attribute describer, then to the
translated or default phrase:

```php
use DH\Auditor\History\Change;
use DH\Auditor\History\ChangeKind;
use DH\Auditor\History\HistoryItem;
use DH\AuditorLaravel\Attribute\AsChangeDescriber;
use DH\AuditorLaravel\History\ChangeDescriberInterface;
use DH\AuditorLaravel\History\Fragment;
use DH\AuditorLaravel\History\Part\ObjectReference;
use DH\AuditorLaravel\History\Phrase;

#[AsChangeDescriber(entity: Ticket::class, field: 'initiative_id')]
final class InitiativeDescriber implements ChangeDescriberInterface
{
    public function describe(Change $change, HistoryItem $item): ?Phrase
    {
        if (ChangeKind::Cleared !== $change->kind || null === $change->old) {
            return null;
        }

        $id = (string) $change->old;

        // the same action deleted that initiative?
        $deletion = array_find($item->getChanges(), static fn (Change $other): bool => ChangeKind::Deleted === $other->kind
            && Initiative::class === $other->entity
            && $id === $other->objectId);
        if (null === $deletion) {
            return null;
        }

        $initiative = new ObjectReference(Initiative::class, $id, $change->oldLabel ?? '#'.$id);

        // both changes are listed: the deletion is not told again
        return Phrase::of(Fragment::of(['deleted initiative ', $initiative, ', which held the ticket'], [$change, $deletion], 'deleted'));
    }
}
```

```php
// config/auditor.php
'change_describers' => [
    App\Audit\InitiativeDescriber::class,
],
```

Without `field`, the describer receives every change of the model that no attribute describer tells, the creation and
the deletion included. A class may carry several `#[AsChangeDescriber]`; two describers of the same changes are
refused. Describers are built by the container at each use (a singleton binding is kept), and run while the history is
displayed: they must cope with old entries (labels or values missing).

A fragment tells the changes it lists (the described change when it lists none): a describer that tells several
changes at once lists them all, and they are not told again by other fragments.

### Links

The objects of a phrase lead to the URL that `DH\AuditorLaravel\History\ObjectUrlResolverInterface` gives: by default,
their history in the viewer, followed only by readers granted the `view` role of their class (no link when the viewer
is disabled or the class is not audited). Extend it to send some classes to pages of your application:

```php
use DH\AuditorLaravel\History\ObjectUrl;
use DH\AuditorLaravel\History\ObjectUrlResolverInterface;
use DH\AuditorLaravel\History\Part\ObjectReference;
use Illuminate\Support\Facades\Gate;

// in the register() method of a service provider
$this->app->extend(ObjectUrlResolverInterface::class, fn (ObjectUrlResolverInterface $inner) => new class($inner) implements ObjectUrlResolverInterface {
    public function __construct(private ObjectUrlResolverInterface $inner) {}

    public function resolve(ObjectReference $reference): ?ObjectUrl
    {
        if (Ticket::class !== $reference->class) {
            return $this->inner->resolve($reference);
        }

        return new ObjectUrl(route('tickets.show', $reference->id), Gate::allows('view-ticket', $reference->id));
    }
});
```

`ObjectUrl::$visible` tells whether the reader may follow the link; null keeps the object as plain text.

### Authors

The author is the name recorded with the change ("User 42" when only the user id was recorded); without user,
"Command line" (an Artisan command), "Anonymous user" (a web request) or "System" (anything else, queued jobs included).

To show the current name of a user, bind `DH\AuditorLaravel\History\AuthorNameResolverInterface` to your
implementation: it returns the name, or null for a user that no longer exists ("Deleted user"). It is called once per
action: cache what it looks up. The binding is read at each use, so a `scoped` binding gets a new resolver per request
under Octane.

```php
$this->app->singleton(AuthorNameResolverInterface::class, App\Audit\AuthorNameResolver::class);
```

### View Helpers

The views of the package receive `$auditor`, a `DH\AuditorLaravel\View\ViewerHelpers` (the counterpart of the Twig
functions of the bundle), which an overridden view can use:

| Helper | Returns |
|---|---|
| `$auditor->phrase($item)` | the phrase of a `HistoryItem` (or `Phrase`, `Fragment`) as HTML, objects linked to their history |
| `$auditor->phraseText($item)` | the same phrase as plain text |
| `$auditor->shorten($item, $n)` | the first `$n` fragments of a phrase, followed by "and 4 other changes" |
| `$auditor->author($item)` | the author of an action |
| `$auditor->context($item, $rootClass, $rootId)` | what an action was done on ("on Post “Why audit?”") when it changes the fields of one object only, or null |
| `$auditor->entityName($class, $count = 1)` | the name of a model (`auditor::fields`, key FQCN), or its short class name |
| `$auditor->objectUrl($reference)` | where an object reference leads (`ObjectUrl`), or null |
| `$auditor->isDeleted($reference)` | whether the object of a reference no longer exists, as far as the page checked it |
| `$auditor->historyItem($entry)` | the action of a single `Entry` |
| `$auditor->isViewable($modelOrClass)` | whether the current user can open the history of a model |
| `$auditor->lastChange($model, $field)`, `lastChanges($model, $fields)` | the last `Change` of attributes (see [Histories](https://damienharper.github.io/auditor-docs/auditor-laravel/histories.md#-last-changes)) |
| `$auditor->fieldLabel($modelOrClass, $field)` | the label of an attribute |
| `$auditor->wordDiff($old, $new)` | a word by word comparison of two texts, as runs of `[kind, text]` (`equal`, `delete`, `insert`), or null |
| `$auditor->valueText($value)` | a value as the action details show it: a text as it is, between quotes only when it would be misread without them, any other value as JSON |
| `$auditor->timeAgo($date)`, `formatDateTime($date, $dateFormat, $timeFormat)`, `formatDate()`, `formatTime()` | dates in the format of the locale (`none`, `short`, `medium`, `long`, `full`) |
| `$auditor->entityUrl(…)`, `transactionUrl(…)`, `userUrl(…)` | the methods of the [URL generator](#-generating-urls) |

## 🎨 Customizing Views

Publish the Blade views to override them:

```bash
php artisan vendor:publish --tag=auditor-views
```

Keep only the views you change in `resources/views/vendor/auditor/`:

```
resources/views/vendor/auditor/
├── audit/
│   ├── audits.blade.php            # Overview
│   ├── object.blade.php            # History of an object
│   ├── entity.blade.php            # Stream of a model
│   ├── transaction.blade.php       # Action
│   ├── user.blade.php              # Actions of a user
│   ├── revisions.blade.php         # Revisions of an object
│   ├── compare.blade.php           # Comparison of two revisions
│   └── partials/                   # Blame, type badge, pager, activity sparkline
├── history/
│   ├── actions.blade.php           # Actions grouped by day, and the link to older ones
│   ├── row.blade.php               # One action
│   ├── details.blade.php           # Technical details of an action
│   ├── phrase.blade.php            # A phrase
│   ├── object-reference.blade.php  # An object named by a phrase
│   └── partials/                   # Icons, origin badges, day headings, values
├── components/
│   └── history.blade.php           # <x-auditor::history> component
└── layout.blade.php                # Base layout
```

> [!IMPORTANT]
> `vendor/auditor/app.css` only contains the classes of the views of the package, with the `dh:` prefix. An overridden
> view styles itself with prefixed classes and the `dh-*` tokens (`dh:bg-dh-card`, see [Theme](#-theme)); a class
> without the prefix, or that no view of the package uses, has no style. An overridden page of `audit/` keeps the
> `<div data-dh-auditor-viewer>` element that wraps its content: the reset of the viewer applies under it.

> [!NOTE]
> The changes of a JSON attribute are a deep diff: a tree whose leaves are `{new}`, `{old}` or `{new, old}`. A JSON
> object whose own keys are `new` / `old` therefore looks like a field diff: use `$entry->isDeepDiff($field)` for the
> root of a changeset and `$auditor->isDiffLeaf($node)` for the nodes inside a deep diff, not their keys.

### Custom Layout

To show the viewer inside the layout of your application, override `layout.blade.php`:

```blade
{{-- resources/views/vendor/auditor/layout.blade.php --}}
@extends('layouts.app')

@section('content')
    {{-- the viewer, with its own reset bounded to its content, and its behaviours (loaded without defer, so that the
         theme applies before the first paint) --}}
    <link rel="stylesheet" href="{{ asset('vendor/auditor/app.css') }}">
    <script src="{{ asset('vendor/auditor/viewer.js') }}"></script>

    <div class="container">
        @yield('dh_auditor_content')
    </div>
@endsection
```

`vendor/auditor/app.css` holds the `dh:` classes of the viewer, its tokens and its controls. It may come before or
after the stylesheets of your application, which keeps its own classes, theme and font. It does not reset your page
either: its reset, the one of Tailwind (Preflight) cut down to what the views need, only reaches the content of the
pages of the viewer, under a `data-dh-auditor-viewer` element. The layout of the package adds
`vendor/auditor/preflight.css`, the whole Preflight of Tailwind; a layout that extends yours does not need it.

> [!WARNING]
> The rules of the viewer sit in the cascade layers of Tailwind (`base`, `components`, `utilities`). A rule of your
> application outside any layer (Bootstrap, plain CSS such as `select { padding: … }`) wins over all of them on the
> elements it matches, whatever the order of the stylesheets. Put such rules in a layer, or scope them out of the
> viewer.

### Sections

| Section              | Description                          | Available in                     |
|----------------------|--------------------------------------|----------------------------------|
| `title`              | Page title                           | All pages                        |
| `stylesheets`        | CSS includes                         | All pages                        |
| `dh_auditor_content` | Main content area                    | All pages                        |
| `dh_auditor_header`  | Sub-header with back link & filters  | Model stream, revisions, comparison |
| `dh_auditor_pager`   | Pagination                           | Model stream, revisions          |
| `javascripts`        | JavaScript includes                  | All pages                        |

## 🌍 Translations

The pages are translated in English (`en`), French (`fr`), German (`de`), Spanish (`es`), Italian (`it`), Dutch
(`nl`), Russian (`ru`), Ukrainian (`uk`) and Estonian (`et`), following the locale of the application
(`App::setLocale()`, `app.fallback_locale` for the others). Their texts are in the `auditor::viewer` language file,
overridable in `lang/vendor/auditor/{locale}/viewer.php`; the phrases are described [above](#with-translations).

## 🚫 Disabling the Viewer

```dotenv
AUDITOR_VIEWER_ENABLED=false
```

Its routes are not registered: `/audit` answers 404. While auditor itself is disabled (`AUDITOR_ENABLED=false`, or
`Configuration::disable()` at runtime), the viewer and the export answer 404 too. A model without audit table (disabled with
`skip_disabled_entities`) has no pages either: they answer 404, and the overview leaves it out.

---

## 🚀 Next Steps

- 🛡️ [Role Checker](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/role-checker.md) - Per-model access control
- ⚙️ [Configuration](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md) - All viewer options
- 📜 [Histories](https://damienharper.github.io/auditor-docs/auditor-laravel/histories.md) - Histories of a model in your own code
