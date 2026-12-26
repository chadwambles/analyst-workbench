import { describe, expect, test } from 'vitest';
import { createItem, isSavedWork, newRow } from '../../lib/sheet/work.js';
import { guessColumns, itemsFrom, unclearDate } from './columns.js';
import { ageOf, dayOf } from './dates.js';
import { findingsOf, foundWords, linesOf } from './findings.js';
import { listPlain, listText } from './list.js';
import { counts, nextStep, sheet, STATUS, withFile } from './logic.js';

const WHY = 'Queues are long';
const REASON = 'The new building opens in July';
// Nothing is found about these two.
const VISIT = { title: 'Move a visit', why: WHY };
const PAY = { title: 'Pay by card', why: WHY };
// Ages on 2027-06-01. For 45: 13 days left in April, 31 in May and 1 in June.
const DAYS_14 = '2027-05-18';
const DAYS_15 = '2027-05-17';
const DAYS_45 = '2027-04-17';
// 28 days left in December, then 31 + 28 + 31 + 30 + 31 + 1 = 152.
const DAYS_180 = '2026-12-03';
const DAYS_181 = '2026-12-02';
// 365 days before is 2026-06-01, and 35 more is April 27.
const DAYS_400 = '2026-04-27';

// The ids of the items are a1, a2.
const backlogOf = (rows, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-06-01T09:00:00.000Z'),
  title: 'Clinic website',
  on: '2027-06-01',
  ...fields,
  items: rows.map((row, index) => newRow(sheet, 'items', `a${index + 1}`, row)),
});
const statusOf = (rows, fields) => sheet.status(backlogOf(rows, fields));
// What is found about the last of these items.
const kindsOf = (rows, fields) =>
  (findingsOf(backlogOf(rows, fields)).get(`a${rows.length}`) ?? []).map(
    ({ kind }) => kind,
  );
const linesOfLast = (rows) => linesOf(backlogOf(rows), `a${rows.length}`);
const linesIn = (text) => text.split('\n').filter((line) => line !== '');

test('the sheet has the names, limits and first values of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'backlogs',
    item: 'backlog',
    items: 'backlogs',
    untitled: 'Untitled backlog',
    column: 'backlog',
    ready: 'Ready',
    fields: {
      on: { name: 'checked on', limit: 40 },
      old: { name: 'old after', limit: 6 },
      long: { name: 'too long after', limit: 6 },
      big: { name: 'too big above', limit: 6 },
      file: { name: 'read from', limit: 200 },
    },
    tables: {
      items: {
        item: 'item',
        items: 'items',
        limit: 300,
        parts: {
          title: { name: 'title', limit: 200 },
          number: { name: 'number', limit: 40 },
          size: { name: 'size', limit: 20 },
          why: { name: 'why it matters', limit: 200 },
          created: { name: 'created', limit: 40 },
          started: { name: 'started', limit: 40 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['items']);
  expect(createItem(sheet, 'a', '')).toMatchObject({
    on: '',
    old: '180',
    long: '14',
    big: '8',
    file: '',
  });
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add your backlog',
      'Check the limits',
      'Name every item',
      'Fix a date',
      'Say when you checked',
      'Look at a duplicate',
      'Ask what is in the way',
      'Split a big item',
      'Look at an old item',
      'Say what has to change',
      'Say why it matters',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('a backlog without items asks for its file', () => {
    expect(statusOf([])).toBe('Add your backlog');
    expect(statusOf([], { old: '' })).toBe('Add your backlog');
    expect(nextStep(backlogOf([]))).toEqual({
      message:
        'Where is your backlog? Open its CSV, or add items below. It stays on this device.',
      action: 'Open a CSV file',
      goTo: { press: 'Open a CSV file' },
    });
  });

  test.each([
    [
      { old: '0', long: '0', big: '0' },
      'Check the limits',
      'When is an item old? Use a whole number of days from 1 to 3,650, such as 180.',
      'Go to "Old after"',
      'old',
    ],
    [
      { long: '0', big: '0' },
      'Check the limits',
      'When has an item been in progress too long? Use a whole number of days from 1 to 3,650, such as 14.',
      'Go to "Too long after"',
      'long',
    ],
    [
      { big: '0' },
      'Check the limits',
      'When is an item too big? Use a number from 0.5 to 1,000, such as 8.',
      'Go to "Too big above"',
      'big',
    ],
    [
      { on: ' ' },
      'Say when you checked',
      "What's today's date? The tool needs it to work out how old each item is.",
      'Go to "Checked on"',
      'on',
    ],
  ])('with %j it is "%s"', (fields, status, message, action, part) => {
    const backlog = backlogOf([{ ...PAY, created: DAYS_14 }], fields);
    expect(sheet.status(backlog)).toBe(status);
    expect(nextStep(backlog)).toEqual({ message, action, goTo: { part } });
  });

  const KEEP = `If it should stay as it is, say why under "Keep it because".`;
  test.each([
    [
      'AC-21',
      { title: '  ' },
      'Name every item',
      'Item 2 has no title. What has to be done?',
      'title',
    ],
    [
      'AC-21',
      { created: 'last spring' },
      'Fix a date',
      '"last spring" is not a date. When was "Pay by card" created? Use a date such as 2027-03-14, or leave it empty.',
      'created',
    ],
    [
      'AC-21',
      { started: 'last spring' },
      'Fix a date',
      '"last spring" is not a date. When was "Pay by card" started? Use a date such as 2027-03-14, or leave it empty.',
      'started',
    ],
    [
      'AC-23',
      { title: 'moves the visits' },
      'Look at a duplicate',
      `Item 2, "moves the visits", looks the same as item 1, "Move a visit". Merge them, or close one. ${KEEP}`,
      'title',
    ],
    [
      'AC-24',
      { started: DAYS_45 },
      'Ask what is in the way',
      `Item 2, "Pay by card", has been in progress for 45 days. What is in the way? ${KEEP}`,
      'started',
    ],
    [
      'AC-25',
      { size: '21' },
      'Split a big item',
      `Item 2, "Pay by card", has a size of 21. What is the smallest part that is worth having? ${KEEP}`,
      'size',
    ],
    [
      'AC-26',
      { created: DAYS_400 },
      'Look at an old item',
      `Item 2, "Pay by card", has been waiting for 400 days. Would anyone miss it if you closed it? ${KEEP}`,
      'created',
    ],
    [
      'AC-27',
      { title: 'Improve payments' },
      'Say what has to change',
      `Item 2, "Improve payments", says "Improve", which can mean anything. What has to change, and for whom? ${KEEP}`,
      'title',
    ],
    [
      'AC-27',
      { title: 'Payments' },
      'Say what has to change',
      `Item 2, "Payments", is a very short title. What has to change, and for whom? ${KEEP}`,
      'title',
    ],
    [
      'AC-29',
      { why: '  ' },
      'Say why it matters',
      'Item 2, "Pay by card", doesn\'t say why it matters. Who needs it, and what for? If nobody knows, close it.',
      'why',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const backlog = backlogOf([VISIT, { ...PAY, ...parts }]);
    expect(sheet.status(backlog)).toBe(status);
    expect(nextStep(backlog)).toEqual({
      message,
      action: 'Go to item 2',
      goTo: { row: 'a2', part },
    });
  });

  test('AC-35: with nothing to say it is ready', () => {
    expect(statusOf([VISIT, PAY])).toBe('Ready');
    expect(nextStep(backlogOf([VISIT, PAY]))).toBeNull();
    // Without dates, it doesn't matter when you checked.
    expect(statusOf([PAY], { on: '' })).toBe('Ready');
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      { title: 'Print the invoice' },
      { title: 'Improve payments', why: WHY },
      { title: 'Text a reminder', why: WHY, created: DAYS_400 },
      { ...PAY, size: '21' },
      { title: 'Book a room', why: WHY, started: DAYS_45 },
      { title: 'Print the invoices', why: WHY },
      { ...VISIT, created: 'last spring' },
      { why: WHY },
    ];
    // Each time the last one is taken out, until one is left.
    expect(
      rows.map((_, taken) => statusOf(rows.slice(0, rows.length - taken))),
    ).toEqual([
      'Name every item',
      'Fix a date',
      'Look at a duplicate',
      'Ask what is in the way',
      'Split a big item',
      'Look at an old item',
      'Say what has to change',
      'Say why it matters',
    ]);
    expect(statusOf(rows, { long: '' })).toBe('Check the limits');
    expect(statusOf(rows.slice(0, 7), { on: '' })).toBe('Fix a date');
    expect(statusOf(rows.slice(0, 6), { on: '' })).toBe('Say when you checked');
  });

  test('within a status, the first item with the problem counts', () => {
    const big = { size: '21' };
    expect(
      nextStep(backlogOf([VISIT, { ...PAY, ...big }, { ...VISIT, ...big }]))
        .goTo,
    ).toEqual({ row: 'a3', part: 'title' });
    expect(
      nextStep(
        backlogOf([
          VISIT,
          { ...PAY, ...big },
          { title: 'Book a room', why: WHY, ...big },
        ]),
      ).goTo,
    ).toEqual({ row: 'a2', part: 'size' });
  });

  test('AC-30: a reason closes all that was found about an item', () => {
    const all = { title: 'moves the visits', size: '21', started: DAYS_45 };
    expect(statusOf([VISIT, { ...all, keep: ' ' }])).toBe(
      'Look at a duplicate',
    );
    expect(statusOf([VISIT, { ...all, keep: REASON }])).toBe('Ready');
    // But not a title or a date that is missing.
    expect(statusOf([{ keep: REASON }])).toBe('Name every item');
    expect(statusOf([{ ...PAY, created: 'soon', keep: REASON }])).toBe(
      'Fix a date',
    );
  });
});

describe('AC-19: the limits', () => {
  const isGood = (fields) => statusOf([PAY], fields) === 'Ready';
  test.each(['1', '14', '3650'])('%j days is fine', (days) => {
    expect(isGood({ old: days })).toBe(true);
    expect(isGood({ long: days })).toBe(true);
  });
  test.each(['', '  ', '0', '-1', '3651', '1.5', 'soon'])(
    '%j days is not',
    (days) => {
      expect(isGood({ old: days })).toBe(false);
      expect(isGood({ long: days })).toBe(false);
    },
  );
  test.each([
    ['0.5', true],
    ['8', true],
    ['1000', true],
    ['', false],
    ['0', false],
    ['0.4', false],
    ['-8', false],
    ['1001', false],
    ['soon', false],
  ])('a size of %j as the limit: %s', (big, good) => {
    expect(isGood({ big })).toBe(good);
  });
});

describe('R4: counts', () => {
  test.each([
    ['nothing', [], {}, ['0 items', '0 need a look']],
    ['one', [PAY], {}, ['1 item', '0 need a look']],
    [
      'an item with two things found counts once',
      [{ ...PAY, size: '21', why: '' }],
      {},
      ['1 item', '1 needs a look'],
    ],
    [
      'no title, and a bad date, also with a reason',
      [{ why: WHY }, { ...PAY, created: 'soon', keep: REASON }],
      {},
      ['2 items', '2 need a look'],
    ],
    [
      'a duplicate with a reason',
      [PAY, { ...PAY, keep: REASON }],
      {},
      ['2 items', '0 need a look'],
    ],
    [
      'when you checked is not about an item',
      [{ ...PAY, created: DAYS_400 }],
      { on: '' },
      ['1 item', '0 need a look'],
    ],
  ])('%s', (_, rows, fields, words) => {
    expect(
      counts(backlogOf(rows, fields)).map(
        ({ count, words: one }) => `${count} ${one}`,
      ),
    ).toEqual(words);
  });
});

describe('R8: dates', () => {
  test.each([
    ['2027-03-14', '2027-03-14'],
    ['2027-03-14 09:30', '2027-03-14'],
    ['2027-03-14T09:30:00', '2027-03-14'],
    ['3/14/2027', '2027-03-14'],
    ['14-Mar-2027', '2027-03-14'],
    ['March 14, 2027', '2027-03-14'],
    // It can be read two ways, so the month comes first.
    ['3/4/2027', '2027-03-04'],
    ['25/3/2027', '2027-03-25'],
    ['3/14/27', '2027-03-14'],
    ['14-Mar-27', '2027-03-14'],
    ['3/14/69', '2069-03-14'],
    ['3/14/70', '1970-03-14'],
    ['2028-02-29', '2028-02-29'],
    ['2027-02-29', null],
    ['2027-02-30', null],
    ['2027-13-01', null],
    ['13/14/2027', null],
    ['last spring', null],
    ['March 2027', null],
    ['2027', null],
    ['45', null],
    ['', null],
    ['  ', null],
  ])('%j is %j', (text, day) => {
    expect(dayOf(text)).toBe(day);
  });

  test.each([
    ['2027-06-01', '2027-06-01', 0],
    ['2027-05-31', '2027-06-01', 1],
    [DAYS_45, '2027-06-01', 45],
    [DAYS_180, '2027-06-01', 180],
    // From the example in the spec: 21 + 30 + 31 + 30 + 31 + 152.
    ['2026-08-10', '2027-06-01', 295],
    ['4/27/2026', 'June 1, 2027', 400],
    // Over 29 February.
    ['2028-02-28', '2028-03-01', 2],
    ['2027-02-28', '2027-03-01', 1],
    ['2027-06-02', '2027-06-01', null],
    ['last spring', '2027-06-01', null],
    ['2027-05-31', '', null],
  ])('from %j to %j is %j days', (text, on, days) => {
    expect(ageOf(text, on)).toBe(days);
  });
});

describe('R9: duplicates', () => {
  test.each([
    ['Pay by card', 'pay by cards'],
    ['Pay by card', 'Card: pay, by!'],
    ['Open the caf\u00e9 menu', 'open the CAFE menu'],
    ['Open the caf\u00e9 menu', 'Open the cafe\u0301 menu'],
    // 4 of 5 words.
    ['Send patients email reminders', 'Send patients weekly email reminders'],
    // Only small words or marks.
    ['To be', 'TO  be'],
    ['???', '? ? ?'],
  ])('%j and %j are the same', (one, two) => {
    expect(kindsOf([{ title: one }, { title: two }])).toContain('double');
    expect(kindsOf([{ title: two }, { title: one }])).toContain('double');
  });

  test.each([
    ['Pay by card', 'Paying by card, please'],
    // "By" is not one of the small words.
    ['Pay by card', 'Pay card'],
    // Another word in its place, and 4 of 6.
    ['Allow import from Excel files', 'Allow export from Excel files'],
    ['Send patients email reminders', 'Send patients text reminders'],
    ['Send patients email reminders', 'Send doctors text reminders'],
    [
      'Send patients email reminders',
      'Send patients weekly email reminders automatically',
    ],
    // One of them has only three different words.
    ['Send patients email reminders', 'Send email reminders'],
    ['Send patients email reminders', 'Send email reminders, send'],
    ['To be', 'To do'],
    ['To be', 'Be to'],
    ['???', '!!!'],
  ])('%j and %j are not', (one, two) => {
    expect(kindsOf([{ title: one }, { title: two }])).not.toContain('double');
    expect(kindsOf([{ title: two }, { title: one }])).not.toContain('double');
  });

  test.each(
    'a an the of to for in on at with and or as i we want can be is so that my our'
      .split(' ')
      .map((word) => [word]),
  )('"%s" does not count', (word) => {
    expect(
      kindsOf([{ title: 'Pay card' }, { title: `Pay ${word} card` }]),
    ).toContain('double');
  });

  test.each([['by'], ['from'], ['you'], ['not']])('"%s" does', (word) => {
    expect(
      kindsOf([{ title: 'Pay card' }, { title: `Pay ${word} card` }]),
    ).not.toContain('double');
  });

  test('only the later one is flagged, with the first it looks like', () => {
    const rows = [VISIT, { ...PAY, keep: REASON }, PAY, PAY];
    const found = findingsOf(backlogOf(rows));
    expect([...found.keys()]).toEqual(['a3', 'a4']);
    expect(linesOfLast(rows)).toEqual([
      'It looks the same as item 2, "Pay by card". Merge them, or close one.',
    ]);
  });
});

describe('R10: old, too long and too big', () => {
  test.each([
    ['180 days is fine', { created: DAYS_180 }, []],
    ['181 days is old', { created: DAYS_181 }, ['old']],
    [
      'an item in progress is not old',
      { created: DAYS_400, started: DAYS_14 },
      [],
    ],
    ['14 days in progress is fine', { started: DAYS_14 }, []],
    ['15 days is too long', { started: DAYS_15 }, ['stuck']],
    [
      'in progress too long, and not old',
      { created: DAYS_400, started: DAYS_45 },
      ['stuck'],
    ],
    [
      'only spaces is not started',
      { created: DAYS_181, started: ' ' },
      ['old'],
    ],
    [
      'a day after "Checked on" has no age',
      { created: '2027-06-02', started: '2028-06-02' },
      [],
    ],
  ])('%s', (_, parts, kinds) => {
    expect(kindsOf([{ ...PAY, ...parts }])).toEqual(kinds);
  });

  test.each(['8.5', '9', '21', 'XL', 'xl', 'XXL', 'xxxl'])(
    'AC-25: %j is too big',
    (size) => {
      expect(kindsOf([{ ...PAY, size }])).toEqual(['big']);
    },
  );
  test.each(['', '0', '3', '8', '8.0', 'M', 'L', 'XXXXL', 'huge', '-21'])(
    'AC-25: %j is not',
    (size) => {
      expect(kindsOf([{ ...PAY, size }])).toEqual([]);
    },
  );

  test('the limits of the visitor count', () => {
    const old = { ...PAY, created: DAYS_45 };
    expect(kindsOf([old], { old: '45' })).toEqual([]);
    expect(kindsOf([old], { old: '44' })).toEqual(['old']);
    const stuck = { ...PAY, started: DAYS_45 };
    expect(kindsOf([stuck], { long: '45' })).toEqual([]);
    expect(kindsOf([stuck], { long: '44' })).toEqual(['stuck']);
    expect(kindsOf([{ ...PAY, size: '1' }], { big: '0.5' })).toEqual(['big']);
  });

  test('nothing is found with a limit that is not good', () => {
    const stuck = { ...PAY, started: DAYS_45, size: '21' };
    const old = { ...PAY, created: DAYS_400 };
    expect(kindsOf([stuck], { long: '0' })).toEqual(['big']);
    expect(kindsOf([stuck], { big: 'soon' })).toEqual(['stuck']);
    expect(kindsOf([stuck], { on: '' })).toEqual(['big']);
    expect(kindsOf([old], { old: '' })).toEqual([]);
    expect(kindsOf([old], { on: 'today' })).toEqual([]);
  });
});

describe('R11: vague titles', () => {
  const vagueLine = (word) =>
    `"${word}" can mean anything. What has to change, and for whom?`;
  const SHORT = 'The title is very short. What has to change, and for whom?';
  const linesFor = (title) => linesOfLast([{ title, why: WHY }]);

  test.each(
    [
      'improve|improvement|improvements|enhance|enhancement|enhancements',
      'look into|investigate|misc|miscellaneous|stuff|things|tweak|tweaks|tbd',
      // From each group of the requirement checker.
      'quickly|as soon as possible|often|easy|user-friendly|robust|several|appropriate',
    ]
      .join('|')
      .split('|')
      .map((word) => [word]),
  )('"%s" is vague', (word) => {
    expect(linesFor(`The ${word} for payments`)).toEqual([vagueLine(word)]);
  });

  test.each([
    ['Improve payments', 'Improve'],
    ['MISC work on payments', 'MISC'],
    ['Tweak the simple form', 'Tweak'],
    ['Make the total clear', 'clear'],
    ['Make the page fast', 'fast'],
    // Only the first word can say what to do.
    ['Clear the easy tasks', 'easy'],
    ['Clearly mark the exit', 'Clearly'],
  ])('%j is vague because of "%s"', (title, word) => {
    expect(linesFor(title)).toEqual([vagueLine(word)]);
  });

  test.each([
    ['Clear the shopping cart'],
    ['Secure the login page'],
    ['Slow down the carousel'],
    ['Fast checkout for guests'],
    ['Improve the load time to 2 seconds'],
    // Close to a word, and not in the list.
    ['Improving the invoice page'],
    ['Fasten the seat belt'],
    ['Thing list for Monday'],
    ['Pay by card'],
    ['\u652F\u6255\u3044\u65B9\u6CD5\u3092\u5909\u66F4\u3059\u308B'],
  ])('AC-28: %j is not vague', (title) => {
    expect(linesFor(title)).toEqual([]);
  });

  test.each([['Payments'], ['Pay online'], ['Clear cart'], ['Payments 2']])(
    '%j is very short',
    (title) => {
      expect(linesFor(title)).toEqual([SHORT]);
    },
  );
});

describe('R12: no reason why', () => {
  test.each([
    ['Pay by card so that queues get shorter', []],
    ['Pay by card because queues are long', []],
    ['Pay by card in order to save time', []],
    ['Pay by card so queues get shorter', ['noWhy']],
    ['Pay by card in this order', ['noWhy']],
  ])('%j', (title, kinds) => {
    expect(kindsOf([{ title }])).toEqual(kinds);
    expect(kindsOf([{ title, why: '  ' }])).toEqual(kinds);
    expect(kindsOf([{ title, why: WHY }])).toEqual([]);
  });
});

describe('R14: what was found', () => {
  const FIRST = { title: 'Improve payments', why: WHY, keep: REASON };

  test('AC-31: a line and a word for each, in the order of the statuses', () => {
    const rows = [
      FIRST,
      { title: 'improve payment', started: DAYS_45, size: '21' },
    ];
    const backlog = backlogOf(rows);
    expect(kindsOf(rows)).toEqual(['double', 'stuck', 'big', 'vague', 'noWhy']);
    expect(linesOfLast(rows)).toEqual([
      'It looks the same as item 1, "Improve payments". Merge them, or close one.',
      'It has been in progress for 45 days. What is in the way?',
      'Its size is 21. What is the smallest part that is worth having?',
      '"improve" can mean anything. What has to change, and for whom?',
      "It doesn't say why it matters. Who needs it, and what for? If nobody knows, close it.",
    ]);
    expect(foundWords(backlog, backlog.items[1])).toBe(
      'Duplicate of item 1; In progress for 45 days; Size 21; Vague: "improve"; No reason',
    );
  });

  test('an old item with a very short title, also with a reason', () => {
    for (const keep of ['', REASON]) {
      const rows = [{ title: 'Payments', created: DAYS_400, keep }];
      const backlog = backlogOf(rows);
      expect(linesOfLast(rows)).toEqual([
        'It has been waiting for 400 days. Would anyone miss it if you closed it?',
        'The title is very short. What has to change, and for whom?',
        "It doesn't say why it matters. Who needs it, and what for? If nobody knows, close it.",
      ]);
      expect(foundWords(backlog, backlog.items[0])).toBe(
        'Waiting for 400 days; Very short title; No reason',
      );
    }
  });

  test('an item with nothing found is not in it', () => {
    const backlog = backlogOf([PAY]);
    expect(findingsOf(backlog).size).toBe(0);
    expect(linesOf(backlog, 'a1')).toEqual([]);
    expect(foundWords(backlog, backlog.items[0])).toBe('');
  });
});

describe('R15: the cleanup list', () => {
  const backlog = backlogOf([
    // Too big as well, and only under the first heading that fits.
    { ...PAY, number: 'ABC-12', started: DAYS_45, size: '21' },
    { title: 'Pay by cards', why: WHY },
    { title: 'Book a room', why: WHY, size: '21' },
    { title: 'Text a reminder', why: WHY, created: DAYS_400 },
    { title: 'We improve payments', why: WHY },
    { title: 'Payments', why: WHY },
    VISIT,
    { title: 'Print the invoice', keep: REASON },
  ]);

  test('AC-33, AC-34: each item is there once, under the first heading that fits', () => {
    expect(linesIn(listText(backlog))).toEqual([
      '# Clinic website',
      '6 of 8 items to talk about.',
      '## Merge, or close one',
      '- Pay by cards: the same as ABC-12, Pay by card.',
      '## Ask what is in the way',
      '- ABC-12, Pay by card: in progress for 45 days.',
      '## Split into smaller items',
      '- Book a room: size 21.',
      '## Close, or say why not',
      '- Text a reminder: waiting for 400 days.',
      '## Say what has to change',
      '- We improve payments: says "improve".',
      '- Payments: a very short title.',
    ]);
  });

  test('AC-34: as plain text it has no marks', () => {
    // A dash in front of an item is not in the spec, so it doesn't count.
    expect(
      linesIn(listPlain(backlog)).map((line) => line.replace(/^- /, '')),
    ).toEqual([
      'Clinic website',
      '6 of 8 items to talk about.',
      'Merge, or close one',
      'Pay by cards: the same as ABC-12, Pay by card.',
      'Ask what is in the way',
      'ABC-12, Pay by card: in progress for 45 days.',
      'Split into smaller items',
      'Book a room: size 21.',
      'Close, or say why not',
      'Text a reminder: waiting for 400 days.',
      'Say what has to change',
      'We improve payments: says "improve".',
      'Payments: a very short title.',
    ]);
  });

  test('without a reason why, there is only the title', () => {
    const lines = linesIn(
      listText(backlogOf([PAY, { title: 'Print the invoice' }])),
    );
    expect(lines.at(-2)).toBe('## Say why it matters');
    // The spec doesn't say if there is a period.
    expect(lines.at(-1)).toMatch(/^- Print the invoice\.?$/);
  });

  test.each([
    ['no items', []],
    ['nothing found', [PAY]],
    ['only items with a reason', [{ title: 'Payments', keep: REASON }]],
  ])('with %s there is no list', (_, rows) => {
    expect(listText(backlogOf(rows))).toBe('');
    expect(listPlain(backlogOf(rows))).toBe('');
  });
});

describe('R13: which column is which', () => {
  const NONE = {
    title: null,
    number: null,
    size: null,
    why: null,
    created: null,
    started: null,
    state: null,
  };

  test('AC-11: the headings of a common tool are known', () => {
    expect(
      guessColumns([
        'Summary',
        'Issue key',
        'Story Points',
        'Description',
        'Created',
        'Status',
      ]),
    ).toEqual({
      title: 0,
      number: 1,
      size: 2,
      why: 3,
      created: 4,
      started: null,
      state: 5,
    });
  });

  test.each(
    Object.entries({
      title:
        'title, summary, name, card name, issue name, subject, user story, story, item, task, work item, issue',
      number:
        'issue key, key, id, issue id, card id, number, ticket, no, reference',
      size: 'story points, story point estimate, points, estimate, size, effort, t-shirt size',
      why: 'why, why it matters, reason, so that, benefit, business value, value, goal, description, card description, body, notes, details',
      created:
        'created, created date, created at, created on, date created, creation date, opened, opened at, added',
      started:
        'started, start date, started at, started on, activated date, in progress since',
      state: 'state, status, status category, list name, list, stage, column',
    }).flatMap(([part, words]) =>
      words.split(', ').map((word) => [word, part]),
    ),
  )('"%s" is for %s', (word, part) => {
    expect(guessColumns(['Color', word.toUpperCase()])).toEqual({
      ...NONE,
      [part]: 1,
    });
  });

  test.each([
    ['Custom field (Story Points)', { size: 0 }],
    ['Title:', { title: 0 }],
    ['Color', {}],
    ['Subtitle', {}],
    ['', {}],
  ])('%j', (heading, known) => {
    expect(guessColumns([heading])).toEqual({ ...NONE, ...known });
  });
});

describe('R13: a date that can be read two ways', () => {
  const ask = (...dates) =>
    unclearDate(
      dates.map((date) => ({ cells: ['Pay by card', date] })),
      [1],
    );

  test('AC-15: the first one is asked about', () => {
    expect(ask('', 'soon', '3/4/2027', '5/6/2027')).toBe('3/4/2027');
  });
  test.each([
    ['one with the day in the middle', ['3/4/2027', '3/14/2027']],
    ['one with the day in front', ['25/3/2027', '3/4/2027']],
    ['the day and the month are the same', ['4/4/2027']],
    ['the month is a word', ['4-Mar-2027']],
    ['the year is in front', ['2027-03-04']],
    ['no date', ['soon', '']],
  ])('nothing to ask with %s', (_, dates) => {
    expect(ask(...dates)).toBeNull();
  });
  test('only the chosen columns count', () => {
    const rows = [{ cells: ['3/4/2027', '3/14/2027'] }];
    expect(unclearDate(rows, [])).toBeNull();
    expect(unclearDate(rows, [1])).toBeNull();
  });
});

describe('R13: the items of a file', () => {
  const CHOSEN = {
    title: 0,
    number: 1,
    size: 2,
    why: 3,
    created: 4,
    started: 5,
    state: 6,
  };
  const ONLY_TITLE = {
    ...Object.fromEntries(Object.keys(CHOSEN).map((part) => [part, null])),
    title: 0,
  };
  const rowsOf = (...rows) => rows.map((cells) => ({ cells }));
  const titled = (number) =>
    Array.from({ length: number }, (_, index) => ({ cells: [`Row ${index}`] }));

  test('AC-11: the chosen columns become the parts', () => {
    const read = itemsFrom(
      rowsOf(
        [
          'Pay',
          'WEB-1',
          '5',
          'Queues',
          '3/14/2027',
          '2027-05-24 09:30',
          'Open',
        ],
        ['Book', '', 'XL', '', 'last spring', '', ''],
      ),
      CHOSEN,
      false,
    );
    expect(read).toMatchObject({ finished: 0, total: 2 });
    expect(read.items).toHaveLength(2);
    expect(read.items[0]).toMatchObject({
      title: 'Pay',
      number: 'WEB-1',
      size: '5',
      why: 'Queues',
      created: '2027-03-14',
      started: '2027-05-24',
    });
    // One that can't be read stays as it is.
    expect(read.items[1]).toMatchObject({
      title: 'Book',
      size: 'XL',
      created: 'last spring',
    });
  });

  test.each([
    [false, '2027-03-04'],
    [true, '2027-04-03'],
  ])('AC-15: with the day first: %s, 3/4/2027 is %s', (isDayFirst, day) => {
    const { items } = itemsFrom(
      rowsOf(['Pay', '3/4/2027']),
      { ...ONLY_TITLE, created: 1 },
      isDayFirst,
    );
    expect(items[0].created).toBe(day);
  });

  const withState = (state) =>
    itemsFrom(
      rowsOf(['Pay', state], ['Book', 'Open']),
      { ...ONLY_TITLE, state: 1 },
      false,
    );
  test.each(
    "done|closed|resolved|complete|completed|finished|released|shipped|deployed|removed|archived|rejected|canceled|cancelled|duplicate|won't do|won't fix"
      .split('|')
      .map((state) => [state]),
  )('AC-14: "%s" is finished', (state) => {
    for (const typed of [state, state.toUpperCase()]) {
      const { items, finished, total } = withState(typed);
      expect(items.map(({ title }) => title)).toEqual(['Book']);
      expect({ finished, total }).toEqual({ finished: 1, total: 1 });
    }
  });
  test.each([[''], ['To do'], ['In progress'], ['Not done'], ['Blocked']])(
    'AC-14: %j is not',
    (state) => {
      expect(withState(state)).toMatchObject({ finished: 0, total: 2 });
    },
  );

  test('a row without a title is left out, and is not counted', () => {
    const read = itemsFrom(rowsOf(['Pay'], [' '], ['']), ONLY_TITLE, false);
    expect(read).toMatchObject({ finished: 0, total: 1 });
    expect(read.items).toHaveLength(1);
  });

  test('line breaks become spaces, and long texts are cut', () => {
    const { items } = itemsFrom(
      rowsOf(['Pay\nby card', 'n'.repeat(41), 's'.repeat(21), 'w'.repeat(201)]),
      { ...ONLY_TITLE, number: 1, size: 2, why: 3 },
      false,
    );
    expect(items[0]).toMatchObject({
      title: 'Pay by card',
      number: 'n'.repeat(40),
      size: 's'.repeat(20),
      why: 'w'.repeat(200),
    });
  });

  test('AC-16: 300 items fit, and of 301 the first 300 are kept', () => {
    expect(itemsFrom(titled(300), ONLY_TITLE, false).total).toBe(300);
    const { items, total } = itemsFrom(titled(301), ONLY_TITLE, false);
    expect(total).toBe(301);
    expect(items).toHaveLength(300);
    expect(items.at(-1).title).toBe('Row 299');
  });
});

describe('R13: a backlog with a file', () => {
  const open = (backlog, total, finished, name = 'backlog.csv') => {
    let id = 0;
    const items = Array.from({ length: Math.min(total, 300) }, (_, index) => ({
      title: `Row ${index}`,
    }));
    return withFile(
      backlog,
      name,
      { items, finished, total },
      '2027-06-01',
      () => `new${(id += 1)}`,
    );
  };

  test('AC-11: it gets the items, the day and the name of the file', () => {
    const before = createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z');
    const after = open(before, 2, 0);
    expect(after).toMatchObject({ id: 'mine', on: '2027-06-01', old: '180' });
    // The spec doesn't say if ".csv" is part of the name.
    expect(after.title).toMatch(/^backlog(\.csv)?$/);
    expect(after.items).toEqual([
      newRow(sheet, 'items', 'new1', { title: 'Row 0' }),
      newRow(sheet, 'items', 'new2', { title: 'Row 1' }),
    ]);
    expect(isSavedWork(sheet, { backlogs: [after], selectedId: null })).toBe(
      true,
    );
    expect(before.items).toEqual([]);
  });

  test('a title of the visitor stays', () => {
    expect(open(backlogOf([]), 1, 0).title).toBe('Clinic website');
  });

  test.each([
    [240, 35, 'backlog.csv: 240 items. 35 finished ones were left out.'],
    [240, 0, 'backlog.csv: 240 items.'],
    [1, 1, 'backlog.csv: 1 item. 1 finished one was left out.'],
    [300, 0, 'backlog.csv: 300 items.'],
    [
      412,
      35,
      'backlog.csv: the first 300 of 412 items. 35 finished ones were left out. To check the rest, split the file and open each part in its own backlog.',
    ],
    [
      301,
      0,
      'backlog.csv: the first 300 of 301 items. To check the rest, split the file and open each part in its own backlog.',
    ],
  ])('%i items and %i finished ones', (total, finished, words) => {
    // The page adds "Read from" when it isn't kept with the backlog.
    const { file } = open(backlogOf([]), total, finished);
    expect(file.replace(/^Read from /, '')).toBe(words);
  });
});

test.each([
  ['14/Mar/27 3:45 PM', '2027-03-14'],
  ['14/Mar/2027', '2027-03-14'],
  ['3/14/27 15:45', '2027-03-14'],
  ['3/14/2027, 3:45:10 PM', '2027-03-14'],
  ['2027-03-14T09:15:00.123+0100', '2027-03-14'],
  ['Mar 14, 2027 3:45 PM', '2027-03-14'],
  ['2027-03-14 09:15:00 UTC', '2027-03-14'],
  ['Sat Mar 14 2027 09:15:22 GMT+0000 (GMT)', '2027-03-14'],
  ['14/Foo/27', null],
  ['3:45 PM', null],
])('R8: %j as Jira and others write it', (text, day) => {
  expect(dayOf(text)).toBe(day);
});

test('R10: a size with a decimal comma counts too', () => {
  const sizes = ['13,5', '8,5', '7,5', '1,000', '1,2,3'];
  expect(
    sizes.map((size) => kindsOf([{ ...PAY, size }]).includes('big')),
  ).toEqual([true, true, false, true, false]);
});

test('R13: N/A is no date, and HTML is no reason', () => {
  const chosen = { title: 0, why: 1, created: 2 };
  const rows = [
    ['Pay by card', '<div>People <b>ask</b>&nbsp;for it</div>', 'N/A'],
    ['Print a list', '<div><br></div>', 'soon'],
    ['Send a mail', 'When 3 < 5 and 5 > 3', ''],
  ].map((cells) => ({ cells }));
  const { items } = itemsFrom(rows, chosen, false);
  expect(items.map(({ why }) => why)).toEqual([
    'People ask for it',
    '',
    'When 3 < 5 and 5 > 3',
  ]);
  expect(items.map(({ created }) => created)).toEqual(['', 'soon', '']);
});

describe('spaces and marks around the words', () => {
  test.each([
    ["Don't lose the cart", 'Dont lose the carts'],
    ['Print US labels', 'Print U labels', false],
    ['Print our bus labels', 'Print our bu labels', true],
  ])('%j and %j', (one, two, isSame = true) => {
    expect(kindsOf([{ title: one }, { title: two }]).includes('double')).toBe(
      isSame,
    );
  });

  test.each([
    [' XL ', true],
    ['x12,5', false],
    ['12,50', true],
    ['12 ,5', false],
  ])('a size of %j', (size, isBig) => {
    expect(kindsOf([{ ...PAY, size }]).includes('big')).toBe(isBig);
  });

  test('one day, one item, and texts without the spaces around them', () => {
    expect(linesOfLast([{ ...PAY, size: ' 21 ' }])).toEqual([
      'Its size is 21. What is the smallest part that is worth having?',
    ]);
    const stuck = backlogOf(
      [
        {
          ...PAY,
          number: ' A-1 ',
          title: ' Pay by card ',
          started: '2027-05-30',
        },
      ],
      { long: '1' },
    );
    expect(listText(stuck)).toContain('1 of 1 item to talk about.');
    expect(listText(stuck)).toContain(
      '- A-1, Pay by card: in progress for 2 days.',
    );
    const days = backlogOf([{ ...PAY, title: ' ', size: '99' }]);
    expect(findingsOf(days).size).toBe(0);
  });

  test('a file name with periods keeps all but the last part', () => {
    const read = { items: [], finished: 0, total: 0 };
    const titled = (name) =>
      withFile(
        backlogOf([], { title: sheet.untitled }),
        name,
        read,
        '',
        () => '',
      ).title;
    expect(titled(' my.old.backlog .csv')).toBe('my.old.backlog');
    expect(titled('backlog')).toBe('backlog');
  });
});
