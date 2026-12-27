import { describe, expect, test } from 'vitest';
import { finish } from '../../lib/readCsv.js';
import {
  CAN_MISS,
  linesOf,
  rowsOf,
  sameRowLine,
  whatItIs,
} from './findings.js';
import { nextStep, sheet, STATUS } from './logic.js';
import { maskInSteps, noteProblem, withCheck } from './mask.js';
import { noteText } from './note.js';
import { maskText, planOf, tableOf } from './testPlan.js';

// What the page says about the matches, and what an answer does.

const NAMES = { name: 'customer_name', use: 'mask', found: 'name' };
const FILE = { file: '4 rows, 2 columns.', whyUnique: 'All are staff' };

// A plan and its check. answer(...) gives the plan with these matches answered.
function checked(text, columns, fields) {
  const first = planOf({ ...FILE, ...fields }, columns);
  const result = finish(maskInSteps(first, tableOf(text)));
  // The page knew what the columns look like before anyone gave a reason. Without
  // that, a check asks for the reason again.
  const plan = {
    ...first,
    columns: first.columns.map((column) => ({
      ...column,
      found: result.found[column.name] ?? column.found,
    })),
  };
  return {
    plan,
    result,
    open: withCheck(plan, result),
    answer: (...matches) =>
      withCheck(plan, result, new Set(matches.map(({ id }) => id))),
  };
}
const hiddenOf = (plan) =>
  Object.fromEntries(plan.columns.map(({ name, hidden }) => [name, hidden]));

const LOOK = 'Look at the matches';
const messageFor = (many, name = 'notes') =>
  `In "${name}", ${many} may still show something that you hide. Look at each match. Then mask or remove "${name}", or say that it's a coincidence.`;
const inHeading = (name) =>
  `The heading "${name}" may show something that you hide. Look at the match. Then remove the column, or say that it's a coincidence.`;

describe('R1 and R3: "Look at the matches"', () => {
  test('is a status, in the place of the old one', () => {
    expect(Object.values(STATUS)).toContain(LOOK);
    expect(Object.values(STATUS)).not.toContain(
      'Hide the value in every column',
    );
  });

  test.each([
    ['14', messageFor('14 rows')],
    ['1', messageFor('1 row')],
  ])('with %s rows', (hidden, message) => {
    const plan = planOf({ unique: '3' }, [
      'city',
      { name: 'notes', hidden, why: 'A reason does not help' },
      { name: 'job', hidden: '2' },
    ]);
    expect(sheet.status(plan)).toBe(LOOK);
    expect(nextStep(plan)).toMatchObject({ message, action: LOOK });
  });

  test('a name is cut at 60 characters', () => {
    const messageOf = (length) =>
      nextStep(planOf({}, [{ name: 'x'.repeat(length), hidden: '2' }])).message;
    expect(messageOf(60)).toBe(messageFor('2 rows', 'x'.repeat(60)));
    expect(messageOf(61)).toBe(messageFor('2 rows', `${'x'.repeat(60)}...`));
  });

  test.each([['mask'], ['keep']])(
    'AC-77: with only a heading, of a column with "%s"',
    (use) => {
      const { open } = checked(
        'customer_name,okonkwo_score\nMary Okonkwo,5\nBo Yang,6\n',
        [NAMES, { name: 'okonkwo_score', use, word: 'Score' }],
      );
      expect(sheet.status(open)).toBe(LOOK);
      // The heading of a kept column counts as one of its rows.
      const isMasked = use === 'mask';
      expect(nextStep(open)).toMatchObject({
        message: isMasked
          ? inHeading('okonkwo_score')
          : messageFor('1 row', 'okonkwo_score'),
        action: LOOK,
      });
      expect(linesOf(open, ['customer_name', 'okonkwo_score'])).toContain(
        isMasked
          ? 'The heading "okonkwo_score" may show something that you hide.'
          : 'okonkwo_score: 1 row may still show something that you hide.',
      );
    },
  );

  test('a column that is removed does not count', () => {
    const plan = planOf({}, [{ name: 'notes', use: 'remove', hidden: '2' }]);
    expect(sheet.status(plan)).toBe('Ready');
  });
});

describe('R12a: the answers', () => {
  const TEXT =
    'customer_name,notes\nMary Okonkwo,\nBo Yang,\n,Okonkwo called\n,Okonkwo and Yang\n';
  const COLUMNS = [NAMES, { name: 'notes', why: 'A reason does not help' }];
  const own = checked(TEXT, COLUMNS);
  const find = (text) => own.result.matches.find((one) => one.text === text);

  test('AC-23, AC-64: without one, there is no copy and no note', () => {
    expect(hiddenOf(own.open)).toMatchObject({ notes: '2' });
    expect(sheet.status(own.open)).toBe(LOOK);
    expect(nextStep(own.open).message).toBe(messageFor('2 rows'));
    // AC-80.
    expect(noteText(own.open)).toBe('');
  });

  test('AC-70: a row with another match is still open', () => {
    const some = own.answer(find('Okonkwo'));
    expect(hiddenOf(some)).toMatchObject({ notes: '1' });
    expect(sheet.status(some)).toBe(LOOK);
    // Row 5 has both.
    expect(hiddenOf(own.answer(find('Yang')))).toMatchObject({ notes: '2' });
  });

  test('AC-70: with all of them the plan is Ready, and has a note', () => {
    const all = own.answer(find('Okonkwo'), find('Yang'));
    expect(hiddenOf(all)).toMatchObject({ notes: '0' });
    expect(sheet.status(all)).toBe('Ready');
    expect(nextStep(all)).toBeNull();
    expect(noteText(all)).not.toBe('');
  });

  test('AC-70: an answer can be taken back', () => {
    own.answer(find('Okonkwo'), find('Yang'));
    expect(sheet.status(own.answer(find('Yang')))).toBe(LOOK);
    expect(sheet.status(own.answer())).toBe(LOOK);
  });

  test('an answer to something else changes nothing', () => {
    expect(hiddenOf(own.answer({ id: 'other' }))).toMatchObject({ notes: '2' });
  });

  test('AC-65: one answer is enough for a common word in all its rows', () => {
    const { result, answer } = checked(
      'customer_name,notes\nWill Carter,\nBo Yang,Will do\n,We will\n',
      COLUMNS,
    );
    expect(result.matches).toHaveLength(1);
    expect(sheet.status(answer(...result.matches))).toBe('Ready');
  });

  test('AC-77: the match in a heading can be answered', () => {
    const { result, answer } = checked(
      'customer_name,okonkwo_score\nMary Okonkwo,5\n',
      [NAMES, 'okonkwo_score'],
    );
    expect(sheet.status(answer(...result.matches))).toBe('Ready');
  });

  test.each([
    ['email', 'mary@example.com', 'mary@example.com'],
    ['phone', '555-010-1234', '555-010-1234'],
    ['card', '5555555555554444', '5555555555554444'],
    ['phone', '5550101234', 'tel5550101234'],
  ])(
    'AC-71: an answer to a whole %s does not count: %s',
    (found, hidden, cell) => {
      const { result, open, answer } = checked(
        `thing,other\n${hidden},\n,${cell}\n`,
        [
          { name: 'thing', use: 'mask', found },
          { name: 'other', why: 'Fine' },
        ],
      );
      expect(result.matches).toHaveLength(1);
      const next = answer(...result.matches);
      expect(hiddenOf(next)).toEqual(hiddenOf(open));
      expect(sheet.status(next)).toBe(LOOK);
    },
  );

  test('AC-72: with "Remove", the matches of the column are gone', () => {
    const { result, open } = checked(TEXT, [
      NAMES,
      { name: 'notes', use: 'remove' },
    ]);
    expect(result.matches).toEqual([]);
    expect(sheet.status(open)).toBe('Ready');
  });

  test('AC-74: no match and no id is in the plan', () => {
    const saved = JSON.stringify([
      own.open,
      own.answer(find('Okonkwo')),
      own.answer(find('Okonkwo'), find('Yang')),
    ]);
    expect(saved).not.toMatch(/okonkwo|yang|called/i);
    for (const { id } of own.result.matches) expect(saved).not.toContain(id);
  });

  test('AC-79: the answers count after another check, unless the rows are others', () => {
    const answers = new Set(own.result.matches.map(({ id }) => id));
    const again = (text) => {
      const { plan, result } = checked(text, COLUMNS);
      return sheet.status(withCheck(plan, result, answers));
    };
    expect(again(TEXT)).toBe('Ready');
    expect(again(`${TEXT},Ask Okonkwo\n`)).toBe(LOOK);
    // Okonkwo is now in the same row as the hidden value.
    expect(
      again(TEXT.replace('\n,Okonkwo c', '\nMary Okonkwo,Okonkwo c')),
    ).toBe(LOOK);
  });
});

describe('R12: names in the title, the reasons and the made-up names', () => {
  const COLUMNS = [NAMES, 'city'];
  const { hiddenValues } = maskText(
    'customer_name,city\nMary Okonkwo,x\nWill Lee,x\nMay Quimby,x\n',
    COLUMNS,
  );
  const inTitle = (title) =>
    noteProblem(planOf({ title }, COLUMNS), hiddenValues);
  const END = 'That is something you hide, or part of it.';

  test.each([
    ['Orders of Mary Okonkwo', 'Mary Okonkwo'],
    ['Orders of Okonkwo', 'Okonkwo'],
    ['Files of mokonkwo', 'mokonkwo'],
  ])('AC-78: the title "%s" has "%s" in it', (title, word) => {
    expect(inTitle(title)).toBe(
      `The name of this plan has "${word}" in it. ${END} Give the plan another name.`,
    );
  });

  test.each([
    'Orders for the agency',
    'Orders of May',
    'Will be shared',
    'Orders of Lee',
    'Orders in Maryland',
    'Files of mokonkwoski',
  ])('AC-78: the title "%s" is fine', (title) => {
    expect(inTitle(title)).toBe('');
  });

  test('AC-78: the reason for a column', () => {
    const problem = (why) =>
      noteProblem(planOf({}, [NAMES, { name: 'city', why }]), hiddenValues);
    expect(problem('Okonkwo said so')).toBe(
      `The reason for "city" has "Okonkwo" in it. ${END} Write it without that word.`,
    );
    expect(problem('It is fine until May')).toBe('');
  });

  test('AC-78: the reason for the rows that stand out', () => {
    const problem = (whyUnique) =>
      noteProblem(planOf({ whyUnique }, COLUMNS), hiddenValues);
    expect(problem('Okonkwo said so')).toBe(
      `The reason for the rows that stand out has "Okonkwo" in it. ${END} Write it without that word.`,
    );
    expect(problem('It will be fine')).toBe('');
  });

  test.each(['Mary Okonkwo', 'Okonkwo', 'mokonkwo'])(
    'AC-78: with the made-up name "%s" there is no check',
    (word) => {
      const { problem, rows } = maskText(
        'customer_name,city\nMary Okonkwo,x\n',
        [{ ...NAMES, word }, 'city'],
      );
      expect(problem).toBe(
        'The made-up name for "customer_name" is also a value that you hide. Choose another word.',
      );
      expect(rows).toBeUndefined();
    },
  );

  test('AC-78: a made-up name with a longer word is fine', () => {
    const { problem } = maskText('customer_name,city\nMary Okonkwo,x\n', [
      { ...NAMES, word: 'Maryland' },
      'city',
    ]);
    expect(problem).toBeUndefined();
  });
});

describe('R12a: a match in words', () => {
  test.each([
    ['whole', 'email', "It's a whole email address that you hide."],
    [
      'whole',
      'phone',
      "It's a whole phone number that you hide, or a number written like one.",
    ],
    ['whole', 'card', "It's a whole card number that you hide."],
    ['whole', 'id', "It's a whole ID that you hide."],
    ['whole', 'name', "It's a whole name that you hide."],
    ['whole', 'address', "It's a whole address that you hide."],
    ['whole', '', "It's a whole value that you hide."],
    ['birth', '', "It's a birth date that you hide."],
    ['part', '', "It's part of a name that you hide."],
    [
      'common',
      '',
      "It could be a name that you hide. It's also a short or common word.",
    ],
    [
      'username',
      '',
      'It looks like a username from a name or an email address that you hide.',
    ],
    ['last4', '', "It's the last 4 digits of a number that you hide."],
    ['number', 'id', "It's a number that you hide, with something around it."],
  ])('AC-69: %s "%s"', (kind, value, words) => {
    expect(whatItIs({ kind, value })).toBe(words);
  });

  const at = (rows, sameRows = []) => ({ rows, sameRows, inHeading: false });

  test.each([
    [at([12]), 'Row 12'],
    [at([12, 40]), 'Rows 12 and 40'],
    [at([12, 40, 77]), 'Rows 12, 40 and 77'],
    // The page shows the first 10. This gives all.
    [
      at([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
      'Rows 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 and 12',
    ],
    [{ rows: [], sameRows: [], inHeading: true }, 'The heading'],
  ])('AC-69: its rows, case %#', (match, words) => {
    expect(rowsOf(match)).toBe(words);
  });

  test.each([
    [[], ''],
    [
      [12],
      "In row 12, the value you hide is in the same row. So it's probably no coincidence.",
    ],
    [
      [12, 40],
      "In rows 12 and 40, the value you hide is in the same row. So it's probably no coincidence.",
    ],
  ])('AC-69: in the same row, %j', (sameRows, words) => {
    expect(sameRowLine(at([12, 40, 77], sameRows))).toBe(words);
  });
});

test('AC-76: what the check can miss', () => {
  expect(CAN_MISS).toEqual([
    'Nicknames, initials, and names that are cut off or spelled in another way',
    'Some usernames, such as "rgarcial" for Raj Garcialopez, or one of 3 letters in a sentence',
    'Names inside longer words, such as "Priyas-iPhone" for Priya, and names written without spaces',
    'Numbers of fewer than 5 digits, such as an extension, and numbers inside longer numbers',
    'Part of a number that you hide, such as its first digits or its last 6',
    'The last digits of a number in a sentence, unless a word such as "ending" comes before them',
    "A name next to a number or other text, in a column that doesn't look like names",
    'Parts of an address, such as a street or a name, and an address with other abbreviations',
    'Part of a birth date, and birth dates saved as a plain number or with the month in another language',
    "Dates, unless the heading says that they're birth dates",
    'Part of a hidden email address, such as the website after the "@"',
    'Garbled text, and text that is coded or scrambled',
    'Last names that are also a word for who someone is, such as "Parent" or "Driver"',
    'People who are named only in notes and other typed text',
    'The exact values of a column that you only make less exact',
    "Anyone who isn't in a column you hide",
  ]);
});

describe('R12a: the lines of what the copy still gives away', () => {
  const lines = (columns, ...answered) =>
    linesOf(planOf({ unique: '0' }, columns), [], ...answered);

  test('AC-23: a line for each column with an open match', () => {
    const all = lines([
      { name: ' notes ', alone: '0', hidden: '14' },
      { name: 'job', alone: '0', hidden: '1' },
      { name: 'city', alone: '0', hidden: '0' },
    ]);
    expect(all.filter((line) => line.includes('may'))).toEqual([
      'notes: 14 rows may still show something that you hide.',
      'job: 1 row may still show something that you hide.',
    ]);
  });

  test.each([
    [3, ['You called 3 matches a coincidence.']],
    [1, ['You called 1 match a coincidence.']],
    [0, []],
    [undefined, []],
  ])('AC-70: with %s answers', (answered, words) => {
    const all = lines([{ name: 'city', alone: '0' }], answered);
    expect(all.filter((line) => line.includes('coincidence'))).toEqual(words);
  });

  const missed = (columns) =>
    lines(columns).filter((line) => /(?:is|are) removed and/.test(line));
  const wordsFor = (name) =>
    `"${name}" is removed and wasn't looked for in the other columns. If it has names or numbers in it, choose "Mask" and check the copy. Then you can remove it.`;

  test('AC-82: a line that names each removed column that looks like nothing', () => {
    expect(missed([{ name: 'payee', use: 'remove' }, 'city'])).toEqual([
      wordsFor('payee'),
    ]);
    expect(
      missed([
        { name: 'payee', use: 'remove' },
        'city',
        { name: 'owner', use: 'remove' },
      ]),
    ).toEqual([
      '"payee" and "owner" are removed and weren\'t looked for in the other columns. If one has names or numbers in it, choose "Mask" and check the copy. Then you can remove it.',
    ]);
  });

  test('AC-82: not for one that looks private, is masked or is kept', () => {
    expect(
      missed([
        { name: 'email', use: 'remove', found: 'email' },
        { name: 'payee', use: 'mask' },
        'city',
      ]),
    ).toEqual([]);
  });

  test('AC-82: that column is not looked for', () => {
    const { matches } = maskText('thing,note\nZorba Quimby,Zorba Quimby\n', [
      { name: 'thing', use: 'remove' },
      'note',
    ]);
    expect(matches).toEqual([]);
  });
});
