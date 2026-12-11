---
title: "Security Provider"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/customization/security-provider
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/customization/security-provider.md
---
# Security Provider

> **Customize how the client IP and the guard are recorded in audit entries**

A security provider returns the client IP and the context name of the change, stored as `ip` and `user_firewall` in
the `blame` column.

## 📝 Interface

```php
namespace DH\Auditor\Security;

interface SecurityProviderInterface
{
    public function __invoke(): array;
}
```

It returns an array with two elements:

```php
return [
    $clientIp,   // string|null - client IP address
    $guardName,  // string|null - guard, or any context name
];
```

## 📦 Built-in Provider

The default `DH\AuditorLaravel\Security\SecurityProvider` reads the current HTTP request:

- the IP comes from `Request::ip()`, so the [trusted proxies](https://laravel.com/docs/requests#configuring-trusted-proxies)
  of the application apply: behind a load balancer, configure them, or every entry gets the IP of the proxy;
- the guard is the default guard at the time of the change, recorded only when it authenticated a user: the `auth`
  middleware makes the guard it authenticated with the default one (`auth:sanctum` → `sanctum`), otherwise it is the
  `defaults.guard` of `config/auth.php`; a change made by a guest records no guard;
- outside an HTTP request (an Artisan command, a queued job, the scheduler), both are `null`. A job that runs inside
  the HTTP request (the `sync` queue connection, `dispatchAfterResponse()`) records the IP and the guard of that
  request.

An application that runs in the console serves no HTTP request. In tests, where it always runs in the console, the
requests made by the HTTP test helpers have a route, and the request that Laravel builds for the console has none:
that is how the provider tells them apart.

## 🙈 Anonymizing the IP

With [`anonymize_ip`](https://damienharper.github.io/auditor-docs/auditor-laravel/configuration.md#anonymize_ip) (`AUDITOR_ANONYMIZE_IP=true`), the IP returned by the
security provider, the built-in one or a custom one, is stored through Symfony's `IpUtils::anonymize()`:
`192.168.1.42` is stored as `192.168.1.0`, and the last 8 bytes of an IPv6 are zeroed. A custom provider has nothing
to do for it.

## 🔧 Creating a Custom Provider

```php
<?php

namespace App\Audit;

use DH\Auditor\Security\SecurityProviderInterface;

final readonly class CloudflareSecurityProvider implements SecurityProviderInterface
{
    public function __invoke(): array
    {
        $request = request();

        if (null === $request->route()) {
            return [null, null];
        }

        return [
            $request->header('CF-Connecting-IP') ?? $request->ip(),
            'web',
        ];
    }
}
```

> [!IMPORTANT]
> The provider is built once, when the application boots: read the request when it is called (`request()`), never
> inject `Request` in its constructor. A request injected at boot is the one of the console, and under Octane the one of
> the first request of the worker.

Register it in `config/auditor.php`, as a callable or the name of an invokable class resolved from the container:

```php
'security_provider' => App\Audit\CloudflareSecurityProvider::class,
```

---

## 🚀 Next Steps

- 👤 [User Provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/user-provider.md) - Custom user identification
- 🛡️ [Role Checker](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/role-checker.md) - Custom access control
