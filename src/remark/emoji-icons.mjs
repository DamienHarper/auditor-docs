// Emojis of the docs drawn as line icons (Lucide), in the style of the icons of Starlight's asides.
//
// The docs of the packages use emojis in headings ("## 📋 Requirements"), lists and tables ("✅", "❌"). They are
// replaced by inline SVG icons when the site is built; the Markdown sources and their Markdown twins keep them.
//
// Heading ids are computed from the original text, emoji included and without the invisible variation selector
// U+FE0F, as the former site did ("#-requirements"): links to the former anchors keep working.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import GithubSlugger from 'github-slugger';
import { toString } from 'mdast-util-to-string';
import { SKIP, visit } from 'unist-util-visit';
// Imported rather than read next to this file: the plugin is also bundled into the pages (releases).
import ICONS from './emoji-icons.json' with { type: 'json' };

const require = createRequire(import.meta.url);
const LUCIDE = require.resolve('lucide-static/package.json').replace(/package\.json$/, 'icons/');

// Emojis only: pictographs and symbols, not the arrows of the text ("→"), unless written as emojis ("↕️").
const EMOJI = /(?:[\u{1F000}-\u{1FAFF}]|[☀-➿⬀-⯿⌀-⏿])️?|[←-⇿]️/gu;
const VARIATION_SELECTOR = /️/g;

// Emojis that carry a meaning in tables (supported or not): named for screen readers, coloured.
const MEANING = { '✅': ['yes', 'ok'], '❌': ['no', 'ko'], '⚠': ['warning', 'warn'] };

const cache = new Map();
function svgChildren(name) {
  if (!cache.has(name)) {
    const source = fs.readFileSync(`${LUCIDE}${name}.svg`, 'utf8');
    const children = [...source.matchAll(/<(path|circle|rect|line|polyline|polygon|ellipse)\s([^>]*?)\s*\/>/g)].map(
      ([, tagName, attrs]) => ({
        type: 'element',
        tagName,
        properties: Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])),
        children: [],
      }),
    );
    cache.set(name, children);
  }
  return cache.get(name);
}

function iconNode(emoji) {
  const bare = emoji.replace(VARIATION_SELECTOR, '');
  const name = ICONS[bare];
  if (!name) return null;
  const [label, tone] = MEANING[bare] ?? [];
  return {
    type: 'emojiIcon',
    data: {
      hName: 'svg',
      hProperties: {
        className: ['au-icon', ...(tone ? [`au-icon--${tone}`] : [])],
        viewBox: '0 0 24 24',
        width: '24',
        height: '24',
        ...(label ? { role: 'img', ariaLabel: label } : { ariaHidden: 'true' }),
      },
      hChildren: svgChildren(name),
    },
  };
}

export default function emojiIcons() {
  return (root) => {
    const slugger = new GithubSlugger();
    visit(root, 'heading', (heading) => {
      const text = toString(heading.children.filter(({ type }) => !['html', 'jsx'].includes(type)));
      heading.data ??= {};
      heading.data.hProperties ??= {};
      heading.data.hProperties.id ??= slugger.slug(text.replace(VARIATION_SELECTOR, ''));
    });

    visit(root, 'text', (node, index, parent) => {
      if (!parent || index === undefined || !EMOJI.test(node.value)) return;
      EMOJI.lastIndex = 0;
      const nodes = [];
      let last = 0;
      for (const match of node.value.matchAll(EMOJI)) {
        const icon = iconNode(match[0]);
        if (!icon) continue;
        if (match.index > last) nodes.push({ type: 'text', value: node.value.slice(last, match.index) });
        nodes.push(icon);
        last = match.index + match[0].length;
        // The space after the icon is its margin.
        if (node.value[last] === ' ') last++;
      }
      if (!nodes.length) return;
      if (last < node.value.length) nodes.push({ type: 'text', value: node.value.slice(last) });
      parent.children.splice(index, 1, ...nodes);
      return [SKIP, index + nodes.length];
    });
  };
}
