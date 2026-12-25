import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  failedWords,
  privateKind,
  rowsOf,
  twoBugsWords,
  unclearWords,
} from './findings.js';
import { counts, hasPrivate, nextStep, sheet, STATUS } from './logic.js';
import { reportMarkdown, reportPlain } from './report.js';

const CART = 'Put one mug in the cart';
const ORDER = 'Press "Place order"';
const USUAL = 'Log in as usual';
const MAIL = 'Mail sam@shop.com';
const REASON = 'It is a made-up one';
const DONE = {
  happened: 'The page stays white, and the order is not in my list',
  expected: 'The order shows at the top of my list',
  place: 'Checkout, step 2',
  version: 'Version 4.2, iPhone 13, Safari',
  often: 'always',
};

// A report with these steps, complete apart from the fields given. The ids of the
// steps are s1, s2.
const reportOf = (fields = {}, steps = [CART]) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  ...DONE,
  ...fields,
  steps: steps.map((step, index) =>
    newRow(
      sheet,
      'steps',
      `s${index + 1}`,
      typeof step === 'string' ? { text: step } : step,
    ),
  ),
});
const statusOf = (fields, steps) => sheet.status(reportOf(fields, steps));

test('the sheet has the names, limits and choices of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'reports',
    item: 'report',
    items: 'reports',
    untitled: 'Untitled report',
    column: 'report',
    ready: 'Ready',
    fields: {
      happened: { name: 'what happened', limit: 300 },
      expected: { name: 'what you expected', limit: 300 },
      place: { name: 'where', limit: 200 },
      version: { name: 'version and device', limit: 200 },
      often: {
        name: 'how often',
        choices: {
          always: 'Every time',
          sometimes: 'Sometimes',
          once: 'Only once',
        },
      },
      extra: { name: 'anything else', limit: 300 },
      reason: { name: 'why it can stay as it is', limit: 200 },
    },
    tables: {
      steps: {
        item: 'step',
        items: 'steps',
        limit: 50,
        parts: {
          text: { name: 'step', limit: 200 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['steps']);
  expect(createItem(sheet, 'a', '').often).toBe('');
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Take out private details',
      'Add a step',
      'Write every step',
      'Say what happened',
      'Say what you saw',
      'Split the report',
      'Say what you expected',
      'Make every step clear',
      'Say where',
      'Say which version',
      'Say how often',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('a report without steps asks for one', () => {
    expect(statusOf({}, [])).toBe('Add a step');
    expect(nextStep(reportOf({}, []))).toEqual({
      message: 'What did you do first?',
      action: 'Add a step',
      goTo: 'steps',
    });
  });

  test.each([
    ['AC-11', '', 'Write every step', 'Step 2 has no text. What did you do?'],
    [
      'AC-11',
      '   ',
      'Write every step',
      'Step 2 has no text. What did you do?',
    ],
    [
      'AC-12',
      USUAL,
      'Make every step clear',
      'Step 2 says "as usual". What exactly did you do?',
    ],
    [
      'AC-24',
      'Log in, password: blue42',
      'Take out private details',
      'Step 2 has a password in it. Take it out before you send this to anyone.',
    ],
  ])('%s: with the step "%s" it is "%s"', (_, step, status, message) => {
    // The third has the same problem, and the first one counts.
    const report = reportOf({}, [CART, step, step]);
    expect(sheet.status(report)).toBe(status);
    expect(nextStep(report)).toEqual({
      message,
      action: 'Go to step 2',
      goTo: { row: 's2', part: 'text' },
    });
  });

  test.each([
    [
      'AC-15',
      { happened: ' ' },
      'Say what happened',
      'What did you see?',
      'Go to "What happened"',
      'happened',
    ],
    [
      'AC-16',
      // At the start of the text, so the letter case is the same either way.
      { happened: "Doesn't work" },
      'Say what you saw',
      '"Doesn\'t work" can mean many things. What did you see on the screen?',
      'Go to "What happened"',
      'happened',
    ],
    [
      'AC-18',
      { happened: 'The page is blank for a minute. The logo is also gone.' },
      'Split the report',
      '"What happened" says "also". If that is another bug, write a report for each.',
      'Go to "What happened"',
      'happened',
    ],
    [
      'AC-20',
      { expected: ' ' },
      'Say what you expected',
      'What did you expect to see?',
      'Go to "What you expected"',
      'expected',
    ],
    [
      'AC-20',
      { happened: 'The page stays white', expected: ' the PAGE  stays white ' },
      'Say what you expected',
      'What you expected is the same as what happened. What should have been different?',
      'Go to "What you expected"',
      'expected',
    ],
    [
      'AC-21',
      { place: ' ' },
      'Say where',
      'Which page or screen were you on?',
      'Go to "Where"',
      'place',
    ],
    [
      'AC-21',
      { version: ' ' },
      'Say which version',
      'Which version were you using, and on which device or browser?',
      'Go to "Version and device"',
      'version',
    ],
    [
      'AC-21',
      { often: '' },
      'Say how often',
      'Does it happen every time?',
      'Go to "How often"',
      'often',
    ],
    [
      'R8',
      { happened: MAIL },
      'Take out private details',
      '"What happened" has an email address in it. Take it out before you send this to anyone.',
      'Go to "What happened"',
      'happened',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, action, part) => {
    const report = reportOf(parts);
    expect(sheet.status(report)).toBe(status);
    expect(nextStep(report)).toEqual({ message, action, goTo: { part } });
  });

  test('R8: a private detail in the title is found', () => {
    const report = reportOf({ title: 'My password is blue42' });
    expect(sheet.status(report)).toBe('Take out private details');
    expect(nextStep(report)).toEqual({
      message:
        '"Name of the report" has a password in it. Take it out before you send this to anyone.',
      action: 'Go to "Name of the report"',
      goTo: 'title',
    });
  });

  test.each([
    ['expected', 'What you expected'],
    ['place', 'Where'],
    ['version', 'Version and device'],
    ['extra', 'Anything else'],
  ])('AC-22: a private detail in "%s" is found', (part, label) => {
    const report = reportOf({ [part]: MAIL });
    expect(sheet.status(report)).toBe('Take out private details');
    // The spec doesn't give the button for each of these.
    expect(nextStep(report)).toMatchObject({
      message: `"${label}" has an email address in it. Take it out before you send this to anyone.`,
      goTo: { part },
    });
  });

  test('the first status that fits wins', () => {
    let fields = {
      happened: '',
      expected: '',
      place: '',
      version: '',
      often: '',
      extra: MAIL,
    };
    let steps = [];
    const statuses = [statusOf(fields, steps)];
    // Each time one thing is put right.
    for (const [change, nextSteps = steps] of [
      [{ extra: '' }],
      [{}, ['', USUAL]],
      [{}, [CART, USUAL]],
      [{ happened: 'It is also broken', expected: 'It is also broken' }],
      [
        {
          happened: 'The logo is also gone',
          expected: 'the logo is ALSO gone',
        },
      ],
      [{ happened: 'The logo is gone', expected: 'The logo is gone' }],
      [{ expected: 'A logo' }],
      [{}, [CART]],
      [{ place: 'Checkout' }],
      [{ version: "I don't know" }],
      [{ often: 'once' }],
    ]) {
      fields = { ...fields, ...change };
      steps = nextSteps;
      statuses.push(statusOf(fields, steps));
    }
    expect(statuses).toEqual([
      'Take out private details',
      'Add a step',
      'Write every step',
      'Say what happened',
      'Say what you saw',
      'Split the report',
      'Say what you expected',
      'Make every step clear',
      'Say where',
      'Say which version',
      'Say how often',
      'Ready',
    ]);
  });

  test('a private detail in a field comes before one in a step', () => {
    const secret = 'The PIN is 4821';
    const goesTo = (fields) => nextStep(reportOf(fields, [secret])).goTo;
    expect(goesTo({ extra: MAIL, place: MAIL })).toEqual({ part: 'place' });
    expect(goesTo({ extra: MAIL })).toEqual({ part: 'extra' });
    expect(goesTo({})).toEqual({ row: 's1', part: 'text' });
  });

  test('AC-30: a complete report is ready, without a callout', () => {
    const report = reportOf({}, [CART, ORDER]);
    expect(sheet.status(report)).toBe('Ready');
    expect(nextStep(report)).toBeNull();
  });
});

describe('R8: private details', () => {
  test.each([
    ['Mail sam@shop.com', 'an email address'],
    ['sam.lee@mail.shop.co.uk', 'an email address'],
    ['Mail (Sam@Shop.com).', 'an email address'],
    ['From sam@example.com to ann@shop.com', 'an email address'],
    ['sam@example.company', 'an email address'],
    ['sam@shop.testing', 'an email address'],
    ['sam@shop.test.com', 'an email address'],
    ['sam@example.com', ''],
    ['Mail sam@example.org.', ''],
    ['sam@example.net', ''],
    ['SAM@EXAMPLE.COM', ''],
    ['sam@shop.example', ''],
    ['sam@shop.test', ''],
    ['sam@shop.invalid', ''],
    ['sam@shop', ''],
    ['@home', ''],
    ['Two mugs @ 4.50', ''],
    ['', ''],
  ])('AC-23: "%s" has "%s"', (text, kind) => {
    expect(privateKind(text)).toBe(kind);
  });

  // From the right, every second digit is doubled, and 9 is taken off above 9.
  test.each([
    // Eight times 2 + 8 = 80.
    ['4242424242424242', 'a card number'],
    ['4242 4242 4242 4242', 'a card number'],
    ['Paid with 4242-4242-4242-4242.', 'a card number'],
    // 79.
    ['4242424242424241', ''],
    ['4242 4242 4242 4241', ''],
    // 13 digits: 4 + 6 x 2 + 6 x 4 = 40.
    ['4222222222222', 'a card number'],
    // 12 digits: 8 + 6 x 2 + 5 x 4 = 40, and too short.
    ['422222222222', ''],
    // 19 digits: 4 + 8 x 2 + 4 + 9 x 4 = 60.
    [`4${'2'.repeat(17)}4`, 'a card number'],
    // 20 digits: 8 + 9 x 2 + 8 + 9 x 4 = 70, and too long.
    [`4${'2'.repeat(18)}8`, ''],
  ])('AC-25: "%s" has "%s"', (text, kind) => {
    expect(privateKind(text)).toBe(kind);
  });

  test.each([
    'password: blue42',
    'password is blue42',
    'My password = blue42',
    'PASSWORD=blue42',
    'The passcode is 7781',
    'pwd: blue42',
    'The PIN is 4821',
    'pin: 4821',
    'The password is wrong and the PIN is 4821',
  ])('AC-24: "%s" has a password', (text) => {
    expect(privateKind(text)).toBe('a password');
  });

  test.each(
    'wrong incorrect correct right invalid valid empty blank missing required needed too not never always still accepted refused rejected saved hidden visible shown reset changed expired the a an in on sent gone there longer shorter'.split(
      ' ',
    ),
  )('AC-23: "The password is %s" has none', (word) => {
    expect(privateKind(`The password is ${word}`)).toBe('');
    expect(privateKind(`PIN: ${word.toUpperCase()}`)).toBe('');
  });

  test.each([
    'Type your password',
    'The password field is grey',
    'The password was red',
    'The spin is slow',
    'The password is',
  ])('"%s" has none', (text) => {
    expect(privateKind(text)).toBe('');
  });

  test('of two kinds, the first in the list is named', () => {
    expect(privateKind('password: blue42, mail sam@shop.com')).toBe(
      'an email address',
    );
    expect(privateKind('PIN: 4821, card 4242424242424242')).toBe(
      'a card number',
    );
  });
});

describe('R9: saying only that it failed', () => {
  test.each([
    "doesn't work",
    'does not work',
    "didn't work",
    'did not work',
    'not working',
    "isn't working",
    'is not working',
    'stopped working',
    "won't work",
    'will not work',
    'is broken',
    'broken',
    'it broke',
    'it fails',
    'it failed',
    'fails',
    'failed',
    'it crashed',
    'crashes',
    'crashed',
    'is wrong',
    'goes wrong',
    'went wrong',
    'an error',
    'error',
    'errors',
    'an issue',
    'a problem',
    'is buggy',
    'a bug',
    'bug',
    'nothing works',
  ])('AC-16: "%s" says only that', (words) => {
    expect(failedWords(words)).toBe(words);
    expect(failedWords(`Sadly, ${words.toUpperCase()}!`)).toBe(
      words.toUpperCase(),
    );
  });

  test.each([
    ["The button doesn't work", "doesn't work"],
    ['I get an error', 'an error'],
    ['An error, and then it crashed', 'An error'],
    // Ten words, and then eleven.
    ["The green button on the payment page still doesn't work", "doesn't work"],
    ["The big green button on the payment page still doesn't work", ''],
    ['It shows an error', 'an error'],
    ['It shows an error: "Card refused"', ''],
    ['It shows an error: \u201cCard refused\u201d', ''],
    ['It shows "Error 500"', ''],
    ['I get error 500', ''],
    ['Nothing happens', ''],
    ['I press Save and nothing happened', ''],
    ['The page stays white', ''],
    ['The terror film stays black', ''],
    ['It opens the debugger', ''],
    ['It works', ''],
    ['', ''],
  ])('AC-17: "%s" gives "%s"', (text, words) => {
    expect(failedWords(text)).toBe(words);
  });
});

describe('R10: two bugs in one', () => {
  test.each([
    'also',
    'another bug',
    'another problem',
    'another issue',
    'another thing',
    'second problem',
    'second bug',
    'second issue',
    'by the way',
    'besides that',
    'in addition',
    'on top of that',
    "while you're at it",
    'unrelated',
    'separately',
    'two bugs',
    'two problems',
    'two issues',
  ])('AC-18: "%s" sounds like two', (words) => {
    expect(twoBugsWords(`It is blank, ${words}, the logo is gone.`)).toBe(
      words,
    );
    expect(twoBugsWords(words.toUpperCase())).toBe(words.toUpperCase());
  });

  test.each([
    ['By the way, the logo is also gone', 'By the way'],
    ['It shows an error. The order is gone.', ''],
    ['The logo is gone too', ''],
    ['It opens another page', ''],
    ['It shows a separate list', ''],
    ['The second bugle is silent', ''],
    ['', ''],
  ])('"%s" gives "%s"', (text, words) => {
    expect(twoBugsWords(text)).toBe(words);
  });
});

describe('R11: a step nobody could follow', () => {
  test.each([
    'as usual',
    'as normal',
    'as always',
    'the usual',
    'like normal',
    'normally',
    'somehow',
    'something',
    'some stuff',
    'stuff',
    'etc',
    'and so on',
    'and so forth',
    'play around',
    'click around',
    'clicked around',
    'mess around',
    'try a few things',
    'tried a few things',
    'do some things',
    'did some things',
    'a few times',
    'whatever',
    'random',
    'randomly',
    'use the app',
    'use the site',
    'use it',
    'used the app',
    'used the site',
    'the normal way',
    'you know',
  ])('AC-12: "%s" is not clear', (words) => {
    expect(unclearWords(`Open the list, ${words}.`)).toBe(words);
    expect(unclearWords(words.toUpperCase())).toBe(words.toUpperCase());
  });

  test.each([
    ['Press whatever, as usual', 'whatever'],
    ['Choose usual delivery', ''],
    ['Use the apple filter', ''],
    ['Use items from the list', ''],
    ['Put the stuffed bear in the cart', ''],
    ['Open the randomizer', ''],
    ['Choose "Normal"', ''],
    ['Wait a few seconds', ''],
    ['', ''],
  ])('AC-13: "%s" gives "%s"', (text, words) => {
    expect(unclearWords(text)).toBe(words);
  });
});

describe('R12: a reason to keep it', () => {
  test.each([
    ['Take out private details', { happened: MAIL }],
    ['Take out private details', { title: MAIL }],
    ['Take out private details', { extra: MAIL }],
    ['Say what you saw', { happened: "The button doesn't work" }],
    ['Split the report', { happened: 'The logo is also gone' }],
  ])('AC-19: a reason for the fields closes "%s" of %j', (status, fields) => {
    expect(statusOf({ ...fields, reason: '  ' })).toBe(status);
    expect(statusOf({ ...fields, reason: REASON })).toBe('Ready');
  });

  test.each([
    ['Take out private details', 'PIN: 4821'],
    ['Make every step clear', USUAL],
  ])('AC-14: a reason beside a step closes "%s"', (status, text) => {
    expect(statusOf({}, [{ text, keep: '  ' }])).toBe(status);
    expect(statusOf({}, [{ text, keep: REASON }])).toBe('Ready');
    // Each reason is only for its own place.
    expect(statusOf({ reason: REASON }, [text])).toBe(status);
    expect(statusOf({}, [{ text, keep: REASON }, text])).toBe(status);
  });

  test('a reason beside a step does not close a field', () => {
    expect(statusOf({ extra: MAIL }, [{ text: CART, keep: REASON }])).toBe(
      'Take out private details',
    );
  });

  test.each([
    ['Write every step', {}, [{ text: ' ', keep: REASON }]],
    ['Say what happened', { happened: '' }, [CART]],
    ['Say what you expected', { expected: '' }, [CART]],
    ['Say what you expected', { expected: DONE.happened }, [CART]],
    ['Say where', { place: '' }, [CART]],
  ])('a reason does not stand in for a part: "%s"', (status, fields, steps) => {
    expect(statusOf({ ...fields, reason: REASON }, steps)).toBe(status);
  });
});

describe('R4: the counts', () => {
  test.each([
    ['zero is still shown', [], ['0 steps', '0 to change']],
    ['one is "1 step"', [CART], ['1 step', '0 to change']],
    [
      // To change are 2 to 5. The fifth has two findings, and the last is kept.
      'each step to change counts once',
      [
        CART,
        ' ',
        USUAL,
        'PIN: 4821',
        'Log in as usual, PIN: 4821',
        { text: USUAL, keep: REASON },
      ],
      ['6 steps', '4 to change'],
    ],
  ])('%s', (_, steps, words) => {
    // What is missing or found above the table does not count.
    const report = reportOf({ happened: '', extra: MAIL }, steps);
    expect(counts(report).map((one) => `${one.count} ${one.words}`)).toEqual(
      words,
    );
  });
});

describe('R13: what was found', () => {
  const HIDDEN = 'Text with a private detail';
  const privateLine = (kind) =>
    `Private detail: ${kind}. Take it out before you send this.`;
  const found = (fields, steps) =>
    rowsOf(reportOf(fields, steps)).map(
      ({ above, number, words, lines, keep }) => [
        above ?? number,
        words,
        lines,
        keep,
      ],
    );

  test('AC-26: the title and the fields come first, and then the steps', () => {
    const email = [HIDDEN, [privateLine('an email address')], REASON];
    expect(
      found(
        {
          title: MAIL,
          happened: MAIL,
          expected: MAIL,
          place: MAIL,
          version: MAIL,
          extra: MAIL,
          reason: REASON,
        },
        [CART, USUAL, { text: 'Card 4242 4242 4242 4242', keep: 'A test' }],
      ),
    ).toEqual([
      ['Name of the report', ...email],
      ['What happened', ...email],
      ['What you expected', ...email],
      ['Where', ...email],
      ['Version and device', ...email],
      ['Anything else', ...email],
      [
        2,
        USUAL,
        [
          'Someone else can\'t follow this: "as usual". What exactly did you do?',
        ],
        '',
      ],
      [3, HIDDEN, [privateLine('a card number')], 'A test'],
    ]);
  });

  test('each finding has a line of its own', () => {
    expect(found({ happened: "It also doesn't work" })).toEqual([
      [
        'What happened',
        "It also doesn't work",
        [
          'Says only that it failed: "doesn\'t work". What did you see?',
          'This may be two bugs: "also". If it is, write a report for each.',
        ],
        '',
      ],
    ]);
    expect(found({}, ['Log in as usual, password: blue42'])).toEqual([
      [
        1,
        HIDDEN,
        [
          privateLine('a password'),
          'Someone else can\'t follow this: "as usual". What exactly did you do?',
        ],
        '',
      ],
    ]);
  });

  test('AC-27: nothing is found in a finished report', () => {
    expect(found({}, [CART, ORDER])).toEqual([]);
  });

  test('each check looks only in its own place', () => {
    expect(
      found({ title: "Login doesn't work", extra: 'It also fails somehow' }, [
        'Press "Also show errors"',
      ]),
    ).toEqual([]);
  });
});

describe('R14: the report to send', () => {
  const report = reportOf(
    {
      title: 'Order disappears after paying',
      extra: 'It worked last week',
      reason: REASON,
    },
    [{ text: CART, keep: REASON }, ORDER],
  );

  test('AC-28: as Markdown it has every part in order', () => {
    expect(reportMarkdown(report)).toBe(`# Order disappears after paying

## Steps

1. Put one mug in the cart
2. Press "Place order"

## What I expected

The order shows at the top of my list

## What happened

The page stays white, and the order is not in my list

- **Where:** Checkout, step 2
- **Version and device:** Version 4.2, iPhone 13, Safari
- **How often:** Every time
- **Anything else:** It worked last week
`);
  });

  test('AC-28: as plain text it has no marks', () => {
    expect(reportPlain(report).trimEnd()).toBe(`Order disappears after paying

Steps
1. Put one mug in the cart
2. Press "Place order"

What I expected
The order shows at the top of my list

What happened
The page stays white, and the order is not in my list

Where: Checkout, step 2
Version and device: Version 4.2, iPhone 13, Safari
How often: Every time
Anything else: It worked last week`);
  });

  const EMPTY = {
    title: 'Mine',
    happened: ' ',
    expected: '',
    place: ' ',
    version: '',
    often: '',
  };

  test('AC-29: what is empty is left out, also its name', () => {
    const steps = reportOf(EMPTY, [CART, '  ', ORDER]);
    expect(reportMarkdown(steps)).toBe(
      '# Mine\n\n## Steps\n\n1. Put one mug in the cart\n2. Press "Place order"\n',
    );
    expect(reportPlain(steps).trimEnd()).toBe(
      'Mine\n\nSteps\n1. Put one mug in the cart\n2. Press "Place order"',
    );
    const happened = reportOf({ ...EMPTY, happened: 'It is white' }, []);
    expect(reportMarkdown(happened)).toBe(
      '# Mine\n\n## What happened\n\nIt is white\n',
    );
  });

  test('there is nothing to send without a step or what happened', () => {
    const nothing = reportOf({ happened: ' ' }, [' ']);
    expect(reportMarkdown(nothing)).toBe('');
    expect(reportPlain(nothing)).toBe('');
  });

  test('marks that were typed show as typed', () => {
    const typed = reportOf({ ...EMPTY, title: 'Use *it*', place: 'a_b' }, [
      '# <b> `x`',
    ]);
    expect(reportMarkdown(typed)).toBe(
      '# Use \\*it\\*\n\n## Steps\n\n1. \\# \\<b\\> \\`x\\`\n\n- **Where:** a\\_b\n',
    );
    expect(reportPlain(typed).trimEnd()).toBe(
      'Use *it*\n\nSteps\n1. # <b> `x`\n\nWhere: a_b',
    );
  });
});

describe('what the first review found', () => {
  test.each([
    ['Pay with 4242 4242 4242 4242 12/28', 'a card number'],
    ['Pay with 4242 4242 4242 4242 123', 'a card number'],
    ['Pay with 4242-4242-4242-4242', 'a card number'],
    ['Pay with 4242 4242 4242 4241 12/28', ''],
    ['The PIN code is 4821', 'a password'],
    ['Type the password: ****', ''],
    ['Install react@18.2.0', ''],
  ])('R8: "%s" has "%s" in it', (text, kind) => {
    expect(privateKind(text)).toBe(kind);
  });

  test('R9 to R11: words in quotes are what the screen says', () => {
    expect(unclearWords('Wait for "Something went wrong"')).toBe('');
    expect(unclearWords("Press 'Random article'")).toBe('');
    expect(unclearWords("Don't stop, it's random")).toBe('random');
    expect(unclearWords('Press "OK" somehow, then "Go"')).toBe('somehow');
    expect(twoBugsWords('It says "See also"')).toBe('');
    expect(failedWords("It shows an error: 'Card refused'")).toBe('');
    expect(failedWords("It's an error, isn't it")).toBe('an error');
  });
});

describe('what the breaker found', () => {
  test.each([
    ['Type the password blue42', 'a password'],
    ['Pass: blue42', 'a password'],
    ['my password was blue42', 'a password'],
    ['PIN 1234', 'a password'],
    ['The password is cut off after 8 letters', ''],
    ['The map pin is red', ''],
    ['IMEI 490154203237518', ''],
    ['The file logo@2x.png', ''],
    ['Pay with 378282246310005', 'a card number'],
  ])('R8: "%s" has "%s" in it', (text, kind) => {
    expect(privateKind(text)).toBe(kind);
  });

  const reportOf = (text, keep = '') => ({
    ...createItem(sheet, 'a', ''),
    steps: [newRow(sheet, 'steps', 's1', { text, keep })],
  });

  test('R8: a text with two private details names both', () => {
    const report = reportOf('Log in as sam@acme.com, password: blue42');
    expect(nextStep(report).message).toBe(
      'Step 1 has an email address and a password in it. Take it out before you send this to anyone.',
    );
    expect(rowsOf(report)[0].lines).toHaveLength(2);
  });

  test('R8: a private detail is not repeated, in a reason or as a word', () => {
    const [row] = rowsOf(
      reportOf('Log in as sam@acme.com', 'sam@acme.com is a test account'),
    );
    expect(row.keep).toBe('Text with a private detail');
    expect(rowsOf(reportOf('password: whatever'))[0].lines).toEqual([
      'Private detail: a password. Take it out before you send this.',
    ]);
    expect(failedWords('password: error')).toBe('');
  });
});

describe('R14: the warning above the copy button', () => {
  const report = (parts, texts = ['Open the page']) => ({
    ...createItem(sheet, 'a', ''),
    steps: texts.map((text, n) => newRow(sheet, 'steps', `s${n}`, { text })),
    ...parts,
  });

  test.each([
    ['nothing private', report({}), false],
    ['no steps', report({}, []), false],
    ['a field', report({ happened: 'Mail sam@acme.com' }), true],
    ['one of two steps', report({}, ['Open', 'Mail sam@acme.com']), true],
    [
      'a field with a reason',
      report({ happened: 'Mail sam@acme.com', reason: 'A test account' }),
      true,
    ],
  ])('%s', (_, work, expected) => {
    expect(hasPrivate(work)).toBe(expected);
  });
});

test.each([
  ['password: "wrong"', ''],
  ['password: (blue42)', 'a password'],
  ['password: ((wrong))', ''],
  ['password: wrong-ish', 'a password'],
  ['Card 4000000000000002', 'a card number'],
  ['Card 4000000000000003', ''],
  ['Card 6011000990139424', 'a card number'],
  ['Order 12 of 34', ''],
])('R8: the edges: "%s" has "%s"', (text, kind) => {
  expect(privateKind(text)).toBe(kind);
});

test('R4: the counts have their words', () => {
  expect(counts(createItem(sheet, 'a', '')).map(({ words }) => words)).toEqual([
    'steps',
    'to change',
  ]);
});

test('R9: words on both sides of a private detail or a quote stay apart', () => {
  expect(unclearWords('some"x"how')).toBe('');
});
