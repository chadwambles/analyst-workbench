// R13 in specs/definition-of-done.md: the list for a ticket or a team page.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';

const point = ({ check, who, tell }) =>
  [
    withEnd(check, '.'),
    isFilled(who) && `Checked by: ${withEnd(who, '.')}`,
    isFilled(tell) && `How you can tell: ${withEnd(tell, '.')}`,
  ]
    .filter(Boolean)
    .join(' ');

// See TextResult. Null while there is nothing to show.
export function listOf({ title, checks }) {
  const items = checks.filter(({ check }) => isFilled(check)).map(point);
  if (items.length === 0) return null;
  return {
    title,
    parts: [
      { text: 'Every piece of work has to pass these checks.' },
      { items },
    ],
  };
}

const copied = (toText) => (list) => {
  const result = listOf(list);
  return result ? toText(result) : '';
};
// Most ticket tools show "- [ ]" as a box to check.
export const listText = copied((result) =>
  toMarkdownResult(result).replace(/^- /gm, '- [ ] '),
);
export const listPlain = copied(toPlainResult);
