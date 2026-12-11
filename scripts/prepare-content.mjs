// Builds the Starlight content collection from the docs of the packages.
//
// Sources (written by the sync-docs.yml workflow of each package):
// - docs/<package>/                                current major, served at /<package>/…
// - <package>_versioned_docs/version-<N>.x/        older majors, served at /<package>/<N>.x/…
// - sidebars-<package>.js, <package>_versioned_sidebars/version-<N>.x-sidebars.json: the navigation
//
// Output (git-ignored, rebuilt by `npm run prepare-content`, which `npm run dev` and `npm run build` run first):
// - src/content/docs/<package>[/<N>.x]/…           the pages, normalised for Starlight
// - src/generated/packages.json                    packages, versions and sidebars, read by the site
//
// What the normalisation does:
// - the first `# Heading` becomes the `title` (Starlight renders the title as the h1), Docusaurus keys go away;
// - relative `.md` links become site URLs (a link that works on GitHub works on the site);
// - links to the published site are made relative to it, so that the site works on any domain;
// - pages of older majors get a banner, `noindex` and stay out of the search index.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'src/content/docs');
const BASE = '/auditor-docs';
const SITE_URL = 'https://damienharper.github.io/auditor-docs';

// Order of the packages on the site (home, navbar, llms.txt) and what they are.
export const PACKAGES = [
  { id: 'auditor', label: 'auditor', group: 'Core', short: 'Core library', composer: 'damienharper/auditor', repo: 'DamienHarper/auditor', branch: 'master' },
  { id: 'auditor-bundle', label: 'auditor-bundle', group: 'Integrations', short: 'Symfony integration', composer: 'damienharper/auditor-bundle', repo: 'DamienHarper/auditor-bundle', branch: 'master' },
  { id: 'auditor-laravel', label: 'auditor-laravel', group: 'Integrations', short: 'Laravel integration', composer: 'damienharper/auditor-laravel', repo: 'DamienHarper/auditor-laravel', branch: 'main' },
  { id: 'auditor-doctrine-provider', label: 'auditor-doctrine-provider', group: 'Providers', short: 'Doctrine ORM provider', composer: 'damienharper/auditor-doctrine-provider', repo: 'DamienHarper/auditor-doctrine-provider', branch: 'main' },
  { id: 'auditor-eloquent-provider', label: 'auditor-eloquent-provider', group: 'Providers', short: 'Eloquent ORM provider', composer: 'damienharper/auditor-eloquent-provider', repo: 'DamienHarper/auditor-eloquent-provider', branch: 'main' },
];

const EXCLUDED = /(^|\/)changelogs\//;

const frozenVersions = (id) => JSON.parse(fs.readFileSync(path.join(root, `${id}_versions.json`), 'utf8'));
// The published major is the one after the latest frozen version (the sync-docs.yml workflows rely on it).
const currentVersion = (id) => {
  const [latest] = frozenVersions(id);
  return latest ? `${parseInt(latest, 10) + 1}.x` : '1.x';
};

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

// "configuration/index.md" → "configuration", "index.md" → "", "a/b.md" → "a/b"
const docId = (rel) => rel.replace(/\.mdx?$/, '').replace(/(^|\/)index$/, '');

function splitFrontMatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) {
    return [{}, source];
  }
  return [YAML.parse(match[1]) ?? {}, source.slice(match[0].length)];
}

// Applies fn to the Markdown outside fenced code blocks and inline code.
function outsideCode(body, fn) {
  return body
    .split(/(^```[\s\S]*?^```[^\n]*$|^~~~[\s\S]*?^~~~[^\n]*$)/m)
    .map((part, i) => (i % 2 ? part : part.split(/(`[^`\n]*`)/).map((p, j) => (j % 2 ? p : fn(p))).join('')))
    .join('');
}

function rewriteLinks(body, { pkg, prefix, relDir, pages }) {
  return outsideCode(body, (text) =>
    text
      // Links to the published site: relative to the site, so that it works on any domain and in previews.
      .replaceAll(`${SITE_URL}/`, `${BASE}/`)
      .replace(new RegExp(`${SITE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[)\\s"'])`, 'g'), `${BASE}/`)
      // Relative links to Markdown files of the same package.
      .replace(/\]\((?!https?:|mailto:|#|\/)([^)\s]+?\.mdx?)(#[^)\s]*)?\)/g, (all, target, anchor = '') => {
        const resolved = path.posix.normalize(path.posix.join(relDir, target));
        if (resolved.startsWith('..')) {
          return all;
        }
        const id = docId(resolved);
        if (!pages.has(id)) {
          console.warn(`  ! ${pkg}${prefix}: link to a missing page ${target}`);
        }
        return `](${BASE}/${pkg}${prefix}${id ? `/${id}` : ''}${anchor})`;
      }),
  );
}

function convertPage(source, { pkg, version, latest, prefix, relDir, pages, rel }) {
  let [data, body] = splitFrontMatter(source);
  // Only before the first code block: a `# comment` in a shell block is not a heading.
  const heading = /^[ \t]*#[ \t]+(.+?)[ \t]*#*[ \t]*$/m.exec(body.split(/^(?:```|~~~)/m)[0]);
  const front = {};
  // The h1 of the page is its title; the Docusaurus title (often "Introduction") is a sidebar label.
  front.title = heading ? heading[1].replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1') : (data.title ?? path.basename(rel, '.md'));
  if (heading) {
    body = body.slice(0, heading.index) + body.slice(heading.index + heading[0].length);
  }
  if (data.description) {
    front.description = String(data.description);
  }
  if (data.title && data.title !== front.title) {
    front.sidebar = { label: String(data.title) };
  }
  if (data.sidebar_position !== undefined) {
    front.sidebar = { ...(front.sidebar ?? {}), order: data.sidebar_position };
  }
  // Explicit slug: the default one would drop the dot of the version folders ("7.x" → "7x").
  front.slug = `${pkg}${prefix}${docId(rel) ? `/${docId(rel)}` : ''}`;
  front.package = pkg;
  front.version = version;
  front.latest = version === latest;
  front.source = `docs/${rel}`;
  if (version !== latest) {
    front.pagefind = false;
    front.head = [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, follow' } }];
  }
  body = rewriteLinks(body, { pkg, prefix, relDir, pages });

  return `---\n${YAML.stringify(front, { lineWidth: 0 })}---\n${body.replace(/^\s*\n/, '')}`;
}

// Docusaurus sidebar items → Starlight sidebar items.
function convertSidebar(items, { pkg, prefix, pages }) {
  return items.flatMap((item) => {
    if (typeof item === 'string') {
      item = { type: 'doc', id: item };
    }
    if (item.type === 'doc') {
      const id = docId(item.id);
      if (!pages.has(id)) {
        return [];
      }
      return [{ slug: `${pkg}${prefix}${id ? `/${id}` : ''}`, ...(item.label ? { label: item.label } : {}) }];
    }
    if (item.type === 'category') {
      const sub = convertSidebar(item.items, { pkg, prefix, pages });
      return sub.length ? [{ label: item.label, items: sub }] : [];
    }
    if (item.type === 'autogenerated') {
      return [{ autogenerate: { directory: `${pkg}${prefix}`.replace(/^\//, '') } }];
    }
    throw new Error(`Unsupported sidebar item in ${pkg}${prefix}: ${JSON.stringify(item)}`);
  });
}

function prepare() {
  fs.rmSync(out, { recursive: true, force: true });
  const packages = [];

  for (const meta of PACKAGES) {
    const latest = currentVersion(meta.id);
    const sources = [
      { version: latest, dir: path.join(root, 'docs', meta.id), prefix: '' },
      ...frozenVersions(meta.id).map((v) => ({
        version: v,
        dir: path.join(root, `${meta.id}_versioned_docs`, `version-${v}`),
        prefix: `/${v}`,
        sidebar: path.join(root, `${meta.id}_versioned_sidebars`, `version-${v}-sidebars.json`),
      })),
    ];
    const versions = [];

    for (const { version, dir, prefix, sidebar } of sources) {
      const files = walk(dir)
        .map((full) => path.relative(dir, full).split(path.sep).join('/'))
        .filter((rel) => /\.mdx?$/.test(rel) && !EXCLUDED.test(rel));
      const pages = new Set(files.map(docId));

      for (const rel of files) {
        const target = path.join(out, meta.id, prefix, rel.replace(/\.mdx$/, '.md'));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        const relDir = path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel);
        fs.writeFileSync(
          target,
          convertPage(fs.readFileSync(path.join(dir, rel), 'utf8'), { pkg: meta.id, version, latest, prefix, relDir, pages, rel }),
        );
      }

      const docusaurusSidebar = sidebar
        ? Object.values(JSON.parse(fs.readFileSync(sidebar, 'utf8')))[0]
        : Object.values(require(path.join(root, `sidebars-${meta.id}.cjs`)))[0];
      versions.push({
        version,
        latest: version === latest,
        prefix,
        pages: [...pages].sort(),
        sidebar: convertSidebar(docusaurusSidebar, { pkg: meta.id, prefix, pages }),
      });
      console.log(`${meta.id} ${version}: ${files.length} pages`);
    }
    packages.push({ ...meta, latest, versions });
  }

  fs.mkdirSync(path.join(root, 'src/generated'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src/generated/packages.json'), `${JSON.stringify(packages, null, 2)}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  prepare();
}
