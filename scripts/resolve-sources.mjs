// Writes sources.lock.json: for each package of sources.json, the highest X.Y.Z tag of every major from `since`,
// with its commit, plus the archived majors. A new major, or a new tag of any major (maintenance releases of an older
// major included), changes the lock; the publish workflow then rebuilds the site.
//
// Usage: node scripts/resolve-sources.mjs   (prints "changed" or "unchanged"; sets the `changed` output in Actions)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { LOCK, major, packages, readJson, writeJson } from './sources.mjs';

const TAG = /^refs\/tags\/(\d+)\.(\d+)\.(\d+)$/;

function highestTags(repo) {
  const output = execFileSync('git', ['ls-remote', '--tags', '--refs', `https://github.com/${repo}.git`], { encoding: 'utf8' });
  const byMajor = new Map();
  for (const line of output.trim().split('\n')) {
    const [sha, ref] = line.split('\t');
    const match = TAG.exec(ref ?? '');
    if (!match) continue;
    const [x, y, z] = match.slice(1).map(Number);
    const current = byMajor.get(x);
    if (!current || y > current.y || (y === current.y && z > current.z)) {
      byMajor.set(x, { y, z, tag: `${x}.${y}.${z}`, sha });
    }
  }
  return byMajor;
}

const result = {};
for (const pkg of packages()) {
  const tags = highestTags(pkg.repo);
  const majors = [...tags.keys()].filter((x) => x >= pkg.since);
  if (majors.length === 0) throw new Error(`${pkg.repo} has no X.Y.Z tag from ${pkg.since}.0.0.`);
  result[pkg.id] = [
    ...majors.map((x) => ({ version: `${x}.x`, tag: tags.get(x).tag, sha: tags.get(x).sha })),
    ...pkg.archived.map((version) => ({ version, archived: true })),
  ].sort((a, b) => major(b.version) - major(a.version));
}

const previous = fs.existsSync(LOCK) ? JSON.stringify(readJson(LOCK)) : null;
const next = { packages: result };
const changed = previous !== JSON.stringify(next);
if (changed) writeJson(LOCK, next);

for (const [id, versions] of Object.entries(result)) {
  console.log(`${id}: ${versions.map((v) => `${v.version} (${v.tag ?? 'archive'})`).join(', ')}`);
}
console.log(changed ? 'changed' : 'unchanged');
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
