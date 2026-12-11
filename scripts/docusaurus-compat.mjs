// Stand-in for `docusaurus docs:version:<package> <label>`, which the sync-docs.yml workflows of the packages run to
// freeze the published major before syncing a new one. Same result as Docusaurus: the docs are copied to
// <package>_versioned_docs/version-<label>/, the sidebar to <package>_versioned_sidebars/version-<label>-sidebars.json
// and the label is added first to <package>_versions.json.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

const [command, label] = process.argv.slice(2);
const match = /^docs:version:([a-z-]+)$/.exec(command ?? '');
if (!match || !/^\d+\.x$/.test(label ?? '')) {
  console.error('Usage: npm run docusaurus -- docs:version:<package> <N.x>');
  process.exit(1);
}
const pkg = match[1];
const docs = path.join(root, 'docs', pkg);
const versionsFile = path.join(root, `${pkg}_versions.json`);
if (!fs.existsSync(docs) || !fs.existsSync(versionsFile)) {
  console.error(`Unknown package ${pkg}: docs/${pkg} or ${pkg}_versions.json is missing.`);
  process.exit(1);
}
const versions = JSON.parse(fs.readFileSync(versionsFile, 'utf8'));
if (versions.includes(label)) {
  console.error(`${pkg} ${label} is already frozen.`);
  process.exit(1);
}

fs.cpSync(docs, path.join(root, `${pkg}_versioned_docs`, `version-${label}`), { recursive: true });
const sidebars = require(path.join(root, `sidebars-${pkg}.cjs`));
const sidebarsDir = path.join(root, `${pkg}_versioned_sidebars`);
fs.mkdirSync(sidebarsDir, { recursive: true });
fs.writeFileSync(path.join(sidebarsDir, `version-${label}-sidebars.json`), `${JSON.stringify(sidebars, null, 2)}\n`);
fs.writeFileSync(versionsFile, `${JSON.stringify([label, ...versions], null, 2)}\n`);
console.log(`[SUCCESS] ${pkg}: version ${label} created.`);
