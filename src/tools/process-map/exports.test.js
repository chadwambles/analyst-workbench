import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import {
  backupName,
  csvRows,
  readBackup,
  restoreQuestion,
  toBackup,
  toMarkdown,
} from './exports.js';
import { createMap, CSV_COLUMNS } from './logic.js';
import { stepsOf } from './testSteps.js';

const mapOf = (lines, parts) => ({
  ...createMap('m1', 'now'),
  title: 'New order',
  steps: stepsOf(...lines),
  ...parts,
});
const FULL = mapOf([
  'Take the order|Sales',
  'Is it in stock?|Warehouse|4|3',
  'Buy more!|Sales|2',
  'Send it|Warehouse|end',
]);
const UNFINISHED = mapOf(['|Sales|-', 'Paid?||next', 'Pack it||next|end']);

describe('Copy as Markdown', () => {
  test('has every step with who does it and where it goes', () => {
    expect(toMarkdown(FULL)).toBe(`## New order

1. **Take the order.** Who: Sales.
2. **Is it in stock?** Who: Warehouse. If yes: Step 4. If no: Step 3.
3. **Buy more!** Who: Sales. Next: Step 2.
4. **Send it.** Who: Warehouse. Next: The end.
`);
  });

  test('says what is not chosen, and leaves out what is empty', () => {
    expect(toMarkdown(UNFINISHED)).toBe(`## New order

1. **(no name yet).** Who: Sales. Next: (not chosen yet).
2. **Paid?** If yes: The next step.
3. **Pack it.** If no: The end.
`);
  });

  test('has the reason whenever there is one, also when it is hidden', () => {
    const map = { ...FULL, noQuestionReason: 'A machine does it' };
    expect(toMarkdown(map)).toContain(
      '\n\nWhy nothing can go wrong: A machine does it.\n\n1. **',
    );
  });

  test('without steps it says so', () => {
    expect(toMarkdown(mapOf([]))).toBe('## New order\n\nNo steps yet.\n');
  });

  test.each([
    ['one  \n  two', 'one two.'],
    ['  Pack it  ', 'Pack it.'],
    ['one\ntwo', 'one two.'],
    ['two  *stars*', 'two  \\*stars\\*.'],
    ['cut - then 3) glue', 'cut - then 3) glue.'],
    ['Paid? Then send it', 'Paid? Then send it.'],
    ['Stop! Then wait', 'Stop! Then wait.'],
  ])('writes %j on one line', (name, words) => {
    expect(toMarkdown(mapOf([name]))).toBe(`## New order\n\n1. **${words}**\n`);
  });

  test('marks what a visitor typed that looks like the layout', () => {
    const text = toMarkdown(
      mapOf(['Ask who: this.|(no name yet)', '3. *b*|x']),
    );
    expect(text).toContain(
      '1. **Ask who\\: this\\..** Who: \\(no name yet).\n2. **3\\. \\*b\\*.** Who: x.',
    );
  });
});

describe('Download CSV', () => {
  const row = (values) => toCsv(CSV_COLUMNS, [values]).split('\r\n')[1];

  test('has a row for each step, and what is missing', () => {
    expect(csvRows({ maps: [FULL] }).map(row)).toEqual([
      'New order,1,Take the order,Sales,The next step,,,None,1',
      'New order,2,Is it in stock?,Warehouse,4,3,,None,1',
      'New order,3,Buy more!,Sales,2,,,None,1',
      'New order,4,Send it,Warehouse,The end,,,None,1',
    ]);
    const [first, second] = csvRows({ maps: [FULL, UNFINISHED] }).slice(4);
    expect(first).toMatchObject({
      step: '(no name yet)',
      next: '(not chosen yet)',
      'map number': 2,
    });
    expect(first.missing).toContain('No name.');
    expect(second.missing).not.toContain('No name.');
  });

  test('names everything that is missing from a step', () => {
    expect(csvRows({ maps: [mapOf(['', 'B|x'])] })[0].missing).toBe(
      'No name. Nobody does it.',
    );
  });

  test('a name Excel would change is protected, and "(no name yet)" is not', () => {
    const rows = csvRows({ maps: [mapOf(['mar2|x', '|x'])] }).map(row);
    expect(rows[0]).toContain(",'mar2,x,");
    expect(rows[1]).toContain(',(no name yet),x,');
  });

  test('a map without steps has a row of its own', () => {
    const empty = mapOf([], { noQuestionReason: 'Why' });
    expect(csvRows({ maps: [FULL, empty] }).at(-1)).toEqual({
      map: 'New order',
      'why nothing can go wrong': 'Why',
      'map number': 2,
      missing: 'No steps yet.',
    });
  });

  test('what Excel would change is protected', () => {
    const [values] = csvRows({ maps: [mapOf(['=1+1|mar2'])] });
    expect(row(values)).toContain(",'=1+1,'mar2,");
  });
});

describe('Backup', () => {
  test('comes back as it was, and nothing else does', () => {
    const good = { maps: [FULL], selectedId: 'm1' };
    expect(readBackup(toBackup(good))).toEqual(good);
    // Two with the same id.
    expect(readBackup(toBackup({ ...good, maps: [FULL, FULL] }))).toBeNull();
    // A map of the stakeholder map.
    expect(
      readBackup('{"maps":[{"id":"a","title":"b","people":[]}]}'),
    ).toBeNull();
    expect(readBackup('not json')).toBeNull();
  });

  test('says what it is about', () => {
    expect(backupName(new Date(2026, 0, 5))).toBe(
      'process-maps-backup-2026-01-05.json',
    );
    expect(restoreQuestion(1, 3)).toBe(
      'Replace your map with the 3 in this backup?',
    );
    expect(restoreQuestion(2, 1)).toBe(
      'Replace your 2 maps with the one in this backup?',
    );
  });
});
