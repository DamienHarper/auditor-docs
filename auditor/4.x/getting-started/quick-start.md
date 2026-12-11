---
title: "Quick Start Guide"
package: damienharper/auditor
version: 4.x (older major)
canonical: https://damienharper.github.io/auditor-docs/auditor/4.x/getting-started/quick-start
source: https://github.com/DamienHarper/auditor/blob/master/docs/getting-started/quick-start.md
---
# Quick Start Guide

> **Set up the auditor core and connect a provider**

`auditor` is a framework-agnostic audit library. It handles orchestration — event
dispatching, user attribution, security — while **providers** handle storage and querying.

```mermaid
flowchart LR
    A["1️⃣ Configure<br/>Auditor"] --> B["2️⃣ Register<br/>a Provider"]
    B --> C["3️⃣ Mark entities<br/>as Auditable"]
    C --> D["🎉 Done!"]
```

## 1️⃣ Configure the Auditor

The `Auditor` class is the central registry. Configure it once at bootstrap time.

```php
<?php

use DH\Auditor\Auditor;
use DH\Auditor\Configuration;
use DH\Auditor\User\User;
use Symfony\Component\EventDispatcher\EventDispatcher;

$configuration = new Configuration([
    'enabled'  => true,
    'timezone' => 'UTC',
]);

// Optional: tell auditor who is making changes
$configuration->setUserProvider(function (): ?User {
    return new User((string) $currentUser->getId(), $currentUser->getUsername());
});

// Optional: provide IP + firewall context
$configuration->setSecurityProvider(function (): array {
    return [$request->getClientIp(), 'main'];
});

$auditor = new Auditor($configuration, new EventDispatcher());
```

## 2️⃣ Register a Provider

A provider connects auditor to a specific storage technology. Each provider has its own
setup (services, schema, etc.) — refer to your provider's documentation.

```php
$auditor->registerProvider($provider);
```

| Provider | Package | Storage |
|----------|---------|---------|
| DoctrineProvider | [auditor-doctrine-provider](https://damienharper.github.io/auditor-docs/auditor-doctrine-provider/.md) | Doctrine ORM / DBAL |

## 3️⃣ Mark Entities as Auditable

Use the `#[Auditable]` attribute on any class you want tracked. `#[Ignore]` excludes
individual fields; `#[Security]` restricts who can view the audit entries.

```php
<?php

namespace App\Entity;

use DH\Auditor\Attribute\Auditable;
use DH\Auditor\Attribute\Ignore;
use DH\Auditor\Attribute\Security;

#[Auditable]
#[Security(view: ['ROLE_ADMIN'])]
class User
{
    private string $email;

    #[Ignore]
    private string $password;  // this field will never appear in audit diffs
}
```

The attributes are part of `auditor` core (`DH\Auditor\Attribute\`) and work with any
provider. How a provider discovers and registers auditable entities is provider-specific —
see your provider's documentation for details.

## 🎉 Done!

From this point, every flush that touches an auditable entity will produce an audit entry.
Refer to your provider's quick start for schema setup and reading audit entries back:

→ **[DoctrineProvider Quick Start](https://damienharper.github.io/auditor-docs/auditor-doctrine-provider/getting-started/quick-start.md)**

---

## What's Next?

- ⚙️ [Configuration Reference](https://damienharper.github.io/auditor-docs/auditor/4.x/configuration.md) — Global options (user provider, security, role checker)
- 🏷️ [Attributes Reference](https://damienharper.github.io/auditor-docs/auditor-doctrine-provider/providers/doctrine/attributes.md) — `#[Auditable]`, `#[Ignore]`, `#[Security]`
- 🔌 [Providers](https://damienharper.github.io/auditor-docs/auditor/4.x/providers/doctrine.md) — Available providers
- 🔍 [Querying Audits](https://damienharper.github.io/auditor-docs/auditor/4.x/querying.md) — Reading audit entries
