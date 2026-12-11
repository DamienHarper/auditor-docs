---
title: "Configuration Reference"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/configuration/index.md
---
# Configuration Reference

> **All configuration options available in auditor**

This section covers all configuration options available in the auditor core.

## ⚙️ Auditor Configuration

The main `Configuration` class accepts the following options:

```php
<?php

use DH\Auditor\Configuration;

$configuration = new Configuration([
    'enabled'           => true,
    'timezone'          => 'UTC',
    'user_provider'     => null,
    'security_provider' => null,
    'role_checker'      => null,
]);
```

### Options Reference

| Option              | Type              | Default | Description                                         |
|---------------------|-------------------|---------|-----------------------------------------------------|
| `enabled`           | `bool`            | `true`  | Enable or disable auditing globally                 |
| `timezone`          | `string`          | `'UTC'` | Timezone used for audit timestamps                  |
| `user_provider`     | `callable\|null`  | `null`  | Callback that returns the current user              |
| `security_provider` | `callable\|null`  | `null`  | Callback that returns security context info         |
| `role_checker`      | `callable\|null`  | `null`  | Callback that checks if user can view entity audits |

## 🔧 Configuration Methods

### Enable/Disable Auditing

```php
// Disable auditing globally
$configuration->disable();

// Re-enable auditing
$configuration->enable();

// Check if auditing is enabled
if ($configuration->enabled) {
    // ...
}
```

### Get Timezone

```php
$timezone = $configuration->timezone;
```

## 👤 User Provider

The user provider is a callable that returns information about the current user. This is used to record who made each change.

```php
use DH\Auditor\User\User;

$configuration->setUserProvider(function (): ?User {
    // Return null if no user is authenticated
    $currentUser = $this->getAuthenticatedUser();

    if (null === $currentUser) {
        return null;
    }

    return new User(
        (string) $currentUser->getId(),  // User identifier
        $currentUser->getUsername()       // Username for display
    );
});
```

The `User` class implements `UserInterface`:

```php
namespace DH\Auditor\User;

interface UserInterface
{
    public ?string $identifier { get; }
    public ?string $username { get; }
    public ?string $fqdn { get; }                   // class of the user, written in blame.user_fqdn
    public ?UserInterface $impersonator { get; }    // written in blame.impersonator
}
```

See [User Provider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/user-provider.md) for more details.

## 🔐 Security Provider

The security provider returns contextual security information to be stored with audit entries.

> [!IMPORTANT]
> For the EloquentProvider, the security provider must return a **positional array** `[ip, firewall]`, not an associative array.

```php
$configuration->setSecurityProvider(function (): array {
    return [
        $_SERVER['REMOTE_ADDR'] ?? null,  // [0] client IP
        'main',                           // [1] firewall/context name
    ];
});
```

See [Security Provider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/security-provider.md) for more details.

## 🛡️ Role Checker

The role checker determines whether a user can view audits for a specific entity:

```php
$configuration->setRoleChecker(function (string $entity, string $scope): bool {
    // $entity is the FQCN of the audited entity
    // $scope is the action (e.g., 'view')
    return $this->isGranted('ROLE_ADMIN');
});
```

See [Role Checker Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/role-checker.md) for more details.

## 🗄️ EloquentProvider Configuration

The EloquentProvider has its own configuration. See [EloquentProvider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md) for details.

## 📝 Configuration Summary

```php
<?php

use DH\Auditor\Auditor;
use DH\Auditor\Configuration;
use DH\Auditor\User\User;
use Symfony\Component\EventDispatcher\EventDispatcher;

$configuration = new Configuration([
    'enabled'  => true,
    'timezone' => 'Europe/Paris',
]);

// Set user provider
$configuration->setUserProvider(function (): ?User {
    $user = $this->getAuthenticatedUser();
    if (null === $user) {
        return null;
    }
    return new User((string) $user->getId(), $user->getUsername());
});

// Set security provider (positional array for EloquentProvider)
$configuration->setSecurityProvider(function (): array {
    return [
        $_SERVER['REMOTE_ADDR'] ?? null,
        $this->getFirewallName(),
    ];
});

// Set role checker
$configuration->setRoleChecker(function (string $entity, string $scope): bool {
    return $this->isGranted('ROLE_AUDIT_VIEWER');
});

$auditor = new Auditor($configuration, new EventDispatcher());
```

---

## Next Steps

- 👤 [User Provider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/user-provider.md)
- 🔐 [Security Provider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/security-provider.md)
- 🛡️ [Role Checker Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/role-checker.md)
- 🗄️ [EloquentProvider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/providers/eloquent/configuration.md)
