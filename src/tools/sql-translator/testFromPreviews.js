import { toCsv } from '../../lib/export.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { SHOP } from './ask/testShop.js';
import { sheet } from './logic.js';
import { itemOf } from './testItem.js';

// What a preview gives for a query and a question, for the tests of the live site. It is
// kept in testFromPreviews.json, because those tests can't load this.
export function fromPreviews() {
  const query = itemOf('SELECT id\n\n  FROM orders\n', { title: 'Paid' });
  const question = {
    ...createItem(sheet, 't2', '2027-12-27T09:00:00.000Z'),
    ...SHOP,
    title: 'Sales by region',
    direction: 'words',
    question: 'total sales by region',
    answers: [
      newRow(sheet, 'answers', 'a1', { words: 'sales', means: 'orders.total' }),
    ],
  };
  const backup = { translations: [query, question], selectedId: 't1' };
  return {
    csv: toCsv(csvColumns(sheet), csvRows(sheet, backup)),
    markdown: backup.translations
      .map((item) => toMarkdown(sheet, item))
      .join('\n'),
    backup,
  };
}
