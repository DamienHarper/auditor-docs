---
title: auditor compared with laravel-auditing and laravel-activitylog
description: "How auditor-laravel differs from owen-it/laravel-auditing and spatie/laravel-activitylog: storage, transactions, many-to-many, masking, histories, viewer and tooling."
---

Laravel has two well-established packages to record model changes: [owen-it/laravel-auditing](https://github.com/owen-it/laravel-auditing)
and [spatie/laravel-activitylog](https://github.com/spatie/laravel-activitylog). Both are mature and widely used;
this page says where [auditor-laravel](/auditor-docs/auditor-laravel) takes a different road, so that you can pick
the one that fits. It reflects the packages as of December 2026: check their documentation for what changed since.

## In short

- **laravel-activitylog** is an *activity log*: it records what your code tells it to (`activity()->log(…)`), and can
  also log model events. Pick it when you mostly want a business timeline written by hand.
- **laravel-auditing** records the changes of Eloquent models in one `audits` table, with the old and new values,
  and can revert a model to an audit (`transitionTo()`). Pick it when you need reverting, or a single table that
  any Eloquent tool can query.
- **auditor-laravel** records every change of the audited models, many-to-many relations included, grouped by
  database transaction and written in that transaction, in one audit table per model; it ships a viewer, retention,
  export, histories of an object with its satellites, and test assertions. Pick it when the audit trail must be
  complete and reliable, and when you want to read it without building the screens yourself.

## Feature by feature

| | laravel-auditing | laravel-activitylog | auditor-laravel |
|---|---|---|---|
| Storage | One `audits` table (polymorphic) | One `activity_log` table (polymorphic) | One audit table per model, plus an index of histories |
| Created / updated / deleted | ✅ | ✅ (model events, opt-in per model) | ✅ |
| Many-to-many changes | ⚠️ through `auditAttach()` / `auditSync()` calls | ❌ | ✅ automatic, with a pivot model (`->using()`) |
| Changes grouped by transaction | ❌ | ❌ | ✅ one ULID per database transaction, across tables |
| Written in the same transaction | ✅ | ✅ | ✅ (rolled back with it) |
| Manual entries (business actions) | ⚠️ custom audit events | ✅ the core feature | ❌ (extra data and blame contexts on the recorded changes) |
| Choice of fields | include / exclude lists | `logOnly`, `logExcept`, … | `#[Ignore]`, ignored columns, allowlist, resolver |
| Masking sensitive values | ✅ redactors | ❌ | ✅ `#[Mask]`: hidden or keyed hash |
| Who and from where | user, IP, URL, user agent | causer | user and its class, guard, IP (anonymizable), impersonator, command or job |
| Readable values | ✅ casts and accessors | ✅ casts, related attributes | ✅ casts, `#[DiffLabel]`, phrases in 9 languages |
| History of an object and its satellites | ❌ | ❌ | ✅ `#[AuditRoot]`, `HasAuditHistory` |
| Revert to a version | ✅ `transitionTo()` | ❌ | ❌ |
| Retention | per-model threshold | `activitylog:clean` (days) | `audit:clean`, policies per model, scheduled |
| Export | ❌ | ❌ | ✅ NDJSON, JSON, CSV (command and viewer) |
| Snapshot of existing rows | ❌ | ❌ | ✅ `audit:snapshot` |
| Built-in viewer | ❌ (third-party Filament plugins) | ❌ (third-party plugins) | ✅ Blade viewer, protected by a Gate, also in a [Filament](/auditor-docs/auditor-filament) panel |
| Test assertions | ❌ | ❌ | ✅ `InteractsWithAudits` |
| Laravel versions | 11 to 13 | 12, 13 | 13 |

## Storage: one table, or one table per model

laravel-auditing and laravel-activitylog write every model to one table. Any Eloquent tool (Filament, API
resources, pagination) can read it as a model, and "everything a user did" is one query.

auditor writes one audit table per audited model (`posts_audit`). The tables stay small and their indexes match the
reads by object; the viewer, the `Reader` and the history of a root read several tables when needed. The entries
are read as `Entry` objects through the `Reader` or the `Auditor` facade, not as an Eloquent model.

## Moving from one to the other

The packages can run side by side while you switch: auditor writes to its own tables. Existing audits are not
converted; keep the old table readable for the period it must be kept, or export it.

## Read next

- [What auditor-laravel records](/auditor-docs/auditor-laravel)
- [Quick start](/auditor-docs/auditor-laravel/getting-started/quick-start)
- [Histories](/auditor-docs/auditor-laravel/histories)
- [auditor in a Filament panel](/auditor-docs/auditor-filament)
