---
title: "Blame Context"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/customization/blame-context
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/customization/blame-context.md
---
# Blame Context

> **Record how a change was made: an Artisan command, a queued job, an import…**

A blame context is written in the `via` key of the `blame` JSON of every audit entry, next to the user. See the core
[Blame Context](https://damienharper.github.io/auditor-docs/auditor/configuration/blame-context.md) page for the model.

## 🧭 Pushing a context

The stack of the auditor configuration is bound in the container (`DH\Auditor\Blame\BlameContextStack`):

```php
use DH\Auditor\Blame\BlameContext;
use DH\Auditor\Blame\BlameContextStack;

final readonly class ProductImporter
{
    public function __construct(private BlameContextStack $blameContextStack) {}

    public function import(Batch $batch): void
    {
        $this->blameContextStack->run(
            new BlameContext('import', 'Import batch #'.$batch->id, ['file' => $batch->file]),
            function () use ($batch): void {
                // ... create or update products ...
            },
        );
    }
}
```

`run()` pops the context even when the callback throws. Under [Octane](https://laravel.com/docs/octane), the stack is
emptied at the start of every request, task and tick, so a context left behind does not leak into the next one.

## 🖥️ Artisan commands

Every command runs in a `console` context labelled with the command name: its audit entries get
`"via": {"type": "console", "label": "app:import-users"}`, and the command name is the blamed user (see
[User Provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/user-provider.md#-console-commands)). A command run with `Artisan::call()` from another one is blamed
until it ends, then the outer command again. A command run with `Artisan::call()` from an HTTP request or a queued job
is not: its changes keep the user and the context of the caller. Contexts that a command pushed and left on the stack
are dropped when it ends.

## 📨 Queued jobs

The changes a worker makes while it processes a job are blamed on the user who dispatched the job:

- When the job is dispatched, the current user (the user of the current blame context, or else the one returned by the
  user provider) is added to the hidden data of Laravel's [Context](https://laravel.com/docs/context), which travels in
  the payload of the job: its identifier, name and class, and its impersonator, if any.
- When a worker processes the job, it runs in a `queue` context labelled with the job name
  (`"via": {"type": "queue", "label": "App\\Jobs\\ImportProducts", "data": {"connection": "redis", "queue": "default"}}`)
  and the dispatcher is blamed instead of the worker command (`queue:work`), also in the contexts the job pushes and as
  the dispatcher of the jobs it dispatches. Contexts that the job pushed and left on the stack are dropped when it
  ends.

The user is stored with the job until it is processed, and in the failed jobs table if it fails. Set
[`blame_job_dispatcher`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#blame_job_dispatcher) to `false` to keep it out: jobs then still run
in a `queue` context, blamed on the worker command.

Jobs run synchronously (the `sync` connection, `dispatch_sync()`) are not affected: they keep the context and the user
of the code that dispatched them.

## 📖 Reading it back

```php
$entry->via; // ['type' => 'import', 'label' => 'Import batch #42', 'data' => ['file' => 'products.csv']]
```

---

## 🚀 Next Steps

- 👤 [User Provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/user-provider.md) - Custom user identification
- 📦 [Extra Data](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/extra-data.md) - Attach additional context to audit entries
