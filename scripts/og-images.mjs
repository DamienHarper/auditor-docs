// Draws the social cards of the site (public/og/<id>.png, 1200×630, committed): one for the site, one per package.
// Run it again after changing a package label or description in sources.json: `npm run og-images` (Playwright).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { packages, root } from './sources.mjs';

// Playwright is not a dependency of the site: the one installed on the machine (npx playwright, or a global install).
const { chromium } = createRequire(import.meta.url)('playwright');

const out = path.join(root, 'public/og');
const logo = fs.readFileSync(path.join(root, 'public/img/logo.svg'), 'utf8');
const brands = fs.readFileSync(path.join(root, 'src/lib/brands.ts'), 'utf8');
const brandPath = (name) => new RegExp(`const ${name} = "([^"]+)"`).exec(brands)?.[1];
const marks = {
  'auditor-bundle': { path: brandPath('symfony'), color: '#ffffff' },
  'auditor-laravel': { path: brandPath('laravel'), color: '#ff2d20' },
  'auditor-filament': { path: brandPath('filament'), color: '#fdae4b', viewBox: '-1.2 9.4 5.2 5.2' },
  'auditor-mcp': { path: brandPath('mcp'), color: '#ffffff' },
  'auditor-eloquent-provider': { path: brandPath('laravel'), color: '#ff2d20' },
  'auditor-doctrine-provider': { path: brandPath('doctrine'), color: '#fc6a31' },
};

const cards = [
  { id: 'auditor-docs', title: 'Audit logs for Doctrine and Eloquent', subtitle: 'Every change of your entities and models, recorded in the same database transaction, with a viewer for Symfony and Laravel.' },
  ...packages().map((p) => ({ id: p.id, title: p.label, subtitle: `${p.short} of auditor`, group: p.group })),
];

const html = (card) => {
  const mark = marks[card.id];
  return `<!doctype html><html><head><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; font-family: Inter, "Segoe UI", system-ui, sans-serif; color: #e6edf3;
    background: radial-gradient(1200px 630px at 85% 0%, #0d3b3a 0%, #0b1117 60%); display: flex; flex-direction: column;
    justify-content: space-between; padding: 72px 80px; }
  .top { display: flex; align-items: center; gap: 20px; font-size: 40px; font-weight: 700; color: #5eead4; }
  .top svg { width: 120px; height: 52px; }
  .group { margin-left: auto; font-size: 24px; font-weight: 600; color: #9aa7b4; letter-spacing: .08em; text-transform: uppercase; }
  .main { display: flex; align-items: center; gap: 40px; }
  .mark { flex: none; width: 150px; height: 150px; border-radius: 32px; background: #131c25; border: 2px solid #22303c;
    display: flex; align-items: center; justify-content: center; }
  .mark svg { width: 92px; height: 92px; }
  h1 { font-size: ${card.id === 'auditor-docs' ? 68 : 76}px; line-height: 1.05; letter-spacing: -0.03em; font-weight: 800; }
  p { margin-top: 20px; font-size: 32px; line-height: 1.35; color: #b6c2cf; max-width: 960px; }
  .foot { font-size: 26px; color: #7d8b99; }
  </style></head><body>
  <div class="top">${logo}<span>auditor</span>${card.group ? `<span class="group">${card.group}</span>` : ''}</div>
  <div class="main">
    ${mark?.path ? `<div class="mark"><svg viewBox="${mark.viewBox ?? '0 0 24 24'}"><path fill="${mark.color}" d="${mark.path}"/></svg></div>` : ''}
    <div><h1>${card.title}</h1><p>${card.subtitle}</p></div>
  </div>
  <div class="foot">damienharper.github.io/auditor-docs</div>
  </body></html>`;
};

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const card of cards) {
  await page.setContent(html(card), { waitUntil: 'load' });
  await page.screenshot({ path: path.join(out, `${card.id}.png`) });
  console.log(`public/og/${card.id}.png`);
}
await browser.close();
