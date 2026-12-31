// "Copy what was found", as text. R14 in specs/workbook-checker.md.
import { NOTHING, shortValue, textOf } from '../../lib/foundText.js';
import { isFilled } from '../../lib/sheet/work.js';
import { KINDS } from './find.js';
import { leftOutOf, shownOf } from './groups.js';
import { LOST, moreOf, sayWhole } from './say.js';

const HAS_VALUES =
  'The copy of what was found has formulas, the names of sheets and linked files, and values of cells.';
const NO_VALUES =
  'The copy of what was found has formulas and the names of sheets and linked files, but no values of cells.';
const NONE = 'The copy has no formulas and no values.';

export const nothingFound = ({ partly }) =>
  `The tool found none of its ${Object.keys(KINDS).length} things${partly === 'yes' ? ' in the part that was read' : ''}. That doesn't mean that the numbers are right.`;

function answerOf({ answer, why }) {
  if (answer === 'fix') return 'Has to be fixed.';
  if (answer !== 'fine') return 'No answer yet.';
  return isFilled(why) ? `It's fine because: ${why}` : "It's fine.";
}

// { text, line }. line says if the copy has values. Not what is gone in this version,
// because that counts as fixed.
export function foundCopy(item) {
  const all = shownOf(item);
  if (!isFilled(item.file) && all.length === 0) return NOTHING;
  const hasValues = item.values === 'yes';
  const more = leftOutOf(item);
  // Those of one sheet together, in the order of the page.
  const bySheet = [...Map.groupBy(all, ({ sheet }) => sheet).values()].flat();
  const findings = bySheet.map((one) =>
    [
      sayWhole(one),
      moreOf(one),
      one.gone === 'lost' && LOST,
      hasValues &&
        isFilled(one.value) &&
        `The cell has: ${shortValue(one.value)}.`,
      answerOf(one),
    ]
      .filter(Boolean)
      .join(' '),
  );
  const leftOut = Object.entries(more).map(
    ([kind, count]) =>
      `${KINDS[kind].name}: ${count.toLocaleString('en-US')} more that aren't in this list.`,
  );
  const isNone = findings.length === 0;
  return {
    text: textOf({
      title: item.title,
      findings: isNone ? [nothingFound(item)] : [...findings, ...leftOut],
    }),
    line: isNone
      ? NONE
      : hasValues && all.some(({ value }) => isFilled(value))
        ? HAS_VALUES
        : NO_VALUES,
  };
}
export const foundText = (item) => foundCopy(item).text;
