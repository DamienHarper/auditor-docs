// URLs of the former sites that no page serves any more, mapped to their page (paths under the base URL).
// GitHub Pages has no server-side redirects: astro.config.mjs writes a small HTML page for each of them.
const couscous = {
  // auditor (Couscous: /docs/auditor/*.html)
  '/docs/auditor/index.html': '/auditor',
  '/docs/auditor/installation.html': '/auditor/getting-started/installation',
  '/docs/auditor/contributing.html': '/auditor/contributing',
  '/docs/auditor/release-notes.html': '/auditor/upgrade',
  '/docs/auditor/upgrading.html': '/auditor/upgrade',
  '/docs/auditor/providers.html': '/auditor/providers/doctrine',
  // auditor-bundle
  '/docs/auditor-bundle/index.html': '/auditor-bundle',
  '/docs/auditor-bundle/installation.html': '/auditor-bundle/getting-started/installation',
  '/docs/auditor-bundle/contributing.html': '/auditor-bundle/contributing',
  '/docs/auditor-bundle/release-notes.html': '/auditor-bundle/upgrade',
  '/docs/auditor-bundle/upgrading.html': '/auditor-bundle/upgrade',
  '/docs/auditor-bundle/configuration/general.html': '/auditor-bundle/configuration',
  '/docs/auditor-bundle/configuration/auditing.html': '/auditor-bundle/configuration/attributes',
  '/docs/auditor-bundle/configuration/storage.html': '/auditor-bundle/configuration/storage',
  '/docs/auditor-bundle/configuration/reference.html': '/auditor-bundle/configuration',
  '/docs/auditor-bundle/customization/role-checker.html': '/auditor-bundle/customization/role-checker',
  '/docs/auditor-bundle/customization/security-provider.html': '/auditor-bundle/customization/security-provider',
  '/docs/auditor-bundle/customization/user-provider.html': '/auditor-bundle/customization/user-provider',
  '/docs/auditor-bundle/usage/viewer.html': '/auditor-bundle/viewer',
  '/docs/auditor-bundle/usage/querying.html': '/auditor-bundle',
  '/docs/auditor-bundle/usage/events.html': '/auditor-bundle',
  '/docs/auditor-bundle/usage/enabling-disabling-at-runtime.html': '/auditor-bundle',
  '/docs/auditor-bundle/usage/maintenance.html': '/auditor-bundle',
  '/docs/auditor-bundle/usage/schema-manipulation.html': '/auditor-bundle',
};

// Each Couscous URL also existed without ".html" (and "index" for the entry pages).
export const redirects = Object.fromEntries(
  Object.entries(couscous).flatMap(([from, to]) => {
    const bare = from.replace(/\.html$/, '');
    const entries = [[from, to], [bare, to]];
    if (bare.endsWith('/index')) entries.push([bare.replace(/\/index$/, ''), to]);
    return entries;
  }).concat([
    // The search page of the former site: Starlight searches from every page.
    ['/search', '/'],
  ]),
);
