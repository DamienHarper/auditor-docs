---
title: "Customization"
package: damienharper/auditor-laravel
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-laravel/customization
source: https://github.com/DamienHarper/auditor-laravel/blob/main/docs/customization/index.md
---
# Customization

> **Customize the package's providers for your specific needs**

This section covers how to customize the package's providers.

## 📋 Overview

The package uses three providers that can be customized, plus an extra data provider for attaching contextual data:

| Provider              | Purpose                                  | Default                                   |
|-----------------------|------------------------------------------|-------------------------------------------|
| User Provider         | Returns current user information         | `DH\AuditorLaravel\User\UserProvider`     |
| Security Provider     | Returns the client IP and the guard      | `DH\AuditorLaravel\Security\SecurityProvider` |
| Role Checker          | Checks if user can view entity audits    | `DH\AuditorLaravel\Security\RoleChecker`  |
| Extra Data Provider   | Injects contextual data into audit entries | `null` (disabled; route name built in)  |

```mermaid
flowchart LR
    subgraph PROVIDERS["Customizable Providers"]
        direction TB
        UP["👤 UserProvider<br>Who made the change?"]
        SP["🌐 SecurityProvider<br>From which IP and guard?"]
        RC["🛡️ RoleChecker<br>Who can view audits?"]
        ED["📦 ExtraDataProvider<br>Additional context"]
    end

    UP --> AUDIT["Audit Entry"]
    SP --> AUDIT
    RC --> VIEWER["Audit Viewer"]
    ED --> AUDIT
```

## 📦 Built-in Providers

### UserProvider

The default `UserProvider`:

- ✅ Gets the current user from `Auth::user()`
- ✅ Extracts user ID via `getAuthIdentifier()`
- ✅ Prefers `email` attribute for the username, falls back to identifier
- ✅ Records the class of the user, and the impersonator given by `impersonator_resolver`

### SecurityProvider

The default `SecurityProvider`:

- ✅ Records the client IP of the HTTP request (`Request::ip()`, trusted proxies applied)
- ✅ Records the guard of the authenticated user as the context (`user_firewall`)
- ✅ Records nothing outside an HTTP request (commands, queued jobs)

### RoleChecker

The default `RoleChecker`:

- ✅ Uses the Gate abilities of the authenticated user
- ✅ Checks Gate abilities configured per entity
- ✅ Grants access if no abilities configured
- ❌ Denies access to a model that sets abilities when no user is authenticated

## 🤔 When to Customize

### User Provider

- ❌ You don't use Laravel's built-in authentication
- 🔧 You need additional user information in audit entries
- 🔐 You have a custom authentication system (API tokens, OAuth, SSO)

### Role Checker

- 🔄 You need complex authorization logic beyond `Gate::allows()`
- 🔗 You integrate with an external authorization service
- 🎯 You need entity-specific or context-aware access control

### Extra Data Provider

- 📋 You want to attach request context to every audit entry (route, request ID, tenant)
- 🔍 You need to filter audit entries by custom context later

---

## 📚 Customization Guides

- 👤 [User Provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/user-provider.md) - Custom user identification
- 🌐 [Security Provider](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/security-provider.md) - Custom IP and context detection
- 🛡️ [Role Checker](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/role-checker.md) - Custom access control
- 📦 [Extra Data](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/extra-data.md) - Attach additional data to audit entries
- 🧭 [Blame Context](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/blame-context.md) - Record how a change was made: a command, a queued job, an import…
- 🏷️ [Diff Label Resolvers](https://damienharper.github.io/auditor-docs/auditor-laravel/customization/diff-label-resolvers.md) - Readable labels next to the values, and labels of the models
