// Every page of a package version in one Markdown file.
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { markdownTwin, orderedPages } from '../../lib/markdown';
import { PACKAGES, type Package, type PackageVersion } from '../../lib/packages';

export const getStaticPaths: GetStaticPaths = () =>
  PACKAGES.flatMap((pkg) => pkg.versions.map((version) => ({ params: { base: `${pkg.id}${version.prefix}` }, props: { pkg, version } })));

export const GET: APIRoute<{ pkg: Package; version: PackageVersion }> = async ({ props: { pkg, version } }) => {
  const pages = orderedPages(await getCollection('docs'), pkg, version);
  const body = `# ${pkg.label} ${version.version}\n\n> ${pkg.short}. Composer package: ${pkg.composer}.\n\n${pages.map(markdownTwin).join('\n\n')}`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
