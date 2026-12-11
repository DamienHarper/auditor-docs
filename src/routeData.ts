import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { BASE, locate } from './lib/packages';

/**
 * Per-page route data of the docs:
 * - the sidebar keeps only the group of the package and version being read (astro.config.mjs declares one group
 *   per package and version);
 * - the title names the package and its version, so that it is unique across packages ("Installation" exists in
 *   all of them);
 * - the Markdown twin of the page is announced to agents (<link rel="alternate" type="text/markdown">);
 * - "Edit this page" points to the page in its package repository (latest version only).
 */
export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const where = locate(route.id);

  if (!where) {
    // Pages outside the packages (home): no sidebar, and a title that already names the site.
    route.sidebar = [];
    for (const tag of route.head) {
      if (tag.tag === 'title') tag.content = route.entry.data.title;
    }
    return;
  }

  const { pkg, version } = where;
  const group = route.sidebar.find((entry) => entry.type === 'group' && entry.label === `${pkg.id}@${version.version}`);
  route.sidebar = group && group.type === 'group' ? group.entries : [];

  const title = `${route.entry.data.title} · ${pkg.label} ${version.version} | auditor`;
  for (const tag of route.head) {
    if (tag.tag === 'title') tag.content = title;
    if (tag.tag === 'meta' && tag.attrs?.property === 'og:title') tag.attrs.content = title;
  }

  const path = context.url.pathname.replace(/\/$/, '').replace(/\.html$/, '');
  route.head.push({ tag: 'link', attrs: { rel: 'alternate', type: 'text/markdown', href: `${path}.md` } });
  route.head.push({ tag: 'link', attrs: { rel: 'describedby', type: 'text/plain', href: `${BASE}/${pkg.id}${version.prefix}/llms.txt` } });

  const source = route.entry.data.source;
  route.editUrl = version.latest && source ? new URL(`https://github.com/${pkg.repo}/edit/${pkg.branch}/${source}`) : undefined;

});
