/**
 * Wraps every table in a <div class="au-table">, which scrolls horizontally: a table wider than the column (long
 * class names in code) stays inside it instead of running over the table of contents.
 * @returns {(tree: import('hast').Root) => void}
 */
export default function tableScroll() {
  /** @param {import('hast').Root | import('hast').Element} node */
  const walk = (node) => {
    node.children.forEach((child, index) => {
      if (child.type !== 'element') return;
      if (child.tagName === 'table') {
        node.children[index] = {
          type: 'element',
          tagName: 'div',
          properties: { className: ['au-table'] },
          children: [child],
        };
        return;
      }
      walk(child);
    });
  };

  return (tree) => walk(tree);
}
