import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';
import { BASE, locate, pageUrl } from './lib/packages';

/**
 * Per-page route data of the docs:
 * - the sidebar keeps only the group of the package and version being read (astro.config.mjs declares one group
 *   per package and version);
 * - the title names the package and its version, so that it is unique across packages ("Installation" exists in
 *   all of them);
 * - the Markdown twin of the page is announced to agents (<link rel="alternate" type="text/markdown">);
 * - "Edit this page" points to the page in its package repository (latest version only);
 * - a social card (public/og/<package>.png, made by scripts/og-images.mjs) and structured data for search engines:
 *   a breadcrumb, the page as a TechArticle, and the package as SoftwareSourceCode on its index page.
 */
type Head = StarlightRouteData['head'];

// Starlight already writes twitter:card (summary_large_image).
function socialCard(head: Head, site: URL, card: string, alt: string) {
  const image = new URL(`${BASE}/og/${card}.png`, site).href;
  head.push(
    { tag: 'meta', attrs: { property: 'og:image', content: image } },
    { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
    { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
    { tag: 'meta', attrs: { property: 'og:image:alt', content: alt } },
    { tag: 'meta', attrs: { name: 'twitter:image', content: image } },
  );
}

function jsonLd(head: Head, data: object) {
  // "<" escaped, so that a title cannot close the script element.
  head.push({ tag: 'script', attrs: { type: 'application/ld+json' }, content: JSON.stringify(data).replace(/</g, '\\u003c') });
}

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const where = locate(route.id);
  const site = context.site ?? new URL(context.url.origin);
  const absolute = (path: string) => new URL(path, site).href;

  if (!where) {
    // Pages outside the packages (home): no sidebar, and a title that already names the site.
    route.sidebar = [];
    for (const tag of route.head) {
      if (tag.tag === 'title') tag.content = route.entry.data.title;
    }
    socialCard(route.head, site, 'auditor-docs', 'auditor: audit logs for Doctrine and Eloquent');
    jsonLd(route.head, {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'auditor',
      url: absolute(`${BASE}/`),
      description: route.entry.data.description,
      inLanguage: 'en',
    });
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

  socialCard(route.head, site, pkg.id, `${pkg.label}: ${pkg.short}`);
  const url = absolute(pageUrl(pkg, version, where.path));
  const packageUrl = absolute(pageUrl(pkg, version));
  const software = {
    '@type': 'SoftwareSourceCode',
    name: pkg.label,
    description: pkg.short,
    codeRepository: `https://github.com/${pkg.repo}`,
    programmingLanguage: 'PHP',
    license: 'https://opensource.org/licenses/MIT',
    version: version.version,
    url: packageUrl,
  };
  jsonLd(route.head, {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'auditor', item: absolute(`${BASE}/`) },
      { '@type': 'ListItem', position: 2, name: `${pkg.label} ${version.version}`, item: packageUrl },
      ...(where.path ? [{ '@type': 'ListItem', position: 3, name: route.entry.data.title, item: url }] : []),
    ],
  });
  jsonLd(route.head, where.path
    ? {
        '@context': 'https://schema.org',
        '@type': 'TechArticle',
        headline: route.entry.data.title,
        description: route.entry.data.description,
        url,
        inLanguage: 'en',
        proficiencyLevel: 'Expert',
        about: software,
        isPartOf: { '@type': 'WebSite', name: 'auditor', url: absolute(`${BASE}/`) },
      }
    : { '@context': 'https://schema.org', ...software, description: route.entry.data.description ?? pkg.short });

});
