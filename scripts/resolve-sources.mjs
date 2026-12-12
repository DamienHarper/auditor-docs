// Writes sources.lock.json: for each package of sources.json, the highest X.Y.Z tag of every major from `since`,
// with its commit, plus the archived majors. A new major, or a new tag of any major (maintenance releases of an older
// major included), changes the lock; the publish workflow then rebuilds the site. So does a release published or
// edited on GitHub (a fingerprint of the ten latest releases of each package, for the releases page).
//
// Usage: node scripts/resolve-sources.mjs   (prints "changed" or "unchanged"; sets the `changed` output in Actions)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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

// Fingerprint of the ten latest releases of a package (tag and last edit), or null when GitHub cannot be read.
async function releases(repo) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'auditor-docs' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const list = (await response.json()).filter((r) => !r.draft).map((r) => `${r.tag_name}@${r.updated_at}`);
    return createHash('sha1').update(list.join('\n')).digest('hex').slice(0, 12);
  } catch (error) {
    console.warn(`releases of ${repo} not read: ${error.message}`);
    return null;
  }
}

const previousLock = fs.existsSync(LOCK) ? readJson(LOCK) : null;
const fingerprints = {};
for (const pkg of packages()) {
  // An unreadable API keeps the previous fingerprint: no rebuild for it.
  fingerprints[pkg.id] = (await releases(pkg.repo)) ?? previousLock?.releases?.[pkg.id] ?? null;
}

const previous = previousLock ? JSON.stringify(previousLock) : null;
const next = { packages: result, releases: fingerprints };
const changed = previous !== JSON.stringify(next);
if (changed) writeJson(LOCK, next);

for (const [id, versions] of Object.entries(result)) {
  console.log(`${id}: ${versions.map((v) => `${v.version} (${v.tag ?? 'archive'})`).join(', ')}`);
}
console.log(changed ? 'changed' : 'unchanged');
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
