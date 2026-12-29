import { describe, expect, test } from 'vitest';
import { fromCsv, fromText, readBackup } from '../../lib/sheet/in.js';
import { withNewParts } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { itemOf } from './testItem.js';
import { fromPreviews } from './testFromPreviews.js';
import kept from './testFromPreviews.json';

// Rule R23 in specs/sql-translator.md, from the side that has both directions. The side
// of the live site is open.live.test.js.
test('what the tests of the live site get from a preview is up to date', () => {
  expect(kept).toEqual(JSON.parse(JSON.stringify(fromPreviews())));
});

describe('AC-80: a translation from the live site opens with nothing lost', () => {
  const PAID = itemOf('SELECT id\n\n  FROM orders\n', { title: 'Paid' });
  const partsOf = ({ title, direction, database, lines }) => ({
    ...{ title, direction, database },
    lines: lines.map(({ text, indent }) => [text, indent]),
  });
  const LINES = [
    'line 1,SELECT id,',
    'line 2,,',
    'line 3,FROM orders,2',
    'line 4,,',
  ];

  test('as a CSV, with its empty lines', () => {
    const { found, unused } = fromCsv(
      sheet,
      `translation,database,row,line,spaces in front,explained,missing,translation number\r\n${LINES.map((line) => `Paid,PostgreSQL,${line},The id of orders.,,1`).join('\r\n')}\r\n`,
    );
    expect(found.map(({ value }) => partsOf(value))).toEqual([partsOf(PAID)]);
    expect(unused).toEqual([]);
  });

  test('as Markdown', () => {
    const { found } = fromText(
      sheet,
      '## Paid\n\n- **Database:** PostgreSQL\n\n```sql\nSELECT id\n\n  FROM orders\n\n```\n',
    );
    expect(found.map(({ value }) => partsOf(value))).toEqual([partsOf(PAID)]);
  });

  test('as a backup and as saved work', () => {
    const { id, title, database, lines, updatedAt } = PAID;
    const data = {
      translations: [{ id, title, database, lines, updatedAt }],
      selectedId: id,
    };
    expect(readBackup(sheet, JSON.stringify(data)).translations).toEqual([
      PAID,
    ]);
    expect(withNewParts(sheet, data).translations).toEqual([PAID]);
    expect(sheet.status(withNewParts(sheet, data).translations[0])).toBe(
      'Explained',
    );
  });
});
