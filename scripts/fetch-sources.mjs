// Fetches the docs/ folder of every tag of sources.lock.json into .sources/<package>/<N>.x/ (git-ignored): a shallow,
// sparse clone of the tag, kept as long as the lock names the same commit.
// With DOCS_NEXT=1, the latest major of each package is read from the head of its default branch instead of its tag:
// the docs-check workflow of the packages checks a pull request against the docs that the next tags will publish
// (a page of the core that is not tagged yet, for instance).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CACHE, localDocs, lock, packages } from './sources.mjs';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
const local = localDocs();
const repos = Object.fromEntries(packages().map((p) => [p.id, p.repo]));
const branches = Object.fromEntries(packages().map((p) => [p.id, p.branch]));
const next = ['1', 'true'].includes(process.env.DOCS_NEXT ?? '');

const head = (id) => {
  const out = execFileSync('git', ['ls-remote', `https://github.com/${repos[id]}.git`, `refs/heads/${branches[id]}`], { encoding: 'utf8' });
  const sha = out.split(/\s/)[0];
  if (!sha) throw new Error(`${repos[id]} has no ${branches[id]} branch.`);
  return sha;
};

for (const [id, versions] of Object.entries(lock())) {
  for (let { version, tag, sha } of versions) {
    if (!tag) continue;
    const latest = version === versions.find((v) => v.tag)?.version;
    if (local?.id === id && latest) {
      console.log(`${id} ${version}: local docs ${local.dir}`);
      continue;
    }
    if (next && latest) {
      [tag, sha] = [branches[id], head(id)];
    }
    const dir = path.join(CACHE, id, version);
    const marker = path.join(dir, '.sha');
    if (fs.existsSync(marker) && fs.readFileSync(marker, 'utf8').trim() === sha) continue;

    console.log(`${id} ${version}: fetching ${tag}`);
    fs.rmSync(dir, { recursive: true, force: true });
    const clone = `${dir}.clone`;
    fs.rmSync(clone, { recursive: true, force: true });
    fs.mkdirSync(clone, { recursive: true });
    git(clone, 'init', '-q');
    git(clone, 'remote', 'add', 'origin', `https://github.com/${repos[id]}.git`);
    git(clone, 'sparse-checkout', 'set', '--no-cone', '/docs/');
    git(clone, 'fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', sha);
    git(clone, 'checkout', '-q', 'FETCH_HEAD');
    if (!fs.existsSync(path.join(clone, 'docs'))) throw new Error(`${repos[id]} ${tag} has no docs/ folder: archive the major in sources.json.`);
    fs.mkdirSync(path.dirname(dir), { recursive: true });
    fs.renameSync(path.join(clone, 'docs'), dir);
    fs.rmSync(clone, { recursive: true, force: true });
    fs.writeFileSync(marker, `${sha}\n`);
  }
}
