import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { findingsOf, linesOf as foundLines } from './findings.js';
import { listPlain, listText } from './list.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';

const CODE = {
  check: 'Someone else read the code',
  who: 'Reviewer',
  tell: 'Approved in the pull request',
};
const BUILD = { check: 'All tests pass', who: 'Developer' };
const VAGUE = { check: 'It is properly tested', who: 'Tester' };
const STORY = { check: 'SHOP-12 is live', who: 'Tester' };
const NOBODY = { check: 'The help page is new', who: 'Everyone' };
const REASON = 'The law uses this word';

// The ids of the checks are c1, c2.
const listOf = (rows, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Online store team',
  ...fields,
  checks: rows.map((row, index) =>
    newRow(sheet, 'checks', `c${index + 1}`, row),
  ),
});
const statusOf = (rows, fields) => sheet.status(listOf(rows, fields));
const found = (parts) => findingsOf(newRow(sheet, 'checks', 'c1', parts));
const good = (number) => Array(number).fill(BUILD);

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'lists',
    item: 'checklist',
    items: 'checklists',
    untitled: 'Untitled checklist',
    column: 'checklist',
    ready: 'Ready',
    fields: { long: { name: "why it's this long", limit: 200 } },
    tables: {
      checks: {
        item: 'check',
        items: 'checks',
        limit: 50,
        parts: {
          check: { name: 'what has to be true', limit: 200 },
          who: { name: 'who checks it', limit: 80 },
          tell: { name: 'how you can tell', limit: 200 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.fields)).toEqual(['long']);
  expect(Object.keys(sheet.tables)).toEqual(['checks']);
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a check',
      'Write every check',
      'Make it a yes or no',
      'Move it to its story',
      'Say who checks it',
      'Choose one role',
      'Shorten the list',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('a checklist without checks asks for one', () => {
    expect(statusOf([])).toBe('Add a check');
    expect(nextStep(listOf([]))).toEqual({
      message:
        'What has to be true every time, before you call something done? Think about the last piece of work that came back to be fixed.',
      action: 'Add a check',
      goTo: 'checks',
    });
  });

  test.each([
    [
      'AC-11',
      { ...CODE, check: '' },
      'Write every check',
      'Check 2 has no text. What has to be true?',
      'check',
    ],
    [
      'AC-11',
      { ...CODE, check: '   ', keep: REASON },
      'Write every check',
      'Check 2 has no text. What has to be true?',
      'check',
    ],
    [
      'AC-12',
      VAGUE,
      'Make it a yes or no',
      'Two people can disagree about "properly". What would you both look at? Write it under "How you can tell".',
      'tell',
    ],
    [
      'AC-13',
      { ...VAGUE, tell: 'The report is clear' },
      'Make it a yes or no',
      'Two people can disagree about "clear". What would you both look at? Write it under "How you can tell".',
      'tell',
    ],
    [
      'AC-15',
      STORY,
      'Move it to its story',
      '"SHOP-12" sounds like it\'s about one story. Does this check apply to every piece of work? If not, move it to that story.',
      'check',
    ],
    [
      'AC-18',
      { ...CODE, who: '  ' },
      'Say who checks it',
      'Who checks "Someone else read the code"?',
      'who',
    ],
    [
      'AC-19',
      NOBODY,
      'Choose one role',
      'If it\'s up to "Everyone", often nobody checks. Which one role should check it?',
      'who',
    ],
  ])('%s: with %j it is "%s"', (_, row, status, message, part) => {
    const list = listOf([CODE, row]);
    expect(sheet.status(list)).toBe(status);
    expect(nextStep(list)).toEqual({
      message,
      action: 'Go to check 2',
      goTo: { row: 'c2', part },
    });
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      NOBODY,
      { ...CODE, who: '' },
      STORY,
      VAGUE,
      { ...CODE, check: '' },
    ];
    // Each time the last one is taken out, until one is left.
    expect(
      rows.map((_, taken) => statusOf(rows.slice(0, rows.length - taken))),
    ).toEqual([
      'Write every check',
      'Make it a yes or no',
      'Move it to its story',
      'Say who checks it',
      'Choose one role',
    ]);
  });

  test('the length comes last', () => {
    expect(statusOf([...good(10), NOBODY])).toBe('Choose one role');
  });

  test('within a status, the first check with the problem counts', () => {
    const list = listOf([CODE, { ...BUILD, who: '' }, { ...CODE, who: '' }]);
    expect(nextStep(list).goTo).toEqual({ row: 'c2', part: 'who' });
  });

  test('R7: what is in quotes is cut at 60 characters', () => {
    const messageOf = (length) =>
      nextStep(listOf([{ check: 'a'.repeat(length) }])).message;
    expect(messageOf(60)).toBe(`Who checks "${'a'.repeat(60)}"?`);
    expect(messageOf(61)).toBe(`Who checks "${'a'.repeat(60)}..."?`);
  });

  test('AC-27: a complete checklist is ready, without a callout', () => {
    expect(statusOf([CODE, BUILD])).toBe('Ready');
    expect(nextStep(listOf([CODE, BUILD]))).toBeNull();
  });
});

describe('R8: a check with a yes or no', () => {
  const wordsIn = (check, tell = '') =>
    found({ check, tell, who: 'Tester' }).filter(({ id }) => id === 'vague');

  test.each([
    // One of each group of R11 in specs/requirement-checker.md.
    'quickly',
    'regularly',
    'user-friendly',
    'properly',
    'enough',
    'where needed',
    // All words of its own.
    'well tested',
    'fully tested',
    'well documented',
    'fully documented',
    'clean code',
    'as expected',
    'bug free',
    'bug-free',
    'everyone is happy',
    'complete',
    'completely',
    'thorough',
    'thoroughly',
    'best practices',
  ])('"%s" is found', (word) => {
    expect(wordsIn(`Before a release: ${word}, always`)).toEqual([
      { id: 'vague', word },
    ]);
  });

  test.each(['no bugs', 'no issues', 'no problems'])(
    '"%s" is found at the end, and not with more behind it',
    (word) => {
      expect(wordsIn(`There are ${word}.`)).toEqual([{ id: 'vague', word }]);
      expect(wordsIn(`There are ${word} with priority 1`)).toEqual([]);
    },
  );

  test.each([
    'The scan shows no issues',
    'It opens on small screens',
    'No open SEV-1 tickets',
  ])('"%s" settles a vague word', (tell) => {
    expect(found({ check: 'It is of good quality', tell })).toEqual([]);
  });
  test.each(['-', 'TBD', 'n/a'])('"%s" settles nothing', (tell) => {
    expect(found({ check: 'It is of good quality', tell })).toEqual([
      { id: 'vague', word: 'good quality' },
    ]);
  });

  test.each([
    'The keyboard reaches every button',
    'The source of each field is written down',
    'The focus moves with Tab',
    'It meets SOC-2',
    'It works on small screens',
  ])('"%s" is fine', (check) => {
    expect(found({ check, who: 'Tester' })).toEqual([]);
  });

  test.each(['Everyone on the team', 'All developers'])(
    '"%s" is nobody in particular',
    (who) => {
      expect(found({ check: 'All tests pass', who })).toEqual([
        { id: 'nobody', word: who },
      ]);
    },
  );

  test('"It works" is only found when it is the whole check', () => {
    expect(wordsIn('It works.')).toEqual([{ id: 'vague', word: 'It works' }]);
    expect(wordsIn('It works with the keyboard alone')).toEqual([]);
  });

  test('AC-12: "The code is of good quality" is no yes or no', () => {
    const check = 'The code is of good quality';
    expect(statusOf([{ check, who: 'Reviewer' }])).toBe('Make it a yes or no');
  });

  test.each([
    ['The docs are complete and clear', 'complete'],
    ['The docs are clear and complete', 'clear'],
    ['It is WELL Tested', 'WELL Tested'],
    ['\u{1F680} Good', 'Good'],
    ['=good', 'good'],
  ])('the first one in "%s" is named, as it was typed', (check, word) => {
    expect(wordsIn(check)).toEqual([{ id: 'vague', word }]);
  });

  test.each([
    'Goodwill is booked',
    'The clearance is signed',
    'Nobody found a new bug',
    'Incomplete orders are gone',
    'The bestseller is listed',
    'The Best\u00e4nde file is saved',
    'It worked on a phone',
    'x'.repeat(200),
  ])('AC-14: nothing is found in "%s"', (check) => {
    expect(found({ check, who: 'Tester' })).toEqual([]);
  });

  test.each([
    ['AC-12: where to look settles it', 'The linter has no warnings', []],
    ['spaces settle nothing', '  ', [{ id: 'vague', word: 'properly' }]],
    [
      'AC-13: a word there is named',
      'It looks Good',
      [{ id: 'vague', word: 'Good' }],
    ],
  ])('%s', (_, tell, words) => {
    expect(wordsIn(VAGUE.check, tell)).toEqual(words);
  });

  test('a word under "How you can tell" alone is fine', () => {
    expect(wordsIn('All tests pass', 'The report is clear')).toEqual([]);
  });
});

describe('R9: a check for one story', () => {
  test.each([
    ['SHOP-12 is live', 'SHOP-12'],
    ['Fixes #42', '#42'],
    ['AB-1 is live', 'AB-1'],
    ['A2-1 is live', 'A2-1'],
    ['ABCDEFGHIJ-1 is live', 'ABCDEFGHIJ-1'],
    ['UTF-8 is used in SHOP-12', 'SHOP-12'],
    ['This story is tested', 'This story'],
    ['We closed this ticket', 'this ticket'],
    ['We turned on this feature', 'this feature'],
    ['Nobody sees this bug', 'this bug'],
    ['A tester saw this screen', 'this screen'],
    ['A tester saw this page', 'this page'],
    ['It is live in this sprint', 'this sprint'],
    ['We closed Story 12', 'Story 12'],
    ['We closed ticket 7', 'ticket 7'],
    ['We closed bug 301', 'bug 301'],
    ['The Save button is green', 'The Save button'],
    ['A tester saw the zip code field', 'the zip code field'],
    ['The big red Stop button is gone', 'The big red Stop button'],
    ['The country dropdown is sorted', 'The country dropdown'],
    ['The terms checkbox is off', 'The terms checkbox'],
    ['The orders tab is first', 'The orders tab'],
    ['The Save button is in SHOP-12', 'The Save button'],
    ['SHOP-12 has the Save button', 'SHOP-12'],
  ])('AC-15: "%s" names "%s"', (check, word) => {
    expect(found({ check, who: 'Tester' })).toEqual([{ id: 'story', word }]);
  });

  test.each([
    'As a customer, I can pay by card',
    'As an owner, I want a list of orders',
    'as a customer, I need a receipt',
  ])('AC-15: "%s" is a story', (check) => {
    // The spec does not say how much of it is named.
    expect(found({ check, who: 'Tester' })).toEqual([
      { id: 'story', word: expect.stringMatching(/^as an?/i) },
    ]);
  });

  test.each([
    'Files are saved as UTF-8',
    'It meets WCAG-2',
    'It meets ISO-9001',
    'Files have a SHA-256 code',
    'Files are locked with AES-256',
    'Pages use HTTP-2',
    'Dates follow RFC-3339',
    'It opens in IE-11',
    'Pages use TLS-1',
    'A-1 is printed',
    'ABCDEFGHIJK-1 is printed',
    'shop-12 is live',
    'The story is tested',
    'Every ticket has a label',
    'Every button has a label',
    'The button has a label',
    'A Save button is there',
    'The very big red Stop button is gone',
    'As a rule, two people look',
    'A tester saw it as a customer, and I can too',
  ])('AC-16: "%s" is not about one story', (check) => {
    expect(found({ check, who: 'Tester' })).toEqual([]);
  });
});

describe('R10: who checks it', () => {
  test.each([
    'everyone',
    'everybody',
    'anyone',
    'anybody',
    'someone',
    'somebody',
    'whoever',
    'all',
    'all of us',
    'we',
    'us',
    'the team',
    'team',
    'the whole team',
    'whole team',
    'nobody',
    'no one',
    'none',
    'n/a',
    'TBD',
    '?',
    '-',
  ])('AC-19: "%s" is nobody in particular', (who) => {
    expect(found({ ...BUILD, who })).toEqual([{ id: 'nobody', word: who }]);
  });

  test.each(['Everyone.', ' the TEAM ', 'n/a.'])(
    'AC-19: "%s" is the same',
    (who) => {
      expect(statusOf([{ ...BUILD, who }])).toBe('Choose one role');
    },
  );

  test.each([
    'Two developers',
    'The team lead',
    'Everyone in support',
    'Someone else',
    'Al',
  ])('AC-19: "%s" is fine', (who) => {
    expect(statusOf([{ ...BUILD, who }])).toBe('Ready');
  });
});

describe('a reason', () => {
  const ALL = {
    check: 'SHOP-12 looks as expected',
    who: 'the team',
  };

  test('AC-23: findings are in the order of the rules, also with a reason', () => {
    const all = [
      { id: 'vague', word: 'as expected' },
      { id: 'story', word: 'SHOP-12' },
      { id: 'nobody', word: 'the team' },
    ];
    expect(found(ALL)).toEqual(all);
    expect(found({ ...ALL, keep: REASON })).toEqual(all);
  });

  test.each([
    ['AC-17', VAGUE, 'Make it a yes or no'],
    ['AC-17', STORY, 'Move it to its story'],
    ['AC-17', NOBODY, 'Choose one role'],
    ['AC-23', ALL, 'Make it a yes or no'],
  ])('%s: closes %j, and spaces are no reason', (_, row, status) => {
    expect(statusOf([{ ...row, keep: '  ' }])).toBe(status);
    expect(statusOf([{ ...row, keep: REASON }])).toBe('Ready');
  });

  test('is for its own check only', () => {
    const list = listOf([{ ...VAGUE, keep: REASON }, VAGUE]);
    expect(nextStep(list).goTo).toEqual({ row: 'c2', part: 'tell' });
  });

  test('AC-18: does not stand in for who checks it', () => {
    expect(statusOf([{ ...CODE, who: '', keep: REASON }])).toBe(
      'Say who checks it',
    );
  });
});

describe('R11: the length', () => {
  test('AC-20: 10 checks are fine, and 11 are too many', () => {
    expect(statusOf(good(10))).toBe('Ready');
    expect(statusOf(good(11))).toBe('Shorten the list');
    expect(nextStep(listOf(good(11)))).toEqual({
      message:
        'You have 11 checks. A list of more than 10 tends to get skipped. Which ones can go? Which ones could a computer check? If you need them all, say why under "Why it\'s this long".',
      action: 'Go to "Why it\'s this long"',
      goTo: { part: 'long' },
    });
  });

  test('AC-21: a reason closes it, and spaces are no reason', () => {
    expect(statusOf(good(11), { long: '  ' })).toBe('Shorten the list');
    expect(statusOf(good(50), { long: REASON })).toBe('Ready');
  });

  test('AC-22: with 10 checks the reason does nothing', () => {
    expect(statusOf(good(10), { long: REASON })).toBe('Ready');
  });
});

describe('R4: the counts', () => {
  test.each([
    ['zero is still shown', [], ['0 checks', '0 roles', '0 to change']],
    ['one of each', [CODE], ['1 check', '1 role', '0 to change']],
    [
      'roles are the same in other letters and spaces',
      [CODE, { ...CODE, who: ' reviewer ' }, BUILD],
      ['3 checks', '2 roles', '0 to change'],
    ],
    [
      'nobody in particular is no role, also with a reason',
      [NOBODY, { ...NOBODY, keep: REASON }, { ...CODE, who: '' }],
      ['3 checks', '0 roles', '2 to change'],
    ],
    [
      // Reviewer and Tester. The sixth misses two things, and the last is kept.
      'each check to change counts once',
      [
        CODE,
        { ...CODE, check: '' },
        VAGUE,
        STORY,
        { ...CODE, who: '' },
        { check: 'SHOP-12 is properly tested' },
        NOBODY,
        { ...VAGUE, keep: REASON },
      ],
      ['8 checks', '2 roles', '6 to change'],
    ],
    [
      'the length is not about a check',
      good(11),
      ['11 checks', '1 role', '0 to change'],
    ],
  ])('%s', (_, rows, words) => {
    expect(
      counts(listOf(rows)).map(({ count, words: one }) => `${count} ${one}`),
    ).toEqual(words);
  });
});

describe('R13: the checklist', () => {
  // Empty lines are not in the spec.
  const linesOf = (text) => text.split('\n').filter((line) => line.trim());
  const INTRO = 'Every piece of work has to pass these checks.';
  const ROWS = [CODE, { ...VAGUE, keep: REASON }, { who: 'Tester' }, BUILD];
  const POINTS = [
    'Someone else read the code. Checked by: Reviewer. How you can tell: Approved in the pull request.',
    'It is properly tested. Checked by: Tester.',
    'All tests pass. Checked by: Developer.',
  ];

  test('AC-25, AC-26: each check with text has a box to check', () => {
    expect(linesOf(listText(listOf(ROWS, { long: REASON })))).toEqual([
      // The spec does not say which mark the title has.
      expect.stringMatching(/^(#+ )?Online store team$/),
      INTRO,
      ...POINTS.map((point) => `- [ ] ${point}`),
    ]);
  });

  test('AC-26: as plain text it has no marks', () => {
    expect(linesOf(listPlain(listOf(ROWS, { long: REASON })))).toEqual([
      'Online store team',
      INTRO,
      ...POINTS.map((point) => `- ${point}`),
    ]);
  });

  test.each([
    [{ check: 'All tests pass' }, 'All tests pass.'],
    [
      { check: 'All tests pass', who: ' ', tell: 'The build is green' },
      'All tests pass. How you can tell: The build is green.',
    ],
    [
      { check: 'Is it live?', who: 'Tester.', tell: 'Look at the site!' },
      'Is it live? Checked by: Tester. How you can tell: Look at the site!',
    ],
  ])('AC-25: %j is "%s"', (row, point) => {
    expect(linesOf(listPlain(listOf([row]))).at(-1)).toBe(`- ${point}`);
    expect(linesOf(listText(listOf([row]))).at(-1)).toBe(`- [ ] ${point}`);
  });

  test('there is none while no check has text', () => {
    for (const rows of [[], [{ ...CODE, check: ' ' }]]) {
      expect(listText(listOf(rows))).toBe('');
      expect(listPlain(listOf(rows))).toBe('');
    }
  });
});

const rowOf = (row) => listOf([row]).checks[0];
test('each finding quotes the word and says what is wrong with it', () => {
  expect(foundLines(rowOf(VAGUE))).toEqual([
    '"properly" means something different to everyone.',
  ]);
  expect(foundLines(rowOf(STORY))).toEqual([
    '"SHOP-12" sounds like it\'s about one story.',
  ]);
  expect(foundLines(rowOf({ ...NOBODY, who: ' Everyone ' }))).toEqual([
    '"Everyone" doesn\'t name one role.',
  ]);
  expect(foundLines(rowOf(CODE))).toEqual([]);
  for (const check of ['Works on a small screen', 'Works on large screens']) {
    expect(foundLines(rowOf({ ...CODE, check }))).toEqual([]);
  }
});

test('a "-" inside a check gets no box', () => {
  expect(listText(listOf([{ ...CODE, check: 'Tests - old - pass' }]))).toMatch(
    /\n- \[ \] Tests - old - pass/,
  );
});
