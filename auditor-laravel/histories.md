---
title: "Histories"
description: "Read the history of a model in a Laravel application: the HasAuditHistory trait, audit roots, cursor pages, the last change of a field, the Auditor facade and the Blade history component."
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/histories
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/histories.md
---
# Histories

> **Show users the history of a model and who changed each field**

The Eloquent provider gathers the audit entries of a model and of the models attached to it (a post with its
comments and attachments), groups them into actions, and tells who changed a field last. This page covers what
auditor-laravel adds; the concepts are in the [auditor](https://damienharper.github.io/auditor-docs/auditor/history.md)
documentation.

## 🧩 The HasAuditHistory trait

```php
use DH\Auditor\Attribute\Auditable;
use DH\AuditorLaravel\Concerns\HasAuditHistory;
use Illuminate\Database\Eloquent\Model;

#[Auditable]
class Post extends Model
{
    use HasAuditHistory;
}
```

| Method | Returns |
|---|---|
| `auditHistory(array $options = [])` | A `RootQuery`: the entries of the model and of the models indexed under it, most recent first |
| `lastAuditChange(string $field, array $options = [])` | The last `Change` of the field (its creation when never changed since), or `null` |
| `lastAuditChanges(array $fields, array $options = [])` | `field => ?Change` |

The trait reads through the `Reader` of the container: the `view` role of the model and the
[`read_scope`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#read_scope) option apply, and a model the current user may not view throws an
`AccessDeniedException`. A model that is not saved yet has no key and throws a `LogicException`.

## 🌳 Roots

The history of a model holds the entries of the models whose roots reach it: declare them with
[`#[AuditRoot]`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration/attributes.md#-auditroot) or the `roots` model option.

```php
#[Auditable]
#[AuditRoot('post')]
class Comment extends Model {}
```

Without roots, the history of a model holds its own entries only.

## 📜 Reading the history

`auditHistory()` returns the root query of the model, read by cursor pages:

```php
use App\Models\Post;
use DH\Auditor\History\ChangeExtractor;
use DH\Auditor\History\HistoryGrouper;
use Illuminate\Http\Request;

public function history(Request $request, Post $post)
{
    $page = $post->auditHistory()->fetch(20, $request->query('after'));
    $grouper = new HistoryGrouper(extractor: new ChangeExtractor([Post::class => ['title', 'status']]));

    return view('posts.history', [
        'items' => $page->group($grouper),   // list<HistoryItem>: one action per transaction
        'next' => $page->hasMore ? $page->lastCursor : null,
    ]);
}
```

Its options narrow the history:

| Option | Description |
|---|---|
| `include` | FQCNs of the models to read (all by default) |
| `paths` | Root paths to keep (all by default; the entries of the root itself are then left out) |
| `self` | Whether to read the entries of the root itself (`true` by default) |
| `type`, `blame_id`, `changed_field`, `blame_origin` | Same as `createQuery()` |

```php
$post->auditHistory(['include' => [Comment::class]])->count();   // changes of its comments
```

`RootQuery` also has `fetchTransactions()` (pages of transactions), `iterate()`, `count()` and `countTransactions()`.

Only the `view` role of the root is checked: reading the history of a model gives access to the entries of the
models indexed under it. Use `read_scope` to restrict what can be read, for instance to the current tenant.

## 🔎 Last changes

```blade
@php($change = $post->lastAuditChange('title'))
@if ($change)
    Title: {{ $change->getValue('title') }}, changed by {{ $change->entry->username ?? 'system' }}
    {{ \Illuminate\Support\Carbon::instance($change->entry->createdAt)->diffForHumans() }}
@endif
```

For a field never changed, the change is the creation of the model, which holds the requested fields: read the value
with `$change->getValue($field)` and its label with `$change->getLabel($field)`. For a JSON field changed since,
`getValue()` returns the deep diff tree (`$change->kind` is `ChangeKind::Json`): do not print it as is.

## 🔌 The Auditor facade

The `Auditor` facade is the `Reader` of the container. Besides `createQuery()` and the field reads, it reads roots and
criteria across the audit tables:

```php
use DH\Auditor\Reader\EntryCriteria;
use DH\AuditorLaravel\Facades\Auditor;

Auditor::createRootQuery(Post::class, $post->id, ['self' => false])->fetch(20);
Auditor::getReadableEntities();   // the audited models the current user may view, sorted
Auditor::find(new EntryCriteria(entities: [Post::class, Comment::class], blameIds: ['42']), 50);
```

`find()` implements the `AuditReaderInterface` of the core: a cursor page (`EntryPage`) of the entries matching the
criteria, most recent first. Without `entities`, it reads the models the current user may view; a model of
`entities` that the user may not view throws an `AccessDeniedException`.

## 🧩 In your pages

The `<x-auditor::history>` Blade component shows the history of a model in your own pages, next to its form for
instance: the actions on the model and on the models attached to it, told as phrases (see
[Phrases](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md#-phrases)), most recent first. It is the `<twig:DhAuditor:History>` component of
auditor-bundle.

```blade
<x-auditor::history :model="$post" />
```

| Attribute          | Default                               | |
|--------------------|---------------------------------------|---|
| `model`            | (required)                            | The audited model |
| `with`             | `[]`                                  | Elements of your application mixed with the actions (see below) |
| `grouper`          | one action per transaction            | A `DH\Auditor\History\HistoryGrouper` with a key of your own |
| `limit`            | the page size of the viewer (`viewer.page_size`) | Actions per page, as in the viewer; with a `grouper` that has a key of its own (an action may then span several transactions), entries per page, more when needed to keep the last action whole |
| `attached`         | `true`                                | Whether the actions on the attached models are included |
| `details`          | `false`                               | Technical details of the actions: `:details="true"`, or a Gate ability (`details="viewAuditDetails"`) |
| `after`            | from the query string                 | Cursor of the page to show (an invalid one is an error, unlike in the query string) |
| `cursor-parameter` | `auditor_after`                       | Query string parameter of the cursor |
| `element-view`     | none                                  | View that renders one element of your application (see below) |

Without access to the audits of its model (`view` roles), with a model that is not audited or not saved yet, the
component shows no action. It reads through the reader: the [`read_scope`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#read_scope)
applies, and an error of your application (a failing read scope, an invalid `limit` or `after`) is thrown, not hidden.

### Elements of your application

Comments, notes or emails that are not audited can be mixed with the actions. They implement
`DH\AuditorLaravel\History\HistoryElementInterface`, whose sort key compares with the one of the audit entries
(`Entry::getSortKey()`): build it with `SortKey::of()`.

```php
use DH\AuditorLaravel\History\HistoryElementInterface;
use DH\AuditorLaravel\History\SortKey;

class Comment extends Model implements HistoryElementInterface
{
    public function getSortKey(): string
    {
        return SortKey::of($this->created_at, 'comment-'.$this->id);
    }
}
```

```blade
<x-auditor::history :model="$post" :with="$post->comments" element-view="comments.history-line" />
```

```blade
{{-- resources/views/comments/history-line.blade.php --}}
<strong>{{ $element->author }}</strong> · {{ $element->created_at->diffForHumans() }}
<p>{{ $element->body }}</p>
```

The `element-view` view renders one element, given as `$element`. Without it, an element that implements `Htmlable`
is rendered as its HTML, any other as its text (`__toString()`, escaped). The `title` and `empty` slots replace the
heading and the text shown without any line:

```blade
<x-auditor::history :model="$post">
    <x-slot:title>Changes</x-slot:title>
    <x-slot:empty>Nothing changed yet.</x-slot:empty>
</x-auditor::history>
```

### Pages

The component shows one page of actions. Its "Older" link reloads the current page with the cursor of the next one in
the query string (`?auditor_after=…`, the other parameters kept); give two components on the same page their own
`cursor-parameter`. An element of your application is shown once, on the page whose actions surround it.

On the first page, the `data-dh-auditor-first-cursor` attribute of the component (its `firstCursor` property once
rendered) holds the position of its most recent entry: read the actions recorded since with
`$post->auditHistory()->fetch(since: $cursor)`. The attribute is absent while the history is empty.

"Open in the viewer" leads to the history of the model in the [viewer](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md), when it is enabled.

### Styling

The component renders the rows of the viewer, styled with Tailwind CSS classes that carry the `dh:` prefix: they never
meet the classes of your application. Load the stylesheet of the viewer, published by `php artisan auditor:install`
(or `vendor:publish --tag=auditor-assets`), on the pages that render it, before or after yours:

```blade
<link rel="stylesheet" href="{{ asset('vendor/auditor/app.css') }}">
```

It does not reset your page: its reset only reaches the elements of the component (under its `data-dh-auditor-history`
root), in the font of your page. What an element renders is left out of it: it keeps the margins, lists, links and
controls of your page. A `class` given to the component (`<x-auditor::history class="mt-4" …>`) joins the ones of its
root element and is styled by your own stylesheet. The dark values of the `dh-*` tokens apply under a `dark` class on
an ancestor (see [Theme](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md#-theme)).
