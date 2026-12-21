// Builds the Starlight content collection from the docs of the packages.
//
// Sources (sources.json, sources.lock.json):
// - .sources/<package>/<N>.x/      docs/ folder of the highest tag of each major (scripts/fetch-sources.mjs)
// - archive/<package>/<N>.x/       archived majors, whose tags have no docs/ folder
// - overrides/<package>/<N>.x/     files that replace those of a tag (fixes of an older major that will get no tag)
// - docs/sidebar.json of a tag      navigation of that major, kept by the package next to its pages; else
//   sidebars/<package>.json        the navigation of the latest major, and sidebars/<package>/<N>.x.json for an older
//                                  major that needs its own (else the latest one, without the pages the major lacks)
// - docs/redirects.json of a tag    pages that the major moved: {"old/page": "new/page"}, or a site path
//                                  ("/auditor-doctrine-provider/commands") for a page that went to another package
// - pages/                         pages of the site itself (the comparisons, the sponsors), copied as they are
// The latest major of a package is served at /<package>/…, the others at /<package>/<N>.x/….
//
// Output (git-ignored, rebuilt by `npm run prepare-content`, which `npm run dev` and `npm run build` run first):
// - src/content/docs/<package>[/<N>.x]/…           the pages, normalised for Starlight
// - src/generated/packages.json                    packages, versions and sidebars, read by the site
//
// What the normalisation does:
// - the first `# Heading` becomes the `title` (Starlight renders the title as the h1), Docusaurus keys go away;
// - relative `.md` links become site URLs (a link that works on GitHub works on the site);
// - links to the published site are made relative to it, so that the site works on any domain;
// - `since` (the version that brought what the page describes) is kept for the page title;
// - pages of older majors get a banner, `noindex` and stay out of the search index.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { CACHE, localDocs, lock, packages, readJson, root } from './sources.mjs';

const out = path.join(root, 'src/content/docs');
const BASE = '/auditor-docs';
const SITE_URL = 'https://damienharper.github.io/auditor-docs';

export const PACKAGES = packages().map(({ since, archived, ...meta }) => meta);

const EXCLUDED = /(^|\/)changelogs\//;

// Emojis that src/remark/emoji-icons.mjs renders as line icons: another one at the start of a heading stays an emoji.
const ICONS = new Set(Object.keys(readJson(path.join(root, 'src/remark/emoji-icons.json'))).map((e) => e.replace(/\uFE0F/g, '')));
const unknownIcons = (source) =>
  [...outsideCode(source, (text) => text).matchAll(/^#{2,6}[ \t]+(\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*)/gmu)]
    .map((m) => m[1].replace(/\uFE0F/g, ''))
    .filter((e) => !ICONS.has(e));

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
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
  if (data.since !== undefined) {
    front.since = String(data.since);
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

// Moved pages of a major ({"old/page": "new/page" or "/package/page"}) → site paths under the base URL.
function movedPages(map, { pkg, prefix, pages }) {
  return Object.fromEntries(
    Object.entries(map).map(([from, to]) => {
      const old = docId(from.replace(/^\//, ''));
      if (pages.has(old)) throw new Error(`${pkg}${prefix}: redirects.json moves ${from}, which is still a page.`);
      if (to.startsWith('/')) return [`/${pkg}${prefix}/${old}`, to.replace(/\/$/, '')];
      const target = docId(to);
      if (!pages.has(target)) throw new Error(`${pkg}${prefix}: redirects.json sends ${from} to ${to}, which is not a page.`);
      return [`/${pkg}${prefix}/${old}`, `/${pkg}${prefix}${target ? `/${target}` : ''}`];
    }),
  );
}

function prepare() {
  fs.rmSync(out, { recursive: true, force: true });
  // Pages of the site itself, outside the packages.
  fs.cpSync(path.join(root, 'pages'), out, { recursive: true });
  const packages = [];

  const local = localDocs();
  const locked = lock();
  for (const meta of PACKAGES) {
    const majors = locked[meta.id];
    if (!majors?.length) throw new Error(`${meta.id} is not in sources.lock.json: run npm run sources:update.`);
    const latest = majors[0].version;
    const versions = [];

    for (const { version, archived } of majors) {
      const prefix = version === latest ? '' : `/${version}`;
      const dir = archived
        ? path.join(root, 'archive', meta.id, version)
        : local[meta.id] && version === majors.find((v) => !v.archived).version
          ? local[meta.id]
          : path.join(CACHE, meta.id, version);
      if (!fs.existsSync(dir)) throw new Error(`${dir} is missing: run npm run sources:fetch.`);
      const overrides = path.join(root, 'overrides', meta.id, version);
      const list = (base) => walk(base).map((full) => path.relative(base, full).split(path.sep).join('/'));
      const overridden = new Set(list(overrides));
      const files = [...new Set([...list(dir), ...overridden])]
        .filter((rel) => /\.mdx?$/.test(rel) && !EXCLUDED.test(rel))
        .sort();
      const pages = new Set(files.map(docId));

      for (const rel of files) {
        const target = path.join(out, meta.id, prefix, rel.replace(/\.mdx$/, '.md'));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        const relDir = path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel);
        fs.writeFileSync(
          target,
          convertPage(fs.readFileSync(path.join(overridden.has(rel) ? overrides : dir, rel), 'utf8'), { pkg: meta.id, version, latest, prefix, relDir, pages, rel }),
        );
      }

      // The first of: the sidebar of the tag (or its override), the sidebar kept here for the major, the latest one.
      const sidebarFile = [
        path.join(overrides, 'sidebar.json'),
        path.join(dir, 'sidebar.json'),
        path.join(root, 'sidebars', meta.id, `${version}.json`),
        path.join(root, 'sidebars', `${meta.id}.json`),
      ].find((file) => fs.existsSync(file));
      const docusaurusSidebar = readJson(sidebarFile);
      const redirectsFile = [path.join(overrides, 'redirects.json'), path.join(dir, 'redirects.json')].find((file) => fs.existsSync(file));
      const redirects = redirectsFile ? movedPages(readJson(redirectsFile), { pkg: meta.id, prefix, pages }) : {};
      const undescribed = files.filter((rel) => !splitFrontMatter(fs.readFileSync(path.join(overridden.has(rel) ? overrides : dir, rel), 'utf8'))[0].description);
      const iconless = files.flatMap((rel) => unknownIcons(fs.readFileSync(path.join(overridden.has(rel) ? overrides : dir, rel), 'utf8')).map((e) => `${rel} ${e}`));
      if (version === latest && iconless.length) {
        console.warn(`  ! ${meta.id} ${version}: heading emoji(s) without an icon in src/remark/emoji-icons.json: ${iconless.join(', ')}`);
      }
      if (version === latest && undescribed.length) {
        console.warn(`  ! ${meta.id} ${version}: ${undescribed.length} page(s) without a description: ${undescribed.join(', ')}`);
      }
      versions.push({
        version,
        latest: version === latest,
        prefix,
        pages: [...pages].sort(),
        sidebar: convertSidebar(docusaurusSidebar, { pkg: meta.id, prefix, pages }),
        redirects,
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
