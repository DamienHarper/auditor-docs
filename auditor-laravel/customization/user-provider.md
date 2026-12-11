---
title: "User Provider"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/customization/user-provider
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/customization/user-provider.md
---
# User Provider

> **Customize how the current user is identified in audit entries**

A user provider returns information about the current user for audit entries.

## 📝 Interface

```php
namespace DH\Auditor\User;

interface UserProviderInterface
{
    public function __invoke(): ?UserInterface;
}
```

The provider must return a `UserInterface` or `null`:

```php
namespace DH\Auditor\User;

interface UserInterface
{
    public ?string $identifier { get; }

    public ?string $username { get; }

    public ?string $fqdn { get; }

    public ?UserInterface $impersonator { get; }
}
```

`DH\Auditor\User\User` implements it: `new User($id, $username, $fqdn, $impersonator)`. `fqdn` is the class of the
user (stored as `user_fqdn` in the `blame` column), `impersonator` the user acting on their behalf, if any.

## 📦 Built-in Provider

The default `DH\AuditorLaravel\User\UserProvider`:

```php
public function __invoke(): ?UserInterface
{
    $user = Auth::user();

    if (null === $user) {
        return null;
    }

    $identifier = (string) $user->getAuthIdentifier();

    // Prefer email as display name, fall back to identifier
    $username = $user->email ?? $identifier;

    return new User($identifier, $username, $user::class);
}
```

(simplified: the actual provider also skips a user without identifier nor email, and adds the impersonator returned by
the [`impersonator_resolver`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#impersonator_resolver) option.)

### 🖥️ Console commands

While an Artisan command runs, the user provider (the default one or a custom one) is replaced by one that returns the
command name as identifier and username, as auditor-bundle does: the changes of `php artisan app:import-users` are
blamed on `app:import-users`, and the provider is restored when the command ends. A command run with `Artisan::call()`
from an HTTP request or a queued job keeps the user of its caller. A queued job processed by `queue:work` is blamed on
the user who dispatched it: the user provider returns that user while the job runs, see [Blame Context](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/blame-context.md).

## 🔧 Creating a Custom Provider

### Basic Example

```php
<?php

namespace App\Audit;

use DH\Auditor\User\User;
use DH\Auditor\User\UserInterface;
use DH\Auditor\User\UserProviderInterface;
use Illuminate\Support\Facades\Auth;

class CustomUserProvider implements UserProviderInterface
{
    public function __invoke(): ?UserInterface
    {
        $user = Auth::user();

        if (null === $user) {
            return null;
        }

        return new User(
            (string) $user->id,
            $user->email,
            $user::class,
        );
    }
}
```

### Registration

Set the callable in `config/auditor.php`:

```php
'user_provider' => App\Audit\CustomUserProvider::class,
```

The class is resolved from the service container, so constructor dependencies are auto-wired.

If you need explicit binding:

```php
// AppServiceProvider::register()
$this->app->bind(
    App\Audit\CustomUserProvider::class,
    fn ($app) => new App\Audit\CustomUserProvider(
        $app->make(App\Security\MyAuthService::class)
    )
);
```

## 📚 Examples

### 🔑 API Token Authentication

```php
<?php

namespace App\Audit;

use App\Services\ApiTokenManager;
use DH\Auditor\User\User;
use DH\Auditor\User\UserInterface;
use DH\Auditor\User\UserProviderInterface;

class ApiUserProvider implements UserProviderInterface
{
    public function __construct(
        private readonly ApiTokenManager $tokenManager,
    ) {}

    public function __invoke(): ?UserInterface
    {
        $token = $this->tokenManager->getCurrentToken();

        if (null === $token) {
            return null;
        }

        return new User(
            $token->getClientId(),
            sprintf('API: %s', $token->getClientName())
        );
    }
}
```

### 🌐 External OAuth / SSO

```php
<?php

namespace App\Audit;

use DH\Auditor\User\User;
use DH\Auditor\User\UserInterface;
use DH\Auditor\User\UserProviderInterface;

class OAuthUserProvider implements UserProviderInterface
{
    public function __invoke(): ?UserInterface
    {
        // User info from OAuth headers set by your gateway; read the request when the provider is called, as it is
        // built once, at boot
        $userId   = request()->header('X-User-Id');
        $userName = request()->header('X-User-Email');

        if (null === $userId) {
            return null;
        }

        return new User($userId, $userName ?? 'unknown');
    }
}
```

### 🔀 Combining Multiple Sources

```php
<?php

namespace App\Audit;

use App\Services\ApiTokenManager;
use DH\Auditor\User\User;
use DH\Auditor\User\UserInterface;
use DH\Auditor\User\UserProviderInterface;
use Illuminate\Support\Facades\Auth;

class CompositeUserProvider implements UserProviderInterface
{
    public function __construct(
        private readonly ApiTokenManager $apiTokenManager,
    ) {}

    public function __invoke(): ?UserInterface
    {
        // Try Laravel Auth first
        $authUser = Auth::user();
        if (null !== $authUser) {
            return new User(
                (string) $authUser->getAuthIdentifier(),
                $authUser->email ?? (string) $authUser->getAuthIdentifier(),
                $authUser::class,
            );
        }

        // Fall back to API token
        $apiToken = $this->apiTokenManager->getCurrentToken();
        if (null !== $apiToken) {
            return new User(
                $apiToken->getClientId(),
                'API: ' . $apiToken->getClientName()
            );
        }

        return null;
    }
}
```

---

## 🚀 Next Steps

- 🛡️ [Role Checker](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/role-checker.md) - Customize access control
- 📦 [Extra Data](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/extra-data.md) - Attach additional context to audit entries
