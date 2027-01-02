// What the tool finds in a set of the accuracy test, next to what ai-checker expects.
import { newRow, createItem } from '../../../lib/sheet/work.js';
import { findingsOf, sheet } from '../logic.js';

// The texts of ai-checker have a sign in every key, so no scanner takes one for a real key.
export const readAll = (questions) =>
  JSON.parse(JSON.stringify(questions).replaceAll('\u00a6', ''));

const TABLES = ['steps', 'nevers', 'stops'];
export const setOf = (given) => ({
  ...createItem(sheet, 'set', '2027-01-01T00:00:00.000Z'),
  ...given,
  ...Object.fromEntries(
    TABLES.map((table) => [
      table,
      (given[table] ?? []).map((parts, index) =>
        newRow(sheet, table, `${table}-${index + 1}`, parts),
      ),
    ]),
  ),
});

const placeOf = (item, { at, row }) => {
  if (row === '') return at === '' ? 'whole' : at;
  const number = item[at].findIndex(({ id }) => id === row) + 1;
  return `${sheet.tables[at].item} ${number}`;
};
// { missed, untrue }: each as "1 at step 4".
export function compare({ set, expect, unsure = [] }) {
  const item = setOf(set);
  const nameOf = ({ finding, at }) => `${finding} at ${at}`;
  const found = findingsOf(item)
    .filter(({ isKept }) => !isKept)
    .map((one) => nameOf({ finding: one.nr, at: placeOf(item, one) }));
  const needed = expect.map(nameOf);
  const either = unsure.map(nameOf);
  return {
    missed: needed.filter((name) => !found.includes(name)),
    untrue: found.filter(
      (name) => !needed.includes(name) && !either.includes(name),
    ),
  };
}
