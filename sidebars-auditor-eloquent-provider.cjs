// @ts-check
const path = require('path');
const {onlyExistingDocs} = require('./sidebars-utils.cjs');

/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  auditorEloquentProviderSidebar: onlyExistingDocs(path.join(__dirname, 'docs/auditor-eloquent-provider'), [
    {
      type: 'doc',
      id: 'index',
      label: 'Introduction',
    },
    {
      type: 'category',
      label: 'Getting Started',
      items: [
        'getting-started/installation',
        'getting-started/quick-start',
      ],
    },
    {
      type: 'category',
      label: 'Configuration',
      items: [
        'configuration/index',
        'configuration/user-provider',
        'configuration/security-provider',
        'configuration/role-checker',
      ],
    },
    {
      type: 'doc',
      id: 'providers/eloquent/index',
      label: 'EloquentProvider',
    },
    {
      type: 'doc',
      id: 'providers/eloquent/configuration',
      label: 'Provider Configuration',
    },
    {
      type: 'doc',
      id: 'providers/eloquent/schema',
      label: 'Schema',
    },
    {
      type: 'doc',
      id: 'providers/eloquent/attributes',
      label: 'Attributes',
    },
    {
      type: 'doc',
      id: 'providers/eloquent/services',
      label: 'Services',
    },
    {
      type: 'doc',
      id: 'providers/eloquent/multi-database',
      label: 'Multi-database',
    },
    {
      type: 'category',
      label: 'Querying',
      items: [
        'querying/index',
        'querying/entry',
        'querying/filters',
      ],
    },
    'extra-data',
    'contributing',
  ]),
};
module.exports = sidebars;
