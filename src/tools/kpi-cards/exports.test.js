import { expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import {
  backupName,
  csvRows,
  readBackup,
  restoreQuestion,
  toBackup,
  toMarkdown,
} from './exports.js';
import { createCard, CSV_COLUMNS } from './logic.js';
import { orders, readyCard } from './testCards.js';

const data = (...cards) => ({ cards, selectedId: null });
const csvLine = (card) =>
  toCsv(CSV_COLUMNS, csvRows(data(card))).split('\r\n')[1];

test('Markdown has every part that is filled in, and the change', () => {
  const lines = toMarkdown(readyCard({ kind: 'average', unit: 'x' })).split(
    '\n',
  );
  expect(lines[0]).toBe('## On-time delivery');
  expect(lines).toContain('- **Divided by:** all orders delivered');
  expect(lines).toContain('- **Baseline:** 82');
  expect(lines).toContain('- **Change:** Up 13 x (15.9%)');
  expect(toMarkdown(createCard('a', 'b'))).toBe('## Untitled measure\n');
});

test('a share has a % in Markdown, but not one that cannot be used', () => {
  const text = toMarkdown(readyCard({ baseline: '82 %', target: '101' }));
  expect(text).toContain('- **Baseline:** 82%\n');
  expect(text).toContain('- **Target:** 101\n');
});

test('the words for a choice and for the second part of a share', () => {
  const text = toMarkdown(readyCard({ source: '7' }));
  expect(text).toContain('- **Kind:** A share, in %\n');
  expect(text).toContain('- **Out of:** all orders delivered\n');
  // Only the baseline and the target of a share have a %.
  expect(text).toContain('- **Source:** 7\n');
});

test.each([
  ['  Baker  ', 'Baker'],
  ['one  \n  two', 'one two'],
  ['one\ntwo', 'one two'],
  ['two  *stars*', 'two  \\*stars\\*'],
])('Markdown has %j on one line', (owner, words) => {
  expect(toMarkdown(orders({ owner }))).toContain(`- **Owner:** ${words}\n`);
});

test('spaces around a number are left out', () => {
  const card = orders({ baseline: ' 1200 ', target: ' .5 ' });
  expect(toMarkdown(card)).toContain('- **Baseline:** 1200\n');
  expect(csvRows(data(card))[0]).toMatchObject({
    baseline: '1200',
    target: '0.5',
  });
});

test('marks in typed text are kept as text', () => {
  const text = toMarkdown(orders({ title: '# *A*', owner: '- `x`' }));
  expect(text).toContain('## \\# \\*A\\*\n');
  expect(text).toContain('- **Owner:** \\- \\`x\\`\n');
});

test('the CSV has numbers that a spreadsheet can use', () => {
  const cells = (baseline, target) =>
    csvLine(
      orders({ better: '', baseline, target, baselineFrom: '', targetBy: '' }),
    );
  expect(cells('.5', '-.25')).toContain(',0.5,,-0.25,');
  expect(cells('-250.5', '1000000000')).toContain(',-250.5,,1000000000,');
  // A share has the number only, also before the visitor leaves the field.
  expect(csvLine(readyCard({ baseline: '82%', target: '95 %' }))).toMatch(
    /,82,'March 2027,95,/,
  );
  // These would not come back from Excel as they are.
  expect(cells('123456789.25', '1/2')).toContain(",'123456789.25,,'1/2,");
  // Excel leaves these alone.
  expect(cells('lots', '12345678.25')).toContain(',lots,,12345678.25,');
});

test('a % that is not on a share stays in the CSV as it was typed', () => {
  expect(csvLine(orders({ baseline: '9%' }))).toContain(",'9%,");
  expect(csvRows(data(orders({ target: '.5%' })))[0].target).toBe('.5%');
});

test('the CSV has the words for the choices, and the change', () => {
  expect(csvRows(data(readyCard()))[0]).toMatchObject({
    kind: 'A share, in %',
    every: 'Month',
    better: 'Higher',
    change: 'Up 13 percentage points',
  });
  expect(csvRows(data(readyCard({ target: '' })))[0].change).toBe('');
});

test('a backup of one card, over more than one', () => {
  expect(restoreQuestion(2, 1)).toBe(
    'Replace your 2 cards with the one in this backup?',
  );
});

test('the CSV keeps hidden parts, and the status when it is not ready', () => {
  const [row] = csvRows(data(readyCard({ unit: 'hidden', owner: '' })));
  expect(row.unit).toBe('hidden');
  expect(row.missing).toBe('Say who owns it');
  expect(csvRows(data(readyCard()))[0].missing).toBe('');
});

test('a backup comes back, and nothing else does', () => {
  const saved = data(readyCard());
  expect(readBackup(toBackup(saved))).toEqual(saved);
  expect(readBackup('{"cards":[{}],"selectedId":null}')).toBeNull();
  expect(readBackup('no')).toBeNull();
  expect(backupName(new Date(2027, 3, 5))).toBe('cards-backup-2027-04-05.json');
  expect(restoreQuestion(1, 3)).toBe(
    'Replace your card with the 3 in this backup?',
  );
});
