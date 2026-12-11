---
title: "Role Checker"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/customization/role-checker
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/customization/role-checker.md
---
# Role Checker

> **Customize access control for the audit viewer**

A role checker determines if the current user can access audit logs for a specific model.

## 📝 Interface

```php
namespace DH\Auditor\Security;

interface RoleCheckerInterface
{
    public function __invoke(string $entity, string $scope): bool;
}
```

**Parameters:**
- `$entity`: Model FQCN (e.g., `App\Models\User`)
- `$scope`: Access type (currently only `'view'`)

**Returns:** `true` to grant access, `false` to deny.

## 📦 Built-in Checker

The default `DH\AuditorLaravel\Security\RoleChecker`:

```php
public function __invoke(string $entity, string $scope): bool
{
    $entities = $this->provider->getConfiguration()->getEntities();
    $roles    = $entities[$entity]['roles'] ?? null;

    if (null === $roles || !array_key_exists($scope, $roles)) {
        return true;  // No abilities configured = grant access
    }

    $user = Auth::user();

    if (null === $user) {
        return false;  // Abilities configured but no user = deny access
    }

    // Check if user has any of the required Gate abilities
    return array_any($roles[$scope], fn ($ability) => Gate::forUser($user)->allows($ability));
}
```

The user is the one of the default guard, the user of `Gate::allows()`: the [user provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/user-provider.md) of the
blame does not take part in the check.

### Default Behaviour

| Scenario                              | Access        |
|---------------------------------------|---------------|
| No abilities configured for model     | ✅ Granted    |
| Abilities configured, no user         | ❌ Denied     |
| Empty list of abilities for the scope | ❌ Denied     |
| User passes any required Gate ability | ✅ Granted    |
| User fails all required Gate abilities| ❌ Denied     |

> [!IMPORTANT]
> Artisan commands, queued jobs, the scheduler and Tinker have no authenticated user: reading the audits of a model
> that sets abilities is refused there (`AccessDeniedException`), as in auditor-bundle. `audit:export` fails for such
> a model named, and leaves it out (listed on the error output) when it exports every model. To read them from the console,
> register a checker that grants it, and delegates to the built-in one otherwise:
>
> ```php
> // config/auditor.php
> 'role_checker' => fn (string $entity, string $scope): bool => app()->runningInConsole()
>     || app(DH\AuditorLaravel\Security\RoleChecker::class)($entity, $scope),
> ```
>
> `runningInConsole()` is also true in tests.

## ⚙️ Configuring Roles

### Via Config

```php
// config/auditor.php
'entities' => [
    App\Models\User::class => [
        'roles' => [
            'view' => ['admin', 'auditor'],
        ],
    ],

    App\Models\Post::class => [
        'roles' => [
            'view' => ['editor'],
        ],
    ],

    App\Models\Comment::class => [],  // No restrictions
],
```

### Via Attributes

```php
use DH\Auditor\Attribute\Auditable;
use DH\Auditor\Attribute\Security;

#[Auditable]
#[Security(view: ['admin', 'auditor'])]
class User extends Model
{
    // ...
}
```

> [!NOTE]
> The ability strings map to Laravel Gate abilities. Define them in `AuthServiceProvider` (or `AppServiceProvider` in Laravel 11+) using `Gate::define()` or policies.

## 🔧 Creating a Custom Checker

### Basic Example

```php
<?php

namespace App\Audit;

use DH\Auditor\Security\RoleCheckerInterface;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;

class CustomRoleChecker implements RoleCheckerInterface
{
    public function __invoke(string $entity, string $scope): bool
    {
        // Super admins can view everything
        if (Gate::allows('super-admin')) {
            return true;
        }

        // Require authentication for all audits
        if (null === Auth::user()) {
            return false;
        }

        return Gate::allows('view-audits');
    }
}
```

### Registration

```php
// config/auditor.php
'role_checker' => App\Audit\CustomRoleChecker::class,
```

The class is resolved from the service container, so constructor dependencies are auto-wired.

## 📚 Examples

### 🎯 Model-Specific Rules

```php
<?php

namespace App\Audit;

use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use DH\Auditor\Security\RoleCheckerInterface;
use Illuminate\Support\Facades\Gate;

class ModelRoleChecker implements RoleCheckerInterface
{
    private const MODEL_ABILITIES = [
        User::class    => ['manage-users'],
        Order::class   => ['manage-orders', 'accounting'],
        Payment::class => ['accounting'],
    ];

    public function __invoke(string $entity, string $scope): bool
    {
        // Super admin bypass
        if (Gate::allows('super-admin')) {
            return true;
        }

        $requiredAbilities = self::MODEL_ABILITIES[$entity] ?? [];

        // No restriction for unlisted models
        if (empty($requiredAbilities)) {
            return true;
        }

        foreach ($requiredAbilities as $ability) {
            if (Gate::allows($ability)) {
                return true;
            }
        }

        return false;
    }
}
```

### 🗳️ Using Laravel Policies

```php
<?php

namespace App\Audit;

use DH\Auditor\Security\RoleCheckerInterface;
use Illuminate\Support\Facades\Gate;

class PolicyRoleChecker implements RoleCheckerInterface
{
    public function __invoke(string $entity, string $scope): bool
    {
        // Delegate to a Gate policy check
        // Pass the entity FQCN as the subject
        return Gate::allows('audit-' . $scope, $entity);
    }
}
```

Define the corresponding policy gate:

```php
// AppServiceProvider::boot()
Gate::define('audit-view', function (User $user, string $entityClass): bool {
    // Custom logic based on $entityClass and $user
    return $user->hasRole('auditor');
});
```

### 🔗 External Authorization Service

```php
<?php

namespace App\Audit;

use App\Services\AuthorizationService;
use DH\Auditor\Security\RoleCheckerInterface;
use Illuminate\Support\Facades\Auth;

class ExternalRoleChecker implements RoleCheckerInterface
{
    public function __construct(
        private readonly AuthorizationService $authService,
    ) {}

    public function __invoke(string $entity, string $scope): bool
    {
        $user = Auth::user();

        if (null === $user) {
            return false;
        }

        return $this->authService->isAllowed(
            (string) $user->getAuthIdentifier(),
            'audit',
            $entity,
            $scope
        );
    }
}
```

### ⏰ Time-Based Access

```php
<?php

namespace App\Audit;

use DH\Auditor\Security\RoleCheckerInterface;
use Illuminate\Support\Facades\Gate;

class TimeBasedRoleChecker implements RoleCheckerInterface
{
    public function __invoke(string $entity, string $scope): bool
    {
        // Admins always have access
        if (Gate::allows('admin')) {
            return true;
        }

        // Others only during business hours
        $hour      = (int) now()->format('H');
        $dayOfWeek = (int) now()->format('N');

        $isBusinessHours = $hour >= 9 && $hour < 18;
        $isWeekday       = $dayOfWeek <= 5;

        return $isBusinessHours && $isWeekday;
    }
}
```

---

## 🚀 Next Steps

- 👁️ [Audit Viewer](https://damienharper.github.io/auditor-docs/auditor-laravel/viewer.md) - Web interface for browsing audits
- 👤 [User Provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/user-provider.md) - Customize user identification
- 📦 [Extra Data](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/extra-data.md) - Attach additional context to audit entries
