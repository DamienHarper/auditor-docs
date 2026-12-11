---
title: "Role Checker Configuration"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/role-checker
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/configuration/role-checker.md
---
# Role Checker Configuration

> **Control access to audit logs with fine-grained permissions**

The role checker controls access to audit logs, allowing you to restrict who can view audits for specific models.

## 🔍 Overview

The role checker is a callback invoked when someone attempts to read audit entries. It determines whether the current user has permission to view the requested audits.

> [!WARNING]
> If access is denied, an `AccessDeniedException` is thrown.

## 🚀 Setting Up a Role Checker

### Basic Example

```php
<?php

use DH\Auditor\Configuration;

$configuration = new Configuration(['enabled' => true]);

$configuration->setRoleChecker(function (string $entity, string $scope): bool {
    // $entity - The fully qualified class name of the audited model
    // $scope  - The action being performed (e.g., 'view')

    // Return true to allow access, false to deny
    return true;
});
```

### Laravel Gate Integration

```php
<?php

use Illuminate\Support\Facades\Gate;

$configuration->setRoleChecker(function (string $entity, string $scope): bool {
    return Gate::allows('view-audits', $entity);
});
```

## 📋 Parameters

| Parameter | Type     | Description                                      |
|-----------|----------|--------------------------------------------------|
| `$entity` | `string` | The FQCN of the model being queried              |
| `$scope`  | `string` | The action scope (currently only `'view'`)       |

## 🏷️ Using Entity-Level Security Attributes

Define view permissions directly on models using the `#[Security]` attribute:

```php
<?php

use DH\Auditor\Attribute\Auditable;
use DH\Auditor\Attribute\Security;
use Illuminate\Database\Eloquent\Model;

#[Auditable]
#[Security(view: ['ROLE_ADMIN', 'ROLE_AUDIT_VIEWER'])]
class Payment extends Model {}
```

Then check those roles in your role checker:

```php
<?php

$configuration->setRoleChecker(function (string $entity, string $scope) use ($provider): bool {
    $entities = $provider->getConfiguration()->getEntities();

    if (!isset($entities[$entity]['roles'][$scope])) {
        return true;  // No restriction defined → allow
    }

    $requiredRoles = $entities[$entity]['roles'][$scope];

    foreach ($requiredRoles as $role) {
        if ($this->currentUserHasRole($role)) {
            return true;
        }
    }

    return false;
});
```

## 🧩 Per-Entity Custom Rules

```php
<?php

$configuration->setRoleChecker(function (string $entity, string $scope): bool {
    return match ($entity) {
        App\Model\Payment::class => $this->currentUserHasRole('ROLE_ACCOUNTANT'),
        App\Model\User::class    => $this->currentUserHasRole('ROLE_SUPER_ADMIN'),
        default                  => $this->currentUserHasRole('ROLE_MANAGER'),
    };
});
```

## ⚠️ Error Handling

When the role checker returns `false`, an `AccessDeniedException` is thrown:

```php
<?php

use DH\Auditor\Exception\AccessDeniedException;
use DH\Auditor\Provider\Eloquent\Persistence\Reader\Reader;

$reader = new Reader($provider);

try {
    $audits = $reader->createQuery(App\Model\Payment::class)->execute();
} catch (AccessDeniedException $e) {
    // Handle access denied
}
```

## 🚫 No Role Checker

> [!CAUTION]
> If no role checker is configured (`null`), all users have access to all audit logs. This is not recommended for production environments.

```php
$configuration = new Configuration([
    'role_checker' => null,  // No access control — everyone can read all audits
]);
```

## ✅ Best Practices

1. **Always implement a role checker in production** - Don't leave audits open to everyone
2. **Use the principle of least privilege** - Only grant access where necessary
3. **Combine with `#[Security]` attributes** - Declare restrictions close to the model

---

## Related

- 🏷️ [Security Attribute](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/attributes.md)
- 👤 [User Provider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/user-provider.md)
- 🔐 [Security Provider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/security-provider.md)
