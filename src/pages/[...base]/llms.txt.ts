// llms.txt of a package version (https://llmstxt.org): /<package>/llms.txt, /<package>/<N>.x/llms.txt.
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { absolute, orderedPages } from '../../lib/markdown';
import { locate, pageUrl, PACKAGES, type Package, type PackageVersion } from '../../lib/packages';

export const getStaticPaths: GetStaticPaths = () =>
  PACKAGES.flatMap((pkg) => pkg.versions.map((version) => ({ params: { base: `${pkg.id}${version.prefix}` }, props: { pkg, version } })));

export const GET: APIRoute<{ pkg: Package; version: PackageVersion }> = async ({ props: { pkg, version } }) => {
  const pages = orderedPages(await getCollection('docs'), pkg, version);
  const latest = pkg.versions.find((v) => v.latest)!;
  const body = [
    `# ${pkg.label} ${version.version}`,
    '',
    `> ${pkg.short}. Composer package: ${pkg.composer}.`,
    '',
    ...(version.latest
      ? []
      : [`This is an older major. The current one is ${latest.version}: ${absolute(`${pageUrl(pkg, latest)}/llms.txt`)}`, '']),
    `Every page is also available as Markdown at its URL followed by ".md". All pages in one file: ${absolute(`${pageUrl(pkg, version)}/llms-full.txt`)}`,
    '',
    '## Docs',
    '',
    ...pages.map((e) => {
      const where = locate(e.id)!;
      const url = absolute(`${pageUrl(pkg, version, where.path)}.md`);
      return `- [${e.data.title}](${url})${e.data.description ? `: ${e.data.description}` : ''}`;
    }),
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
