// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import mermaid from 'astro-mermaid';
import sitemap from '@astrojs/sitemap';
import starlightGitHubAlerts from 'starlight-github-alerts';
import fs from 'node:fs';
import path from 'node:path';
import { unified } from '@astrojs/markdown-remark';
import emojiIcons from './src/remark/emoji-icons.mjs';
import tableScroll from './src/rehype/table-scroll.mjs';
import { redirects as formerSites } from './src/redirects.mjs';

// Written by scripts/prepare-content.mjs (npm run build runs it first).
const packages = JSON.parse(fs.readFileSync(new URL('./src/generated/packages.json', import.meta.url), 'utf8'));

// URLs of the former sites, then the pages that a major of a package moved (its docs/redirects.json).
const redirects = {
  ...formerSites,
  ...Object.assign({}, ...packages.flatMap((pkg) => pkg.versions.map((version) => version.redirects ?? {}))),
};

const SITE = 'https://damienharper.github.io';
const BASE = '/auditor-docs';

// One sidebar group per package and version: src/routeData.ts keeps only the group of the page being read.
const sidebar = packages.flatMap((pkg) =>
  pkg.versions.map((version) => ({ label: `${pkg.id}@${version.version}`, items: version.sidebar })),
);

/**
 * Redirect pages for the URLs of the former sites (Couscous, then Docusaurus) and the moved pages: GitHub Pages has
 * no server-side redirects, so each old URL gets a small HTML page (meta refresh + canonical).
 * No noindex on them: search engines follow an instant meta refresh as a permanent redirect, noindex contradicts it.
 * @returns {import('astro').AstroIntegration}
 */
function redirectPages() {
  return {
    name: 'auditor-redirect-pages',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const out = new URL(dir).pathname;
        for (const [from, to] of Object.entries(redirects)) {
          const target = `${BASE}${to}`;
          const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Redirecting…</title>` +
            `<link rel="canonical" href="${SITE}${target}">` +
            `<meta http-equiv="refresh" content="0; url=${target}"></head>` +
            `<body><a href="${target}">${target}</a></body></html>`;
          // /docs/x.html is served from docs/x.html; /docs/x and /docs/x/ from docs/x.html and docs/x/index.html.
          const files = from.endsWith('.html') ? [from] : [`${from.replace(/\/$/, '')}.html`, `${from.replace(/\/$/, '')}/index.html`];
          for (const file of files) {
            const target_ = path.join(out, file);
            if (fs.existsSync(target_)) continue;
            fs.mkdirSync(path.dirname(target_), { recursive: true });
            fs.writeFileSync(target_, html);
          }
        }
        // The previous site published /sitemap.xml, the URL known to search engines: keep it, as the sitemap index.
        const index = path.join(out, 'sitemap-index.xml');
        if (fs.existsSync(index)) fs.copyFileSync(index, path.join(out, 'sitemap.xml'));
      },
    },
  };
}

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'never',
  build: { format: 'file' },
  markdown: {
    // unified (remark) rather than Astro's default Sätteri processor, for the remark plugin of the emojis.
    processor: unified({ remarkPlugins: [emojiIcons], rehypePlugins: [tableScroll] }),
  },
  integrations: [
    // Must come before Starlight.
    mermaid({ theme: 'neutral', autoTheme: true, enableLog: false }),
    starlight({
      title: 'auditor',
      description:
        'auditor records the changes of Doctrine entities and Eloquent models in audit tables, in the same database ' +
        'transaction, with a built-in viewer for Symfony and Laravel.',
      logo: { src: './src/assets/logo.svg', alt: 'auditor' },
      favicon: '/img/icon-tile.svg',
      head: [
        { tag: 'link', attrs: { rel: 'icon', href: `${BASE}/img/favicon.ico`, sizes: '32x32' } },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: `${BASE}/img/apple-touch-icon.png` } },
        { tag: 'meta', attrs: { name: 'theme-color', content: '#0a9e8a' } },
        // Google Analytics, as on the former site (decision pending: see the redesign proposal).
        { tag: 'script', attrs: { async: true, src: 'https://www.googletagmanager.com/gtag/js?id=G-T7KCH13GRD' } },
        {
          tag: 'script',
          content:
            "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());" +
            "gtag('config','G-T7KCH13GRD',{anonymize_ip:true});",
        },
      ],
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/DamienHarper/auditor' }],
      customCss: ['./src/styles/theme.css'],
      sidebar,
      routeMiddleware: './src/routeData.ts',
      components: {
        Header: './src/components/Header.astro',
        Sidebar: './src/components/Sidebar.astro',
        PageTitle: './src/components/PageTitle.astro',
        Banner: './src/components/Banner.astro',
      },
      expressiveCode: {
        themes: ['github-dark-default', 'github-light'],
        styleOverrides: { borderRadius: '0.75rem', codeFontSize: '0.8125rem' },
      },
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
      lastUpdated: false,
      pagination: true,
      plugins: [starlightGitHubAlerts()],
    }),
    // Declared here, Starlight does not add its own: the pages of older majors stay out (they are noindex).
    sitemap({ filter: (url) => !/\/auditor[\w-]*\/\d+\.x(\/|$)/.test(url) }),
    redirectPages(),
  ],
});
