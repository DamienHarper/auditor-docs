// Checks the links of the built site (dist/): every link to a page of the site must reach a page or a redirect, every
// anchor must exist on its page, and every redirect must lead to a page. Exits with 1 on a broken link.
import fs from 'node:fs';
import path from 'node:path';
import { root } from './sources.mjs';

const BASE = '/auditor-docs/';
const dist = path.join(root, 'dist');

const files = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const pages = new Map();
for (const file of files(dist).filter((f) => f.endsWith('.html'))) {
  const html = fs.readFileSync(file, 'utf8');
  pages.set(path.relative(dist, file).split(path.sep).join('/'), {
    html,
    redirect: html.includes('http-equiv="refresh"'),
    ids: new Set([...html.matchAll(/\sid="([^"]*)"/g)].map((m) => decode(m[1]))),
  });
}

function resolve(target) {
  const clean = target.replace(/\/$/, '');
  for (const candidate of [clean, `${clean}.html`, `${clean}/index.html`, clean === '' ? 'index.html' : null]) {
    if (candidate !== null && (pages.has(candidate) || (candidate && fs.existsSync(path.join(dist, candidate)) && fs.statSync(path.join(dist, candidate)).isFile()))) {
      return candidate;
    }
  }
  return null;
}

const broken = [];
for (const [file, page] of pages) {
  if (page.redirect) {
    const to = /http-equiv="refresh" content="0; url=([^"]+)"/.exec(page.html)?.[1];
    const target = to?.startsWith(BASE) ? resolve(decode(to).slice(BASE.length).split('#')[0]) : null;
    if (target === null || pages.get(target)?.redirect) broken.push(`${file}: redirects to ${to} (no such page)`);
    continue;
  }
  // Links of the content only: the header, sidebar and footer are the same on every page.
  for (const [, raw] of page.html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)) {
    const href = decode(raw);
    let target;
    let anchor;
    if (href.startsWith('#')) {
      target = file;
      anchor = href.slice(1);
    } else if (href.startsWith(BASE)) {
      [target, anchor] = href.slice(BASE.length).split('#');
      target = resolve(target.split('?')[0]);
      if (target === null) {
        broken.push(`${file}: ${href} (no such page)`);
        continue;
      }
    } else {
      continue;
    }
    if (!anchor || anchor === '_top') continue;
    const linked = pages.get(target);
    if (linked && !linked.redirect && !linked.ids.has(decodeURIComponent(anchor))) broken.push(`${file}: ${href} (no such anchor)`);
  }
}

if (broken.length) {
  console.error(`${broken.length} broken link(s):\n${broken.map((b) => `  ${b}`).join('\n')}`);
  process.exit(1);
}
console.log(`Links checked: ${pages.size} pages, no broken link.`);
