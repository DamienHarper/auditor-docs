import packages from '../generated/packages.json';

export type SidebarItem = { slug?: string; label?: string; items?: SidebarItem[]; autogenerate?: { directory: string } };
export type PackageVersion = { version: string; latest: boolean; prefix: string; pages: string[]; sidebar: SidebarItem[] };
export type Package = {
  id: string;
  label: string;
  group: 'Core' | 'Integrations' | 'Providers';
  short: string;
  composer: string;
  repo: string;
  branch: string;
  latest: string;
  versions: PackageVersion[];
};

export const PACKAGES = packages as Package[];
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Package and version of a content entry id ("auditor-bundle/7.x/viewer"), or null outside the docs. */
export function locate(id: string): { pkg: Package; version: PackageVersion; path: string } | null {
  const [first, second, ...rest] = id.split('/');
  const pkg = PACKAGES.find((p) => p.id === first);
  if (!pkg) return null;
  const older = pkg.versions.find((v) => !v.latest && v.version === second);
  if (older) return { pkg, version: older, path: rest.join('/') };
  const latest = pkg.versions.find((v) => v.latest)!;
  return { pkg, version: latest, path: [second, ...rest].filter(Boolean).join('/') };
}

/** URL of a page of a package version ('' = its index). */
export function pageUrl(pkg: Package, version: PackageVersion, path = ''): string {
  return `${BASE}/${pkg.id}${version.prefix}${path ? `/${path}` : ''}`;
}

/** The same page in another version, or the index of that version when the page does not exist there. */
export function sameOrIndex(pkg: Package, version: PackageVersion, path: string): string {
  return pageUrl(pkg, version, version.pages.includes(path) ? path : '');
}
