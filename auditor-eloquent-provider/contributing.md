---
title: "Contributing"
package: damienharper/auditor-eloquent-provider
version: 1.x
canonical: https://damienharper.github.io/auditor-docs/auditor-eloquent-provider/contributing
source: https://github.com/DamienHarper/auditor-eloquent-provider/blob/main/docs/contributing.md
---
# Contributing

> **How to contribute to auditor-eloquent-provider**

Thank you for your interest in contributing! This guide explains how to set up the development environment and submit contributions.

## 🛠️ Development Setup

### Prerequisites

- Docker and Docker Compose
- Make

### Clone and Install

```bash
git clone https://github.com/DamienHarper/auditor-eloquent-provider.git
cd auditor-eloquent-provider
```

### Run the Tests

```bash
# Run tests with SQLite (default, no external service needed)
make tests

# Run tests with MySQL
make tests db=mysql

# Run tests with PostgreSQL
make tests db=pgsql

# Run tests with MariaDB
make tests db=mariadb

# Run tests with a specific PHP version
make tests php=8.5
```

### Run QA Tools

```bash
# Run all QA tools (rector + cs-fix + phpstan)
make qa

# Run individually
make rector
make cs-fix
make phpstan

# Dry-run rector (preview changes without applying)
make rector-check
```

All commands run inside Docker — no local PHP installation is required.

## 📐 Coding Standards

This project follows [Symfony coding standards](https://symfony.com/doc/current/contributing/code/standards.html) and is enforced by PHP-CS-Fixer. Run `make cs-fix` before submitting a pull request.

## 🏷️ Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add support for SoftDelete detection in extra_data
fix: ensure pivot events are captured when using shared dispatcher
test: add MySQL integration tests for SchemaManager
docs: document multi-database setup
chore: bump phpunit to ^12.0
```

## 🔄 Pull Request Process

1. **Fork** the repository
2. **Create a branch** from `main`: `git checkout -b feat/my-feature`
3. **Write tests** for any new functionality
4. **Run QA** to ensure your changes pass all checks:
   ```bash
   make qa
   make tests
   ```
5. **Submit a pull request** against `main`

## 🧪 Writing Tests

Tests live in `tests/`. The test suite uses **PHPUnit** and relies on `SchemaSetupTrait` to bootstrap an Eloquent connection.

The database connection is driven by the `DATABASE_URL` environment variable (set automatically by Make targets). Tests fall back to SQLite `:memory:` when `DATABASE_URL` is not set.

```bash
# Run a specific test class
make tests args='--filter=SchemaManagerTest'

# Run with coverage
make tests-coverage
```

## 📋 Supported PHP Versions

| PHP Version | Status    |
|-------------|-----------|
| 8.4         | ✅ Tested |
| 8.5         | ✅ Tested |

## 📝 License

By contributing, you agree that your contributions will be licensed under the [MIT License](https://opensource.org/licenses/MIT).

---

## Related Projects

- **[auditor](https://github.com/DamienHarper/auditor)** — Core library
- **[auditor-bundle](https://github.com/DamienHarper/auditor-bundle)** — Symfony bundle
