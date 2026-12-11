import React from 'react';
import { useActivePlugin } from '@docusaurus/plugin-content-docs/client';
import DocsVersionDropdownNavbarItem from '@theme/NavbarItem/DocsVersionDropdownNavbarItem';

// Version dropdown of the docs plugin (package) of the current page; nothing on the other pages (home, search).
// The theme config validation only sets the defaults of the built-in docsVersionDropdown type: they are given here.
export default function ActiveDocsVersionDropdownNavbarItem({ dropdownItemsBefore = [], dropdownItemsAfter = [], ...props }) {
  const activePlugin = useActivePlugin({ failfast: false });

  if (!activePlugin) {
    return null;
  }

  return (
    <DocsVersionDropdownNavbarItem
      {...props}
      dropdownItemsBefore={dropdownItemsBefore}
      dropdownItemsAfter={dropdownItemsAfter}
      docsPluginId={activePlugin.pluginId}
    />
  );
}
