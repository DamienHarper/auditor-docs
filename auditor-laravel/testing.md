---
title: "Testing"
description: "Assert in the tests of a Laravel application what auditor recorded: the InteractsWithAudits trait, models or class and key, JSON deep diffs and the database traits of Laravel."
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/testing
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/testing.md
---
# Testing

> **Assert in your tests what the audit recorded**

`DH\AuditorLaravel\Testing\InteractsWithAudits` reads the audit entries written by the code under test. Use it in a
test case of the application (`Tests\TestCase`), which boots the container it reads from.

```php
use App\Models\User;
use DH\AuditorLaravel\Testing\InteractsWithAudits;
use Tests\TestCase;

final class RenameUserTest extends TestCase
{
    use InteractsWithAudits;

    public function test_rename(): void
    {
        $user = User::factory()->create(['name' => 'John']);

        $this->put("/users/{$user->id}", ['name' => 'Jane']);

        $this->assertAuditCount(1, $user, type: 'update');
        $this->assertAuditFieldChanged($user, 'name', 'John', 'Jane');
    }
}
```

| Method | Description |
|---|---|
| `getAuditEntries(Model\|string $entity, int\|string\|null $id = null, ?string $type = null)` | Entries of a model class, most recent first, optionally of one object and of one type (`insert`, `update`, `remove`, `associate`, `dissociate`) |
| `assertAuditCount(int $expected, Model\|string $entity, int\|string\|null $id = null, ?string $type = null)` | Number of these entries |
| `assertAuditFieldChanged(Model\|string $entity, string $field, mixed $old, mixed $new, int\|string\|null $id = null)` | The most recent entry of the object that changed `$field` recorded it from `$old` to `$new` |

Both assertions take an optional last `$message` argument.

With [Pest](https://pestphp.com), add the trait to the test case in `tests/Pest.php`, then call the assertions on
`$this`:

```php
use DH\AuditorLaravel\Testing\InteractsWithAudits;

pest()->extend(Tests\TestCase::class)->use(InteractsWithAudits::class)->in('Feature');

it('renames a user', function () {
    $user = User::factory()->create(['name' => 'John']);
    $user->update(['name' => 'Jane']);

    $this->assertAuditFieldChanged($user, 'name', 'John', 'Jane');
});
```

- A model stands for its class and key: `assertAuditCount(2, $user)` is `assertAuditCount(2, User::class, $user->id)`.
  Give either a model or a class and a key, not both; a model that is not saved yet fails the assertions.
  `assertAuditFieldChanged()` needs an object: with a class, give its key in `id:`
  (`assertAuditFieldChanged(User::class, 'name', 'John', 'Jane', id: 42)`).
- The entries are read from the audit tables of the Eloquent provider, without the role checks nor the `read_scope`:
  a test does not need a logged-in user to read them.
- Models sharing a table share their audit table, and Eloquent records no discriminator: the entries of such models
  are read together.
- The values are compared as they are stored in the diff: a `#[DiffLabel]` value is an array with `value` and
  `label`, a `#[Mask]` value is masked, a date is a string. The keys of array values are compared in any order. An
  insert records the fields from `null`: `assertAuditFieldChanged($user, 'name', null, 'John')`.
- `assertAuditFieldChanged()` reads the `insert` and `update` entries only: associations, removals (whose diff holds
  the last values with [`full_snapshot_on_remove`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#full_snapshot_on_remove)) and the entries of
  [`audit:snapshot`](https://damienharper.github.io/auditor-docs/auditor-laravel/maintenance/snapshots.md) are not field changes.
- An unknown `$type` (`'delete'` instead of `'remove'`) throws an `InvalidArgumentException`, rather than match
  nothing.
- A model that is not audited, or has no audit table, fails the assertions with a clear message.
- A JSON field whose change is recorded as a deep diff has no old and new values: `assertAuditFieldChanged()` fails
  on it. Read its entry with `getAuditEntries()` and `$entry->getDiffs()`.

## Database traits

The audit entries of a database transaction are written when it commits, and changes made outside a transaction right
away. `RefreshDatabase` and `DatabaseTransactions` run each test in a transaction that is rolled back and never
committed: the Eloquent provider recognizes that transaction and writes the entries of the test inside it, so the
assertions see them, and they are rolled back with the test. A transaction that the test opens itself
(`DB::transaction()`) writes its entries when it commits, and none when it rolls back, as in production.

`DatabaseMigrations` and `DatabaseTruncation` work as well. With `RefreshDatabase` and `DatabaseMigrations`, the audit
tables are created after the migrations (see [`update_schema_on_migrate`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md)); with
`DatabaseTransactions`, create them with `audit:schema:update` like the tables of the test.
