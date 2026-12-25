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
import { createReadout, CSV_COLUMNS } from './logic.js';
import { factsOf, readoutOf } from './testReadouts.js';

describe('Copy as Markdown', () => {
  test('the whole readout, with both meanings', () => {
    expect(toMarkdown(readoutOf())).toBe(`## Online returns pilot

- **As of:** May 14, 2027
- **Bottom line:** Online returns work in three of five stores
- **Needed from the sponsor:** A decision
- **What exactly:** Decide whether we open in all five stores or in three
- **By when:** May 20

1. **Two of five stores can't scan the new labels.** Kind: Problem. Who gets it: Both. For the sponsor: Returns in two stores take a week longer to pay back. For the team: Test the scanner update in one store first.
2. **Refunds in the other three stores take two days, down from nine.** Kind: Going well. Who gets it: Both. For the sponsor: Fewer customers call about their money. For the team: Keep the new steps as they are.
`);
  });

  test('empty parts are left out, and hidden ones are not', () => {
    const readout = {
      ...createReadout('a', 'now'),
      need: 'nothing',
      needWhat: 'hidden words',
      noProblemReason: 'hidden reason',
      facts: factsOf('A | problem | team | hidden meaning', ''),
    };
    expect(toMarkdown(readout)).toBe(`## Untitled readout

- **Needed from the sponsor:** Nothing right now
- **What exactly:** hidden words
- **Why there is no problem:** hidden reason

1. **A.** Kind: Problem. Who gets it: Team only. For the sponsor: hidden meaning.
2. **(no words yet).** Who gets it: Both.
`);
  });

  test('a readout with only a title says so', () => {
    expect(toMarkdown(createReadout('a', 'now'))).toBe(
      '## Untitled readout\n\nNo facts yet.\n',
    );
  });

  test('a label and a period that were typed have a mark', () => {
    const facts = factsOf('Ask Kind: which. | know');
    expect(toMarkdown(readoutOf({ facts }))).toContain(
      '1. **Ask Kind\\: which\\..** Kind: Worth knowing.',
    );
  });
});

test('the CSV has a row for each fact, and one for a readout without any', () => {
  const csv = toCsv(
    CSV_COLUMNS,
    csvRows({
      readouts: [
        readoutOf({ facts: factsOf('A, "b" | problem | team | | T', '') }),
        { ...createReadout('a', 'now'), title: 'Empty' },
        readoutOf(),
      ],
    }),
  );
  const [heads, ...rows] = csv.replace('\uFEFF', '').split('\r\n');
  expect(heads).toBe(CSV_COLUMNS.map(({ label }) => label).join(','));
  const around = `"'May 14, 2027",Online returns work in three of five stores,A decision,Decide whether we open in all five stores or in three,'May 20,,`;
  expect(rows[0]).toBe(
    `Online returns pilot,"A, ""b""",Problem,Team only,,T,${around},Finish the facts,1`,
  );
  expect(rows[1]).toBe(
    `Online returns pilot,(no words yet),,Both,,,${around},Finish the facts,1`,
  );
  expect(rows[2]).toBe('Empty,,,,,,,,,,,,,No facts yet,2');
  expect(rows[3]).toMatch(/^Online returns pilot,Two of five .*,,,,3$/);
  expect(rows).toHaveLength(6);
});

test('a backup is read back, and nothing else is', () => {
  const data = { readouts: [readoutOf()], selectedId: 'r1' };
  expect(readBackup(toBackup(data))).toEqual(data);
  for (const text of ['no', '{}', '{"cards":[]}', '{"readouts":[{}]}']) {
    expect(readBackup(text)).toBeNull();
  }
  expect(backupName(new Date(2027, 4, 9))).toBe(
    'readouts-backup-2027-05-09.json',
  );
  expect(restoreQuestion(1, 2)).toBe(
    'Replace your readout with the 2 in this backup?',
  );
  expect(restoreQuestion(3, 1)).toBe(
    'Replace your 3 readouts with the one in this backup?',
  );
});

test.each([
  ['one  \n  two', 'one two.'],
  ['one\ntwo', 'one two.'],
  ['  A  ', 'A.'],
  ['a # b - c', 'a # b - c.'],
  ['a  *b*', 'a  \\*b\\*.'],
  ['Really? Yes', 'Really? Yes.'],
  ['Really?', 'Really?'],
  ['(No words yet)', '\\(No words yet).'],
])('%j is written in Markdown as %j', (text, words) => {
  const facts = [{ ...factsOf('')[0], text }];
  expect(toMarkdown(readoutOf({ facts }))).toContain(`\n1. **${words}** Who`);
});

test('a fact that Excel would change is protected in the CSV', () => {
  const readout = {
    ...createReadout('a', 'now'),
    facts: factsOf('14 May', 'true', 'Plain', ''),
  };
  const lines = toCsv(CSV_COLUMNS, csvRows({ readouts: [readout] }));
  const cells = lines.split('\r\n').map((line) => line.split(',')[1]);
  expect(cells.slice(1, 5)).toEqual([
    "'14 May",
    "'true",
    'Plain',
    '(no words yet)',
  ]);
});
