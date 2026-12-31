// "Copy what was found", as text. R11 in specs/lookup-builder.md.
import {
  HAS_VALUES,
  LAST,
  manyValues,
  NO_VALUES,
  NOTHING,
  ROWS_GONE,
  textOf,
} from '../../lib/foundText.js';
import { named } from './found.js';
import { foundWords, isChecked } from './logic.js';

// The page says it next to the column that it is about.
const leftOf = (match) =>
  `VLOOKUP can't look to the left, so it isn't offered for a column to the left of ${match}.`;
// The page names five of them.
function wordsFor({ id, words, values }, match) {
  if (id === 'left') return leftOf(match);
  if (values.length < 2)
    return id === 'below' ? `${words} It is: ${manyValues(values)}` : words;
  const few = named(values);
  return words.includes(few)
    ? words.replace(few, () => manyValues(values))
    : `${words} They are: ${manyValues(values)}`;
}

// { text, line }. line says if the copy has values. result: what workOut gives, or null
// without the rows.
export function foundCopy(item, result) {
  if (!isChecked(item)) return NOTHING;
  const about = {
    title: item.title,
    reason: ['Keep it because', item.keep],
  };
  if (!result) {
    const all = foundWords(item).map(({ id, words }) =>
      id === 'left' ? leftOf(item.match) : words,
    );
    const findings =
      all.length > 0
        ? all
        : ['Nothing was found, the last time you pasted the rows.'];
    return {
      text: textOf({ ...about, findings, last: LAST }),
      line: ROWS_GONE,
    };
  }
  const findings = [
    ...(result.good ? [result.good] : []),
    ...result.findings.map((one) => wordsFor(one, item.match)),
  ];
  if (findings.length === 0) return NOTHING;
  return {
    text: textOf({ ...about, findings }),
    line: result.findings.some(({ values }) => values.length > 0)
      ? HAS_VALUES
      : NO_VALUES,
  };
}
export const foundText = (item, result) => foundCopy(item, result).text;
