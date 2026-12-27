import { expect, test } from 'vitest';
import { finish } from '../../lib/readCsv.js';
import { withTable } from './file.js';
import { maskInSteps, withCheck } from './mask.js';
import { tableOf, whyNoCopy, whyNoNote } from './opened.js';
import { notePlain } from './note.js';
import { planOf, tableOf as tableFrom } from './testPlan.js';

const table = tableFrom('who,city\nAnn Lee,x\nBo Yang,x\n');
const { plan } = withTable(
  planOf({}, [{ name: 'who', use: 'mask' }, 'city']),
  table,
  () => 'new',
);
const result = finish(maskInSteps(plan, table));
const ready = withCheck(plan, result);
const opened = { line: plan.file, table, result, code: ready.settings };

test('there is a copy after the check of this page', () => {
  expect(whyNoCopy(ready, opened)).toBe('');
});

test.each([
  [
    'You can download the copy here when the plan is ready. The next step is at the top of the page. The buttons there save only your plan.',
    plan,
    opened,
  ],
  ['Open the file again to make the copy.', ready, {}],
  [
    'Open the file again to make the copy.',
    { ...ready, file: '9 rows, 2 columns.' },
    opened,
  ],
  [
    'Press "Check the copy" once more to make the copy.',
    ready,
    { ...opened, result: null },
  ],
  // Ready, but from another tab or a backup.
  [
    'Press "Check the copy" once more to make the copy.',
    ready,
    { ...opened, code: 'other' },
  ],
])('%s', (words, own, kept) => {
  expect(whyNoCopy(own, kept)).toBe(words);
});

test('a table belongs to the plan with its line', () => {
  expect(tableOf(plan, opened)).toBe(table);
  expect(tableOf({ file: '' }, opened)).toBeNull();
  expect(tableOf({ file: '' }, {})).toBeNull();
});

const withWhy = (why) => ({
  ...ready,
  columns: ready.columns.map((column) => ({ ...column, why })),
});
test('the note needs the check of this page, and has no hidden value in it', () => {
  expect(whyNoNote(ready, opened)).toBe('');
  expect(whyNoNote(withWhy('Ask Ann Lee'), opened)).toBe(
    'The reason for "city" has "Ann Lee" in it. That is something you hide, or part of it. Write it without that word.',
  );
  // After a refresh nobody can tell.
  expect(whyNoNote(withWhy('Ask Ann Lee'), {})).toBe(
    'The note comes with the copy.',
  );
  // One without a file has no values.
  const own = planOf({}, ['city']);
  expect(whyNoNote(own, {})).toBe('');
});

test('the note waits for a plan that is ready, without a word about the copy', () => {
  expect(whyNoNote(plan, opened)).toBe('');
});

test('a removed column with a hidden value as its heading is not named', () => {
  const file = tableFrom('who,Ann Lee,city\nAnn Lee,5,x\nBo Yang,6,x\n');
  const start = planOf({}, [
    { name: 'who', use: 'mask' },
    { name: 'Ann Lee', use: 'remove' },
    'city',
    'Bo Yang',
  ]);
  const made = finish(maskInSteps(start, file));
  const text = notePlain(withCheck(start, made), made);
  expect(text).not.toMatch(/Ann|Yang/);
  expect(text).toContain('1 more column: removed');
  expect(text).toContain('city: kept');
});

test.each(['okonkwoScore', 'MaryOkonkwoScore'])(
  'the note only counts a removed column called "%s"',
  (heading) => {
    const start = planOf({}, [
      { name: 'who', use: 'mask', found: 'name' },
      { name: heading, use: 'remove' },
      'city',
    ]);
    const made = finish(
      maskInSteps(
        start,
        tableFrom(`who,${heading},city\nMary Okonkwo,5,x\nBo Yang,6,x\n`),
      ),
    );
    const text = notePlain(withCheck(start, made), made);
    expect(text).not.toMatch(/okonkwo/i);
    expect(text).toContain('1 more column: removed');
  },
);
