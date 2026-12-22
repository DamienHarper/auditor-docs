import type { CollectionEntry } from 'astro:content';
import { BASE, locate, pageUrl, PACKAGES, type Package, type PackageVersion } from './packages';

export const SITE = 'https://damienharper.github.io';

/** Absolute URL of a page of the site. */
export const absolute = (path: string) => new URL(path, SITE).href;

/** Absolute links: an agent reading a Markdown file does not know where it came from. */
function absolutize(body: string): string {
  return body.replace(/\]\((\/auditor-docs\/[^)\s]*)\)/g, (_, path: string) => {
    const [url, anchor = ''] = path.split('#');
    return `](${absolute(url)}.md${anchor ? `#${anchor}` : ''})`;
  });
}

/** The Markdown twin of a page: front matter for agents, then the source of the page. */
export function markdownTwin(entry: CollectionEntry<'docs'>): string {
  const where = locate(entry.id);
  const url = where ? pageUrl(where.pkg, where.version, where.path) : `${BASE}/${entry.id}`;
  const front = [
    '---',
    `title: ${JSON.stringify(entry.data.title)}`,
    ...(entry.data.description ? [`description: ${JSON.stringify(entry.data.description)}`] : []),
    ...(where
      ? [`package: ${where.pkg.composer}`, `version: ${where.version.version}${where.version.latest ? '' : ' (older major)'}`]
      : []),
    `canonical: ${absolute(url)}`,
    ...(where && entry.data.source ? [`source: https://github.com/${where.pkg.repo}/blob/${where.pkg.branch}/${entry.data.source}`] : []),
    '---',
    '',
  ].join('\n');
  return `${front}# ${entry.data.title}\n\n${absolutize(entry.body ?? '').trim()}\n`;
}

export const isPackagePage = (entry: CollectionEntry<'docs'>) => locate(entry.id) !== null;

/** Pages of the site itself, copied from pages/ (the comparisons). */
export const isSitePage = (id: string) => id.startsWith('compare/');

/** Pages of a package version, in the order of its sidebar. */
export function orderedPages(entries: CollectionEntry<'docs'>[], pkg: Package, version: PackageVersion) {
  const inVersion = entries.filter((e) => {
    const where = locate(e.id);
    return where?.pkg.id === pkg.id && where.version.version === version.version;
  });
  const order: string[] = [];
  const walk = (items: PackageVersion['sidebar']) =>
    items.forEach((item) => (item.slug ? order.push(item.slug) : item.items && walk(item.items)));
  walk(version.sidebar);
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return inVersion.sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
}

export const llmsIntro = `auditor records the changes of Doctrine entities and Eloquent models (inserts, updates, removals, relations) in audit tables, in the same database transaction, with who made them and from where, and ships a viewer for Symfony and Laravel.`;

export const whichPackage = [
  '- Symfony application: damienharper/auditor-bundle',
  '- Laravel application: damienharper/auditor-laravel',
  '- Filament panel of a Laravel application (viewer in the panel, history of a record; installed with auditor-laravel): damienharper/auditor-filament',
  '- Doctrine ORM without Symfony: damienharper/auditor-doctrine-provider',
  '- Eloquent ORM without Laravel (standalone Illuminate Database): damienharper/auditor-eloquent-provider',
  '- AI assistants reading the audit log (read-only MCP server, run by auditor-bundle or auditor-laravel): damienharper/auditor-mcp',
  '- Custom provider, or the core concepts only: damienharper/auditor',
].join('\n');

export { PACKAGES };
