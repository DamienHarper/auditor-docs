// Sources of the site: sources.json (the packages) and sources.lock.json (the tag of each major).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LOCK = path.join(root, 'sources.lock.json');
// Docs of the tags, fetched by scripts/fetch-sources.mjs (git-ignored).
export const CACHE = path.join(root, '.sources');

export const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
export const writeJson = (file, data) => fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);

/** @returns {{id: string, label: string, group: string, short: string, composer: string, repo: string, branch: string, since: number, archived: string[]}[]} */
export const packages = () => readJson(path.join(root, 'sources.json')).packages;

/** @returns {Record<string, {version: string, tag?: string, sha?: string, archived?: true}[]>} majors of each package, latest first */
export const lock = () => readJson(LOCK).packages;

export const major = (version) => parseInt(version, 10);

/**
 * Docs of packages to use instead of those of their latest tag, from DOCS_LOCAL="<id>=<path to a docs/ folder>", several
 * separated by commas: the docs-check workflow of the packages builds the site with the docs of a pull request, and a
 * change that spans several packages can be previewed at once.
 * @returns {Record<string, string>} docs folder by package id
 */
export function localDocs() {
  const value = process.env.DOCS_LOCAL;
  if (!value) return {};
  return Object.fromEntries(
    value.split(',').map((pair) => {
      const [id, dir] = pair.split('=');
      if (!id || !dir) throw new Error(`DOCS_LOCAL must read "<package>=<docs folder>[,…]", got "${value}".`);
      return [id.trim(), path.resolve(dir.trim())];
    }),
  );
}
