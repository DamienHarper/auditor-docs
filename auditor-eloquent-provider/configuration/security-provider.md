---
title: "Security Provider Configuration"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/security-provider
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/configuration/security-provider.md
---
# Security Provider Configuration

> **Capture contextual security information for each audit event**

The security provider captures additional contextual information about each audit event, such as the client IP address and context name.

## 🔍 Overview

When an audit entry is created, the security provider can supply:

- **ip** - The client's IP address (`blame.ip`)
- **user_firewall** - A context/firewall name, e.g. `'main'`, `'api'`, `'cli'` (`blame.user_firewall`)

Both are written in the `blame` JSON column of the audit entry.

> [!IMPORTANT]
> For the EloquentProvider, the security provider must return a **positional array** with exactly two elements: `[ip, context]`. This differs from the DoctrineProvider which uses an associative array.

## 🚀 Setting Up a Security Provider

### Basic Example

```php
<?php

use DH\Auditor\Configuration;

$configuration = new Configuration(['enabled' => true]);

$configuration->setSecurityProvider(function (): array {
    return [
        $_SERVER['REMOTE_ADDR'] ?? null,  // [0] client IP
        null,                             // [1] context/firewall name
    ];
});
```

### Web Request Example

```php
$configuration->setSecurityProvider(function (): array {
    return [
        $_SERVER['REMOTE_ADDR'] ?? null,
        'main',
    ];
});
```

### Laravel Integration

```php
use Illuminate\Http\Request;

$configuration->setSecurityProvider(function () use ($request): array {
    return [
        $request->ip(),
        $request->is('api/*') ? 'api' : 'web',
    ];
});
```

### Behind a Reverse Proxy

> [!TIP]
> When behind a load balancer, read the client IP from the `X-Forwarded-For` header — but only if you trust the proxy.

```php
$configuration->setSecurityProvider(function (): array {
    // Trust the X-Forwarded-For header only from known proxy IPs
    $trustedProxies = ['10.0.0.1', '10.0.0.2'];
    $remoteAddr = $_SERVER['REMOTE_ADDR'] ?? null;

    if (\in_array($remoteAddr, $trustedProxies, true)) {
        $ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $remoteAddr;
    } else {
        $ip = $remoteAddr;
    }

    return [$ip, 'main'];
});
```

## 📋 Return Value Structure

The security provider must return a **positional array** with exactly two elements:

| Index | Type          | Description                                      |
|-------|---------------|--------------------------------------------------|
| `0`   | `string\|null`| The IP address of the client                     |
| `1`   | `string\|null`| A context name (firewall, channel, etc.)         |

## 🌐 Handling Different Contexts

### CLI Commands

```php
$configuration->setSecurityProvider(function (): array {
    if (PHP_SAPI === 'cli') {
        return [
            gethostbyname(gethostname()) ?: '127.0.0.1',
            'cli',
        ];
    }

    return [$_SERVER['REMOTE_ADDR'] ?? null, 'web'];
});
```

### Queue Workers

```php
$configuration->setSecurityProvider(function (): array {
    return [null, 'queue'];
});
```

## 🔍 Accessing Security Info from Audit Entries

When reading audit entries:

```php
<?php

$audits = $reader->createQuery(Post::class)->execute();

foreach ($audits as $entry) {
    echo 'IP Address: ' . $entry->ip;           // ?string, shortcut to $entry->blame['ip']
    echo 'Context:    ' . $entry->userFirewall; // ?string, shortcut to $entry->blame['user_firewall']
}
```

## 🌐 IP Address Format

The IP address is stored as `ip` in the `blame` JSON column, as returned by the security provider. Both IPv4 and IPv6 addresses are supported:

- IPv4: `192.168.1.1`
- IPv6: `2001:0db8:85a3:0000:0000:8a2e:0370:7334`

## ✅ Best Practices

1. **Handle the null request case** - The request may not be available in CLI/queue contexts
2. **Trust proxies carefully** - Only read `X-Forwarded-For` from known proxy IPs
3. **Return consistent structure** - Always return an array with exactly two elements
4. **Consider privacy regulations** - IP logging may be subject to GDPR or similar laws

> [!NOTE]
> Remember to comply with privacy regulations when storing IP addresses. Consider implementing data retention policies.

---

## Related

- 👤 [User Provider Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/user-provider.md)
- 🛡️ [Role Checker Configuration](https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/configuration/role-checker.md)
