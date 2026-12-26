// R13 in specs/scope-line.md: the page to send.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { hasSide, isNobody, isNoDay, isOut } from './findings.js';
import { isAllIn, SIDES } from './logic.js';

const point = (item) => {
  const isOpen = item.side === 'open';
  return [
    withEnd(item.thing, '.'),
    isFilled(item.why) && `Why: ${withEnd(item.why, '.')}`,
    !isNobody(item.who) &&
      `${isOpen ? 'Who decides' : 'Agreed by'}: ${withEnd(item.who, '.')}`,
    isOut(item) && !isNobody(item.told) && `Told: ${withEnd(item.told, '.')}`,
    isOpen && !isNoDay(item.by) && `Decide by: ${withEnd(item.by, '.')}`,
  ]
    .filter(Boolean)
    .join(' ');
};

// See TextResult. Null while there is nothing to show.
export function pageOf(scope) {
  const shown = scope.items.filter(hasSide);
  if (shown.length === 0) return null;
  const parts = Object.entries(SIDES).map(([side, heading]) => ({
    heading,
    items: shown.filter((item) => item.side === side).map(point),
  }));
  if (isAllIn(scope)) {
    parts.splice(1, 0, { heading: 'Why nothing is out', body: scope.all });
  }
  return { title: scope.title, parts };
}

const copied = (toText) => (scope) => {
  const result = pageOf(scope);
  return result ? toText(result) : '';
};
export const pageText = copied(toMarkdownResult);
export const pagePlain = copied(toPlainResult);
