# Writing the documentation of an auditor package

The documentation site reads the `docs/` folder of the highest tag of each major of each package. These rules are
shared by all the packages, so that the site reads as one documentation.

## Plan of a package

Every package uses the same sections, in this order, and leaves out those it has nothing for:

| Section | Purpose | Pages |
|---|---|---|
| Introduction | What the package does, where it fits | `index.md` |
| Getting started | Install, first audit in five minutes, coming from another tool | `getting-started/…` |
| Guides | One task per page, titled with a verb or the feature name | `guides/…` (or the folders the package already has) |
| Viewer | The viewer and the history component (integrations only) | `viewer/…` |
| Reference | Exhaustive: configuration, attributes, commands, classes, events | `reference/…` |
| Upgrade | One guide per major | `upgrade/…` |
| Contributing | Development setup, tests, code quality | `contributing.md` |

The core (`auditor`) holds the **concepts** that every provider and integration shares: audit entries and the schema
v2, transactions, blame and origin, diffs, masking, roots and histories, the reader contract. The other packages link
to them and only document what is their own (configuration keys, services, commands, framework glue).

## Page rules

- The first `# Heading` is the title of the page: no emoji in it, unique within the package.
- Front matter, at the top of the file:

  ```yaml
  ---
  description: "One sentence, 160 characters at most, that says what the page lets the reader do."
  since: "8.1"   # optional: the version that brought what the page describes
  ---
  ```

  The description is shown under the title, in search engines and in the `llms.txt` files: every page has one
  (the build lists the pages without).
- A section heading (`##`) may start with one emoji of `src/remark/emoji-icons.json` of auditor-docs: the site
  renders it as a line icon.
- One complete, copyable code example per task, with its `use` statements.
- Warnings and tips as GitHub alerts (`> [!WARNING]`, `> [!TIP]`, `> [!NOTE]`).
- No information only in an image or a diagram: agents read the Markdown.

## Links

- To a page of the same package: a relative link to the `.md` file (`[Retention](../guides/retention.md)`). It works
  on GitHub and on the site, and the build fails on a link to a missing page or anchor.
- To another package: its URL on the site (`https://damienharper.github.io/auditor-docs/auditor/concepts/entries`).
  The build makes it relative and checks it.

## Navigation and moved pages

- `docs/sidebar.json` lists the pages of the sidebar, ships with the pages and wins over the sidebar kept in
  auditor-docs:

  ```json
  [
    { "type": "doc", "id": "index", "label": "Introduction" },
    { "type": "category", "label": "Getting started", "items": ["getting-started/installation", "getting-started/quick-start"] }
  ]
  ```

  An item is a page id (its path without `.md`, `index` for a folder page), a `doc` with a `label`, or a `category`.
- `docs/redirects.json` keeps the URL of a page that moved or went away, so that links and search engines follow:

  ```json
  { "commands": "/auditor-doctrine-provider/reference/commands", "configuration/storage": "guides/storage" }
  ```

  A target without a leading slash is a page of the same package; with one, it is a path of the site.

## Previewing

From a clone of auditor-docs, next to the package:

```bash
DOCS_LOCAL=auditor-bundle=../auditor-bundle/docs npm run dev
```

A pull request that changes `docs/` runs `docs-check.yml`, which builds the site with its `docs/` and the other
packages read from their default branch (`DOCS_NEXT=1`), checks the links and attaches the built site to the run.

The site itself is built from the tags: a link to a page of another package only works once that package is tagged
with it. Link to the packages a package depends on (an integration to the core and its provider), whose tags come
first, not the other way around.
