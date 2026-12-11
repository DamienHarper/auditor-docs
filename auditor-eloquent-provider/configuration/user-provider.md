---
title: "User Provider Configuration"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/user-provider
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/configuration/user-provider.md
---
# User Provider Configuration

> **Identify who made changes to audited models**

The user provider is responsible for identifying who made changes to audited Eloquent models.

## 🔍 Overview

When an audit entry is created, auditor can record:

- **blame_id** - The unique identifier of the user (its own column)
- **username** - The username or display name (in the `blame` JSON column)
- **user_fqdn** - The class of the user in the application (in the `blame` JSON column)
- **impersonator** - The user who impersonates this one, if any (in the `blame` JSON column)

This information comes from the user provider callback, which returns a `DH\Auditor\User\UserInterface`.

## 🚀 Setting Up a User Provider

### Basic Example

```php
<?php

use DH\Auditor\Configuration;
use DH\Auditor\User\User;

$configuration = new Configuration(['enabled' => true]);

$configuration->setUserProvider(function (): ?User {
    $currentUser = $this->getAuthenticatedUser();

    if (null === $currentUser) {
        return null;  // No user authenticated
    }

    return new User(
        (string) $currentUser->getId(),    // User ID (stored as blame_id)
        $currentUser->getUsername(),       // Username (blame.username)
        $currentUser::class,               // Class of the user (blame.user_fqdn)
    );
});
```

### Laravel Integration

```php
<?php

use DH\Auditor\User\User;
use Illuminate\Support\Facades\Auth;

$configuration->setUserProvider(function (): ?User {
    $user = Auth::user();

    if (null === $user) {
        return null;
    }

    return new User(
        (string) $user->getAuthIdentifier(),
        $user->name ?? $user->email,
        $user::class,
    );
});
```

## 📦 The User Class

The built-in `User` class is a simple value object:

```php
use DH\Auditor\User\User;

new User(
    id: '42',                          // blame_id
    username: 'jane',                  // blame.username
    fqdn: App\Models\User::class,      // blame.user_fqdn
    impersonator: new User('1', 'admin', App\Models\Admin::class), // blame.impersonator
);
```

## 🧩 Custom User Implementation

You can create your own user class by implementing `UserInterface`, whose members are properties:

```php
<?php

namespace App\Audit;

use DH\Auditor\User\UserInterface;

final class AppUser implements UserInterface
{
    public ?string $identifier {
        get => $this->id;
    }

    public ?string $username {
        get => sprintf('%s <%s>', $this->name, $this->email);
    }

    public ?string $fqdn {
        get => \App\Models\User::class;
    }

    public ?UserInterface $impersonator {
        get => null;
    }

    public function __construct(
        private readonly string $id,
        private readonly string $name,
        private readonly string $email,
    ) {}
}
```

## 🌐 CLI / Queue Context

> [!TIP]
> For CLI commands or queued jobs, consider providing meaningful context so audit entries remain useful.

```php
<?php

$configuration->setUserProvider(function (): ?User {
    if (PHP_SAPI === 'cli') {
        return new User('CLI', 'System (CLI)');
    }

    // Check for API token header
    $token = $_SERVER['HTTP_X_API_TOKEN'] ?? null;
    if ($token) {
        $apiUser = $this->apiUserRepository->findByToken($token);
        if ($apiUser) {
            return new User((string) $apiUser->getId(), 'API: '.$apiUser->getName());
        }
    }

    // Regular authenticated user
    $user = $this->getAuthenticatedUser();
    if ($user) {
        return new User((string) $user->getId(), $user->getUsername());
    }

    return null;
});
```

## 🔍 Accessing User Info from Audit Entries

When reading audit entries, you can access the recorded user information:

```php
<?php

$reader = new Reader($provider);
$audits = $reader->createQuery(Post::class, ['object_id' => 42])->execute();

foreach ($audits as $entry) {
    echo 'User ID:   ' . $entry->userId;      // blame_id
    echo 'Username:  ' . $entry->username;    // blame.username
    echo 'User FQDN: ' . $entry->userFqdn;    // blame.user_fqdn
    $entry->impersonator;                     // blame.impersonator: id, username, fqdn
}
```

## 🧭 Blame Context

A blame context tells how a change was made (an import, a console command, a queued job…). Push it on the stack
of the auditor configuration: it is written in the `via` key of the `blame` JSON of every entry, and its user, when
set, is blamed instead of the one returned by the user provider:

```php
use DH\Auditor\Blame\BlameContext;
use DH\Auditor\User\User;

$auditor->getConfiguration()->getBlameContextStack()->run(
    new BlameContext('import', 'Batch #42', ['file' => 'posts.csv'], new User('42', 'importer')),
    fn () => $importer->import(),
);

$entry->via; // ['type' => 'import', 'label' => 'Batch #42', 'data' => ['file' => 'posts.csv']]
```

The context in force when the first change of a database transaction is recorded applies to every entry of that
transaction. Long-running processes (queue workers) must call `reset()` on the stack between two jobs.

## ✅ Best Practices

1. **Always return `null` when no user is available** - Don't create fake users
2. **Use meaningful identifiers** - Use the actual user ID, not just the username
3. **Handle all contexts** - Web, CLI, queued jobs, API tokens
4. **Include useful context in the username** - Consider including the user's email or role

> [!IMPORTANT]
> Always return `null` when there's no authenticated user. Don't create placeholder users as this leads to confusing audit trails.

---

## Related

- 🔐 [Security Provider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/security-provider.md)
- 🛡️ [Role Checker Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/role-checker.md)
