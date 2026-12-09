// @ts-check
import { themes } from 'prism-react-renderer';
import remarkGithubBlockquoteAlert from 'remark-github-blockquote-alert';
import headingIdsWithoutVariationSelector from './src/remark/heading-ids-without-variation-selector.mjs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const docsPluginIds = ['auditor', 'auditor-bundle', 'auditor-doctrine-provider', 'auditor-eloquent-provider', 'auditor-laravel'];

// Frozen versions of a docs plugin, most recent first (e.g. ['3.x']).
const frozenVersions = (pluginId) => require(`./${pluginId}_versions.json`);

// Label of the current (unversioned) docs of a plugin: the major following the latest frozen one.
// The sync-docs.yml workflow of each package reads the published major the same way and freezes it when a tag of
// the next major is synced, so this label follows major releases without any manual edit.
const currentVersionLabel = (pluginId) => {
  const [latestFrozen] = frozenVersions(pluginId);
  return latestFrozen ? `${parseInt(latestFrozen, 10) + 1}.x` : '1.x';
};

const currentVersions = Object.fromEntries(docsPluginIds.map((id) => [id, currentVersionLabel(id)]));

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'auditor',
  tagline: 'A PHP audit log library',
  favicon: 'img/favicon.svg',
  headTags: [
    // Favicon SVG natif (Chrome, Firefox, Safari — s'adapte au dark mode via media query CSS interne)
    { tagName: 'link', attributes: { rel: 'icon', type: 'image/svg+xml', href: '/auditor-docs/img/favicon.svg' } },
    // ICO fallback pour les navigateurs anciens
    { tagName: 'link', attributes: { rel: 'alternate icon', type: 'image/x-icon', href: '/auditor-docs/img/favicon.ico' } },
    // Apple Touch Icon (iOS, macOS Safari bookmarks)
    { tagName: 'link', attributes: { rel: 'apple-touch-icon', sizes: '180x180', href: '/auditor-docs/img/apple-touch-icon.png' } },
  ],
  url: 'https://damienharper.github.io',
  baseUrl: '/auditor-docs/',
  organizationName: 'DamienHarper',
  projectName: 'auditor-docs',
  trailingSlash: false,
  onBrokenLinks: 'warn',
  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: 'warn',
    },
  },

  customFields: {
    currentVersions,
  },

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  themes: [
    // Support des diagrammes Mermaid
    '@docusaurus/theme-mermaid',
    // Recherche locale — supporte nativement les multi-instances plugin-content-docs
    [
      '@easyops-cn/docusaurus-search-local',
      /** @type {import("@easyops-cn/docusaurus-search-local").PluginOptions} */
      ({
        hashed: true,
        language: 'en',
        highlightSearchTermsOnTargetPage: true,
        explicitSearchResultPath: true,
        searchResultLimits: 10,
        // Une instance plugin-content-docs par package
        docsRouteBasePath: docsPluginIds,
        docsDir: docsPluginIds.map((id) => `docs/${id}`),
        // Version préférée tirée du plugin auditor (pour le sélecteur de version)
        docsPluginIdForPreferredVersion: 'auditor',
        // Exclure les anciennes versions (gelées) de l'index
        ignoreFiles: docsPluginIds.flatMap((id) =>
          frozenVersions(id).map((version) => new RegExp(`${id}/${version.replace('.', '\\.')}`)),
        ),
      }),
    ],
  ],

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: false,
        blog: false,
        theme: {
          customCss: require.resolve('./src/css/custom.css'),
        },
        gtag: {
          trackingID: 'G-T7KCH13GRD',
          anonymizeIP: true,
        },
      }),
    ],
  ],

  plugins: [
    // Redirections depuis les anciennes URLs Couscous
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'auditor',
        path: 'docs/auditor',
        routeBasePath: 'auditor',
        sidebarPath: require.resolve('./sidebars-auditor.js'),
        // Exclure les changelogs
        exclude: ['**/changelogs/**'],
        beforeDefaultRemarkPlugins: [remarkGithubBlockquoteAlert, headingIdsWithoutVariationSelector],
        lastVersion: 'current',
        versions: {
          current: {
            label: currentVersions['auditor'],
            badge: true,
          },
          '3.x': {
            label: '3.x',
            badge: true,
          },
        },
      },
    ],
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'auditor-bundle',
        path: 'docs/auditor-bundle',
        routeBasePath: 'auditor-bundle',
        sidebarPath: require.resolve('./sidebars-auditor-bundle.js'),
        // Exclure les changelogs
        exclude: ['**/changelogs/**'],
        beforeDefaultRemarkPlugins: [remarkGithubBlockquoteAlert, headingIdsWithoutVariationSelector],
        lastVersion: 'current',
        versions: {
          current: {
            label: currentVersions['auditor-bundle'],
            badge: true,
          },
          '6.x': {
            label: '6.x',
            badge: true,
          },
        },
      },
    ],
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'auditor-doctrine-provider',
        path: 'docs/auditor-doctrine-provider',
        routeBasePath: 'auditor-doctrine-provider',
        sidebarPath: require.resolve('./sidebars-auditor-doctrine-provider.js'),
        beforeDefaultRemarkPlugins: [remarkGithubBlockquoteAlert, headingIdsWithoutVariationSelector],
        lastVersion: 'current',
        versions: {
          current: {
            label: currentVersions['auditor-doctrine-provider'],
            badge: true,
          },
        },
      },
    ],
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'auditor-eloquent-provider',
        path: 'docs/auditor-eloquent-provider',
        routeBasePath: 'auditor-eloquent-provider',
        sidebarPath: require.resolve('./sidebars-auditor-eloquent-provider.js'),
        beforeDefaultRemarkPlugins: [remarkGithubBlockquoteAlert, headingIdsWithoutVariationSelector],
        lastVersion: 'current',
        versions: {
          current: {
            label: currentVersions['auditor-eloquent-provider'],
            badge: true,
          },
        },
      },
    ],
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'auditor-laravel',
        path: 'docs/auditor-laravel',
        routeBasePath: 'auditor-laravel',
        sidebarPath: require.resolve('./sidebars-auditor-laravel.js'),
        beforeDefaultRemarkPlugins: [remarkGithubBlockquoteAlert, headingIdsWithoutVariationSelector],
        lastVersion: 'current',
        versions: {
          current: {
            label: currentVersions['auditor-laravel'],
            badge: true,
          },
        },
      },
    ],
    // llms.txt / llms-full.txt (https://llmstxt.org) for AI agents and LLMs.
    // Current docs only: the frozen versions live in *_versioned_docs/ and stay out.
    [
      'docusaurus-plugin-llms',
      {
        title: 'auditor',
        description:
          'auditor is a family of PHP packages for audit logs: auditor (provider-agnostic core), ' +
          'auditor-doctrine-provider (Doctrine ORM change tracking and audit tables), ' +
          'auditor-eloquent-provider (Eloquent ORM change tracking and audit tables), ' +
          'auditor-bundle (Symfony integration and audit viewer, formerly DoctrineAuditBundle) and ' +
          'auditor-laravel (Laravel integration and audit viewer).',
        rootContent:
          'Symfony applications install damienharper/auditor-bundle; Laravel applications install ' +
          'damienharper/auditor-laravel; Doctrine ORM applications without ' +
          'Symfony install damienharper/auditor-doctrine-provider; Eloquent ORM applications without Laravel ' +
          '(standalone Illuminate Database) install damienharper/auditor-eloquent-provider; ' +
          'damienharper/auditor alone is the core. ' +
          'These docs describe the latest line of each package; older lines are listed on the site.',
        docsDir: [
          { path: 'docs/auditor', routeBasePath: 'auditor', label: 'auditor (core)' },
          { path: 'docs/auditor-doctrine-provider', routeBasePath: 'auditor-doctrine-provider', label: 'auditor-doctrine-provider' },
          { path: 'docs/auditor-eloquent-provider', routeBasePath: 'auditor-eloquent-provider', label: 'auditor-eloquent-provider' },
          { path: 'docs/auditor-bundle', routeBasePath: 'auditor-bundle', label: 'auditor-bundle' },
          { path: 'docs/auditor-laravel', routeBasePath: 'auditor-laravel', label: 'auditor-laravel' },
        ],
        ignoreFiles: ['**/changelogs/**', '**/contributing.md'],
        // Introduction and getting started first in each package, the rest after.
        includeOrder: ['docs/*/index.md', 'docs/*/getting-started/**'],
        excludeImports: true,
        removeDuplicateHeadings: true,
        generateMarkdownFiles: true,
      },
    ],
    // Redirections depuis les anciennes URLs Couscous (format /docs/auditor/xxx.html)
    // Doit être en dernier pour que les pages cibles soient déjà générées
    [
      '@docusaurus/plugin-client-redirects',
      {
        redirects: [
          // ── Entrées principales ───────────────────────────────────────────
          { from: ['/docs/auditor/index.html', '/docs/auditor/index', '/docs/auditor/'], to: '/auditor/' },
          { from: ['/docs/auditor-bundle/index.html', '/docs/auditor-bundle/index', '/docs/auditor-bundle/'], to: '/auditor-bundle/' },

          // ── auditor ───────────────────────────────────────────────────────
          { from: ['/docs/auditor/installation.html', '/docs/auditor/installation'], to: '/auditor/getting-started/installation' },
          { from: ['/docs/auditor/contributing.html', '/docs/auditor/contributing'], to: '/auditor/contributing' },
          { from: ['/docs/auditor/release-notes.html', '/docs/auditor/release-notes'], to: '/auditor/upgrade' },
          { from: ['/docs/auditor/upgrading.html', '/docs/auditor/upgrading'], to: '/auditor/upgrade' },
          { from: ['/docs/auditor/providers.html', '/docs/auditor/providers'], to: '/auditor/providers/doctrine' },

          // ── auditor-bundle ────────────────────────────────────────────────
          { from: ['/docs/auditor-bundle/installation.html', '/docs/auditor-bundle/installation'], to: '/auditor-bundle/getting-started/installation' },
          { from: ['/docs/auditor-bundle/contributing.html', '/docs/auditor-bundle/contributing'], to: '/auditor-bundle/contributing' },
          { from: ['/docs/auditor-bundle/release-notes.html', '/docs/auditor-bundle/release-notes'], to: '/auditor-bundle/upgrade' },
          { from: ['/docs/auditor-bundle/upgrading.html', '/docs/auditor-bundle/upgrading'], to: '/auditor-bundle/upgrade' },
          // Configuration
          { from: ['/docs/auditor-bundle/configuration/general.html', '/docs/auditor-bundle/configuration/general'], to: '/auditor-bundle/configuration' },
          { from: ['/docs/auditor-bundle/configuration/auditing.html', '/docs/auditor-bundle/configuration/auditing'], to: '/auditor-bundle/configuration/attributes' },
          { from: ['/docs/auditor-bundle/configuration/storage.html', '/docs/auditor-bundle/configuration/storage'], to: '/auditor-bundle/configuration/storage' },
          { from: ['/docs/auditor-bundle/configuration/reference.html', '/docs/auditor-bundle/configuration/reference'], to: '/auditor-bundle/configuration' },
          // Customization
          { from: ['/docs/auditor-bundle/customization/role-checker.html', '/docs/auditor-bundle/customization/role-checker'], to: '/auditor-bundle/customization/role-checker' },
          { from: ['/docs/auditor-bundle/customization/security-provider.html', '/docs/auditor-bundle/customization/security-provider'], to: '/auditor-bundle/customization/security-provider' },
          { from: ['/docs/auditor-bundle/customization/user-provider.html', '/docs/auditor-bundle/customization/user-provider'], to: '/auditor-bundle/customization/user-provider' },
          // Usage — pages renommées/déplacées en 7.x, on redirige vers la page d'accueil
          { from: ['/docs/auditor-bundle/usage/viewer.html', '/docs/auditor-bundle/usage/viewer'], to: '/auditor-bundle/viewer' },
          { from: ['/docs/auditor-bundle/usage/querying.html', '/docs/auditor-bundle/usage/querying'], to: '/auditor-bundle/' },
          { from: ['/docs/auditor-bundle/usage/events.html', '/docs/auditor-bundle/usage/events'], to: '/auditor-bundle/' },
          { from: ['/docs/auditor-bundle/usage/enabling-disabling-at-runtime.html', '/docs/auditor-bundle/usage/enabling-disabling-at-runtime'], to: '/auditor-bundle/' },
          { from: ['/docs/auditor-bundle/usage/maintenance.html', '/docs/auditor-bundle/usage/maintenance'], to: '/auditor-bundle/' },
          { from: ['/docs/auditor-bundle/usage/schema-manipulation.html', '/docs/auditor-bundle/usage/schema-manipulation'], to: '/auditor-bundle/' },
        ],
      },
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      colorMode: {
        defaultMode: 'light',
        disableSwitch: false,
        respectPrefersColorScheme: true, // mode auto : suit le réglage système
      },
      navbar: {
        title: 'auditor',
        logo: {
          alt: 'auditor logo',
          src: 'img/logo.svg',
        },
        items: [
          {
            type: 'docsVersionDropdown',
            docsPluginId: 'auditor',
            position: 'left',
            dropdownActiveClassDisabled: true,
          },
          {
            to: '/auditor/',
            label: 'auditor',
            position: 'left',
            activeBaseRegex: '/auditor/',
          },
          {
            type: 'docsVersionDropdown',
            docsPluginId: 'auditor-bundle',
            position: 'left',
            dropdownActiveClassDisabled: true,
          },
          {
            to: '/auditor-bundle/',
            label: 'auditor-bundle',
            position: 'left',
            activeBaseRegex: '/auditor-bundle/',
          },
          {
            type: 'docsVersionDropdown',
            docsPluginId: 'auditor-doctrine-provider',
            position: 'left',
            dropdownActiveClassDisabled: true,
          },
          {
            to: '/auditor-doctrine-provider/',
            label: 'auditor-doctrine-provider',
            position: 'left',
            activeBaseRegex: '/auditor-doctrine-provider/',
          },
          {
            type: 'docsVersionDropdown',
            docsPluginId: 'auditor-eloquent-provider',
            position: 'left',
            dropdownActiveClassDisabled: true,
          },
          {
            to: '/auditor-eloquent-provider/',
            label: 'auditor-eloquent-provider',
            position: 'left',
            activeBaseRegex: '/auditor-eloquent-provider/',
          },
          {
            type: 'docsVersionDropdown',
            docsPluginId: 'auditor-laravel',
            position: 'left',
            dropdownActiveClassDisabled: true,
          },
          {
            to: '/auditor-laravel/',
            label: 'auditor-laravel',
            position: 'left',
            activeBaseRegex: '/auditor-laravel/',
          },
          {
            href: 'https://github.com/DamienHarper/auditor',
            label: 'GitHub',
            position: 'right',
          },
        ],
      },
      footer: {
        style: 'dark',
        links: [
          {
            title: 'auditor',
            items: [
              { label: `Documentation (${currentVersions['auditor']})`, to: '/auditor/' },
              { label: 'GitHub', href: 'https://github.com/DamienHarper/auditor' },
            ],
          },
          {
            title: 'auditor-bundle',
            items: [
              { label: `Documentation (${currentVersions['auditor-bundle']})`, to: '/auditor-bundle/' },
              { label: 'GitHub', href: 'https://github.com/DamienHarper/auditor-bundle' },
            ],
          },
          {
            title: 'auditor-doctrine-provider',
            items: [
              { label: `Documentation (${currentVersions['auditor-doctrine-provider']})`, to: '/auditor-doctrine-provider/' },
              { label: 'GitHub', href: 'https://github.com/DamienHarper/auditor-doctrine-provider' },
            ],
          },
          {
            title: 'auditor-eloquent-provider',
            items: [
              { label: `Documentation (${currentVersions['auditor-eloquent-provider']})`, to: '/auditor-eloquent-provider/' },
              { label: 'GitHub', href: 'https://github.com/DamienHarper/auditor-eloquent-provider' },
            ],
          },
          {
            title: 'auditor-laravel',
            items: [
              { label: `Documentation (${currentVersions['auditor-laravel']})`, to: '/auditor-laravel/' },
              { label: 'GitHub', href: 'https://github.com/DamienHarper/auditor-laravel' },
            ],
          },
        ],
        copyright: `Copyright © ${new Date().getFullYear()} Damien Harper. Built with Docusaurus.`,
      },
      prism: {
        theme: themes.github,
        darkTheme: themes.dracula,
        additionalLanguages: ['php', 'bash', 'yaml'],
      },
      // Thème Mermaid (optionnel : personnalisation)
      mermaid: {
        theme: { light: 'neutral', dark: 'dark' },
      },
    }),
};

export default config;
