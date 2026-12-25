// R12 in specs/gap-analysis.md: the parts by what was decided.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';

const said = (words, text) =>
  isFilled(text) ? `${words}: ${withEnd(text, '.')}` : '';
const line = ({ area, gap }, ...more) => {
  const parts = [isFilled(gap) && withEnd(gap, '.'), ...more].filter(Boolean);
  return parts.length > 0 ? `${area.trim()}: ${parts.join(' ')}` : area.trim();
};

// See TextResult. Null while there is nothing to show.
export function summaryOf({ title, parts }) {
  const named = parts.filter(({ area }) => isFilled(area));
  if (named.length === 0) return null;
  const group = (heading, plan, write) => ({
    heading,
    items: named.filter((part) => part.plan === plan).map(write),
  });
  return {
    title,
    parts: [
      group('Gaps to close', 'close', (part) =>
        line(part, said('What closes it', part.fix), said('Owner', part.owner)),
      ),
      group('Gaps to leave', 'leave', (part) =>
        line(part, said('Why', part.reason)),
      ),
      group('Not decided yet', '', (part) => line(part)),
      group('No gap', 'none', ({ area }) => area.trim()),
    ],
  };
}

const copied = (toText) => (analysis) => {
  const summary = summaryOf(analysis);
  return summary ? toText(summary) : '';
};
export const summaryText = copied(toMarkdownResult);
export const summaryPlain = copied(toPlainResult);
