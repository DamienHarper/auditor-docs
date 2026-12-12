// Release notes of the packages, read from GitHub when the site is built (GITHUB_TOKEN, when set, lifts the rate limit
// of the anonymous API). A package whose releases cannot be read gets a link to GitHub instead: the build never fails
// on it.
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import emojiIcons from '../remark/emoji-icons.mjs';
import { PACKAGES, type Package } from './packages';

export type Release = { tag: string; name: string; date: string; url: string; html: string; prerelease: boolean };
export type PackageReleases = { pkg: Package; releases: Release[] | null; all: string };

const PER_PACKAGE = 10;

// Release notes start at "##" (a leading "# Title" repeats the name of the release and goes away): two levels down,
// under the h3 of their release.
const demote = (markdown: string) =>
  markdown
    .replace(/^\s*#\s[^\n]*\n/, '')
    .split(/(^```[\s\S]*?^```)/m)
    .map((part, i) => (i % 2 ? part : part.replace(/^(#{1,4})(?=\s)/gm, '$1##')))
    .join('');

async function fetchReleases(pkg: Package): Promise<Release[] | null> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'User-Agent': 'auditor-docs' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const response = await fetch(`https://api.github.com/repos/${pkg.repo}/releases?per_page=${PER_PACKAGE}`, { headers });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as { tag_name: string; name: string | null; published_at: string; html_url: string; body: string | null; draft: boolean; prerelease: boolean }[];
    const markdown = await createMarkdownProcessor({ remarkPlugins: [emojiIcons] });
    return Promise.all(
      data
        .filter((r) => !r.draft)
        .map(async (r) => ({
          tag: r.tag_name,
          name: r.name || r.tag_name,
          date: r.published_at.slice(0, 10),
          url: r.html_url,
          prerelease: r.prerelease,
          // Without the ids of the headings: every release has its "What's new", the page would repeat them.
          html: (await markdown.render(demote(r.body ?? ''))).code.replace(/(<h[3-6]) id="[^"]*"/g, '$1'),
        })),
    );
  } catch (error) {
    console.warn(`  ! releases of ${pkg.repo} not read: ${(error as Error).message}`);
    return null;
  }
}

let cache: Promise<PackageReleases[]> | undefined;
export const allReleases = () =>
  (cache ??= Promise.all(
    PACKAGES.map(async (pkg) => ({ pkg, releases: await fetchReleases(pkg), all: `https://github.com/${pkg.repo}/releases` })),
  ));
