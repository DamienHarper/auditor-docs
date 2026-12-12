---
title: auditor compared with Gedmo Loggable and EntityAuditBundle
description: "How auditor and auditor-bundle differ from Gedmo Loggable and EntityAuditBundle for Doctrine ORM: what is stored, transactions, associations, viewer and maintenance."
---

Two other tools record the changes of Doctrine entities: the **Loggable** extension of
[Gedmo Doctrine Extensions](https://github.com/doctrine-extensions/DoctrineExtensions) and
[EntityAuditBundle](https://github.com/sonata-project/EntityAuditBundle) (Sonata). This page says where
[auditor-bundle](/auditor-docs/auditor-bundle) and the [Doctrine provider](/auditor-docs/auditor-doctrine-provider)
take a different road. It reflects the packages as of December 2026: check their documentation for what changed
since.

auditor-bundle is the successor of **DoctrineAuditBundle**: see
[Coming from DoctrineAuditBundle](/auditor-docs/auditor/getting-started/coming-from-doctrine-audit-bundle).

## In short

- **Gedmo Loggable** keeps versions of the fields you mark `#[Gedmo\Versioned]` in one log table, with the user and
  a version number, and can revert an entity to a version. Pick it when you want versioning of a few fields with
  reverting, and already use the Gedmo extensions.
- **EntityAuditBundle** copies the whole row of an audited entity into its revision table at each change, with a
  global table of revisions (date, user). Pick it when you need the full state of an entity at a revision, as rows.
- **auditor** records the diff of every change (insert, update, remove, many-to-many association and dissociation)
  in one audit table per entity, grouped by transaction and written in that transaction, with the user, IP and
  context; auditor-bundle adds a viewer, histories of an object with its satellites, retention, export, snapshots
  and test assertions.

## Feature by feature

| | Gedmo Loggable | EntityAuditBundle | auditor |
|---|---|---|---|
| What is stored | The versioned fields, per version | A full copy of the row, per revision | The diff (old and new value) of each change |
| Storage | One log table | One revision table per entity, plus a revisions table | One audit table per entity, plus an index of histories |
| Fields | Opt-in (`#[Gedmo\Versioned]`) | Every column | Every column, minus `#[Ignore]` / ignored columns, or an allowlist |
| Many-to-many changes | ❌ | ✅ associations are versioned with the entity | ✅ association and dissociation entries |
| Changes grouped by transaction | ❌ | ✅ one revision per flush | ✅ one ULID per database transaction, across tables |
| Who and from where | username | username | user and its class, firewall, IP (anonymizable), impersonator, command or message |
| Masking sensitive values | ❌ | ❌ | ✅ `#[Mask]`: hidden or keyed hash |
| Revert to a version | ✅ `revert()` | ⚠️ read the entity at a revision | ❌ |
| History of an object and its satellites | ❌ | ❌ | ✅ `#[AuditRoot]`, `RootQuery` |
| Viewer | ❌ | ✅ basic pages (and in Sonata Admin) | ✅ full viewer, history component |
| Retention, export, snapshots | ❌ | ❌ | ✅ policies per entity, scheduled pruning, NDJSON / JSON / CSV, `audit:snapshot` |
| Without Symfony | ✅ | ❌ | ✅ the Doctrine provider alone |

## Diffs or snapshots

Gedmo Loggable and EntityAuditBundle store states: the values of the versioned fields, or the whole row. Reading
"what changed" means comparing two states; reading "what it looked like" is direct.

auditor stores changes: each entry holds the old and the new value of the fields that changed, which is what an
audit trail is read for, and stays small for wide tables. The state of an object at a date is rebuilt from its
history; `audit:snapshot` records the starting state of entities that existed before auditing was enabled.

## Read next

- [Install auditor-bundle](/auditor-docs/auditor-bundle/getting-started/installation)
- [The Doctrine provider without Symfony](/auditor-docs/auditor-doctrine-provider/getting-started/quick-start)
- [Reading audit entries](/auditor-docs/auditor-doctrine-provider/querying/entry)
