// Steps that ai-checker tried on the finished page, with the answer it gave by hand. What
// the rules can't see is left out, and named in the spec.
import { expect, test } from 'vitest';
import { createItem, newRow } from '../../../lib/sheet/work.js';
import { sheet } from '../logic.js';
import { needsStop } from '../undo.js';
import { asks, quiet } from './tried.json';

const rows = (table, part, list = []) =>
  list.map((one, at) =>
    newRow(
      sheet,
      table,
      `${table}${at}`,
      typeof one === 'string' ? { [part]: one } : one,
    ),
  );
function isAsked(one) {
  const { steps, nevers, stops } =
    typeof one === 'string' ? { steps: [one] } : one;
  const item = {
    ...createItem(sheet, 'a', '2027-01-01T00:00:00.000Z'),
    steps: rows('steps', 'step', steps),
    nevers: rows('nevers', 'never', nevers),
    stops: rows('stops', 'when', stops),
  };
  return item.steps.some((row) => needsStop(item, row));
}
const named = (list) => list.map((one) => [JSON.stringify(one), one]);
test.each(named(asks))('needs a stop: %s', (_, one) =>
  expect(isAsked(one)).toBe(true),
);
test.each(named(quiet))('needs none: %s', (_, one) =>
  expect(isAsked(one)).toBe(false),
);
