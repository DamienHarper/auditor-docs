// Root llms.txt (https://llmstxt.org): what auditor is, which package to install, and the index of each package.
import type { APIRoute } from 'astro';
import { absolute, llmsIntro, PACKAGES, whichPackage } from '../lib/markdown';
import { BASE, pageUrl } from '../lib/packages';

export const GET: APIRoute = () => {
  const latest = PACKAGES.map((p) => ({ p, v: p.versions.find((v) => v.latest)! }));
  const older = PACKAGES.flatMap((p) => p.versions.filter((v) => !v.latest).map((v) => ({ p, v })));
  const body = [
    '# auditor',
    '',
    `> ${llmsIntro}`,
    '',
    'Which package to install:',
    whichPackage,
    '',
    '## Packages',
    '',
    ...latest.map(({ p, v }) => `- [${p.label} ${v.version}](${absolute(`${pageUrl(p, v)}/llms.txt`)}): ${p.short}, index of its documentation (full text: ${absolute(`${pageUrl(p, v)}/llms-full.txt`)})`),
    '',
    '## Comparisons',
    '',
    `- [auditor-laravel compared with laravel-auditing and laravel-activitylog](${absolute(`${BASE}/compare/laravel.md`)})`,
    `- [auditor and Doctrine compared with Gedmo Loggable and EntityAuditBundle](${absolute(`${BASE}/compare/doctrine.md`)})`,
    '',
    '## Project',
    '',
    `- [Sponsor auditor](${absolute(`${BASE}/sponsors.md`)}): GitHub Sponsors, for developers and companies`,
    '',
    '## Optional',
    '',
    ...older.map(({ p, v }) => `- [${p.label} ${v.version}](${absolute(`${pageUrl(p, v)}/llms.txt`)}): older major`),
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
