// The roadmap in three columns. Rule R13 in specs/outcome-roadmap.md.
import { toMarkdownText } from '../../lib/export.js';
import { isFilled } from '../../lib/sheet/work.js';

export const WHEN = { now: 'Now', next: 'Next', later: 'Later' };

const isOnIt = ({ text, when }) => isFilled(text) && when !== '';

// { columns: [{ name, items: [{ id, text, lines }] }], missing: [the numbers of
// the items that are not on it] }, or null when no item is.
export function boardOf({ items }) {
  if (!items.some(isOnIt)) return null;
  return {
    columns: Object.entries(WHEN).map(([when, name]) => ({
      name,
      items: items
        .filter((item) => isOnIt(item) && item.when === when)
        .map(({ id, text, result, seen }) => ({
          id,
          text: text.trim(),
          lines: [
            result.trim(),
            isFilled(seen) && `You will see: ${seen.trim()}`,
          ].filter(Boolean),
        })),
    })),
    missing: items.flatMap((item, index) => (isOnIt(item) ? [] : [index + 1])),
  };
}

// What "Copy roadmap" copies. Two spaces at the end keep a line apart in Markdown.
export function boardText(roadmap) {
  const board = boardOf(roadmap);
  if (!board) return '';
  const parts = board.columns
    .filter(({ items }) => items.length > 0)
    .map(({ name, items }) =>
      [
        `## ${name}`,
        items
          .map(({ text, lines }) =>
            [
              `- **${toMarkdownText(text)}**`,
              ...lines.map((line) => `  ${toMarkdownText(line)}`),
            ].join('  \n'),
          )
          .join('\n'),
      ].join('\n\n'),
    );
  return [`# ${toMarkdownText(roadmap.title)}`, ...parts].join('\n\n');
}
