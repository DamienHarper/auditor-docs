// @ts-check
const path = require('path');
const {onlyExistingDocs} = require('./sidebars-utils.cjs');

/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  auditorLaravelSidebar: onlyExistingDocs(path.join(__dirname, 'docs/auditor-laravel'), [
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
        'configuration/storage',
        'configuration/attributes',
      ],
    },
    {
      type: 'category',
      label: 'Customization',
      items: [
        'customization/index',
        'customization/user-provider',
        'customization/security-provider',
        'customization/role-checker',
        'customization/extra-data',
        'customization/blame-context',
        'customization/diff-label-resolvers',
      ],
    },
    'histories',
    'viewer/index',
    {
      type: 'category',
      label: 'Maintenance',
      items: [
        'maintenance/retention',
        'maintenance/snapshots',
        'maintenance/export',
      ],
    },
    'testing',
  ]),
};
module.exports = sidebars;
