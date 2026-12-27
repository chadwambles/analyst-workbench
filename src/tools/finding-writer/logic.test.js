import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  isBlankLimit,
  isNoLimit,
  linesOf,
  tooSureWords,
  whyWords,
} from './findings.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { resultMarkdown, resultPlain } from './result.js';

const REASON = 'The law changed on that day and nothing else did';
const FACT = { text: '18 percent came back', source: 'Return list, March' };
const NO_TEXT = { source: 'Return list, March' };
const NO_SOURCE = { text: '18 percent came back' };
const DONE = {
  claim: 'Orders with a free return come back twice as often',
  how: 'numbers',
  limits: 'Only online orders',
  matters: 'Each return costs us $9',
  next: 'Try a $3 fee in one state for a month',
};
// With all three kinds of finding.
const ALL_THREE = 'This proves that free returns caused more returns';

// A finding with these facts, complete apart from the fields given. The ids of
// the facts are f1, f2.
const findingOf = (fields = {}, facts = [FACT]) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  ...DONE,
  ...fields,
  facts: facts.map((fact, index) =>
    newRow(sheet, 'facts', `f${index + 1}`, fact),
  ),
});
const statusOf = (fields, facts) => sheet.status(findingOf(fields, facts));

const why = (words) =>
  `Says why it happened: "${words}". Without a controlled test, you only know that the two things happened together.`;
const tooSure = (words) =>
  `Too sure: "${words}". One exception would prove you wrong.`;
const NO_NUMBER = 'No number. How much, how many, or how often?';

test('the sheet has the names, limits and choices of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'findings',
    item: 'finding',
    items: 'findings',
    untitled: 'Untitled finding',
    column: 'finding',
    ready: 'Ready',
    fields: {
      claim: { name: 'claim', limit: 200 },
      how: {
        name: 'how you know',
        choices: {
          test: 'A controlled test',
          numbers: 'Numbers we already had',
          asked: 'People told us',
          watched: 'We watched it happen',
        },
      },
      limits: { name: "what it can't tell you", limit: 300 },
      matters: { name: 'why it matters', limit: 200 },
      next: { name: 'what to do', limit: 200 },
      reason: { name: 'why the claim can stay as it is', limit: 200 },
    },
    tables: {
      facts: {
        item: 'fact',
        items: 'facts',
        limit: 50,
        parts: {
          text: { name: 'what you saw', limit: 200 },
          source: { name: 'source', limit: 80 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['facts']);
  expect(createItem(sheet, 'a', '').how).toBe('');
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Write the claim',
      'Say how you know',
      'Say only what you saw',
      'Say it less strongly',
      'Put a number in it',
      'Add a fact',
      'Write every fact',
      'Name the source',
      "Say what it can't tell",
      'Say why it matters',
      'Say what to do',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  const CANT_TELL =
    'What can this data not tell you? Think of who is not in it, how long it covers, and what else changed.';
  const noLimits = (words) =>
    `"${words}" can't be right. Who is not in the data, how long does it cover, and what else changed?`;

  test.each([
    [
      'AC-11',
      { claim: '' },
      'Write the claim',
      'What did you find, in one sentence?',
      'Go to the claim',
      'claim',
    ],
    [
      'AC-11',
      { claim: ' \n ' },
      'Write the claim',
      'What did you find, in one sentence?',
      'Go to the claim',
      'claim',
    ],
    [
      'AC-11',
      { how: '' },
      'Say how you know',
      'How do you know this: from a controlled test, from numbers you already had, from what people told you, or from watching it happen?',
      'Go to "How you know"',
      'how',
    ],
    [
      'AC-12',
      { claim: 'Free returns caused 20 more returns' },
      'Say only what you saw',
      'The claim says "caused", but this didn\'t come from a controlled test. Something else may be the reason. Say only what you saw.',
      'Go to the claim',
      'claim',
    ],
    [
      'AC-15',
      { claim: 'This proves that 3 in 10 leave', how: 'test' },
      'Say it less strongly',
      'The claim says "proves". One exception would prove you wrong. Say how many, or how often.',
      'Go to the claim',
      'claim',
    ],
    [
      'AC-16',
      { claim: 'People like the new page' },
      'Put a number in it',
      'The claim has no number. How much, how many, or how often?',
      'Go to the claim',
      'claim',
    ],
    [
      'AC-19',
      { limits: '' },
      "Say what it can't tell",
      CANT_TELL,
      'Go to "What it can\'t tell you"',
      'limits',
    ],
    [
      'AC-19',
      { limits: '   ' },
      "Say what it can't tell",
      CANT_TELL,
      'Go to "What it can\'t tell you"',
      'limits',
    ],
    [
      'AC-19',
      { limits: 'None' },
      "Say what it can't tell",
      noLimits('None'),
      'Go to "What it can\'t tell you"',
      'limits',
    ],
    [
      'AC-19',
      { limits: 'n/a' },
      "Say what it can't tell",
      CANT_TELL,
      'Go to "What it can\'t tell you"',
      'limits',
    ],
    [
      'AC-21',
      { matters: ' ' },
      'Say why it matters',
      'So what? What does this change for the people who read it?',
      'Go to "Why it matters"',
      'matters',
    ],
    [
      'AC-21',
      { next: ' ' },
      'Say what to do',
      'What should happen now?',
      'Go to "What to do"',
      'next',
    ],
  ])('%s: with %j it is "%s"', (_, fields, status, message, action, part) => {
    const finding = findingOf(fields);
    expect(sheet.status(finding)).toBe(status);
    expect(nextStep(finding)).toEqual({ message, action, goTo: { part } });
  });

  test('a finding without facts asks for one', () => {
    expect(statusOf({}, [])).toBe('Add a fact');
    expect(nextStep(findingOf({}, []))).toEqual({
      message: 'What did you see that makes you say this?',
      action: 'Add a fact',
      goTo: 'facts',
    });
  });

  test.each([
    [
      NO_TEXT,
      'Write every fact',
      'Fact 2 has no text. What did you see?',
      'text',
    ],
    [
      { ...FACT, text: '  ' },
      'Write every fact',
      'Fact 2 has no text. What did you see?',
      'text',
    ],
    [NO_SOURCE, 'Name the source', 'Where does fact 2 come from?', 'source'],
    [
      { ...FACT, source: '  ' },
      'Name the source',
      'Where does fact 2 come from?',
      'source',
    ],
  ])('AC-18: with the fact %j it is "%s"', (fact, status, message, part) => {
    // The third has the same problem, and the first one counts.
    const finding = findingOf({}, [FACT, fact, fact]);
    expect(sheet.status(finding)).toBe(status);
    expect(nextStep(finding)).toEqual({
      message,
      action: 'Go to fact 2',
      goTo: { row: 'f2', part },
    });
  });

  test('a fact without text comes before an earlier one without a source', () => {
    expect(nextStep(findingOf({}, [NO_SOURCE, {}])).goTo).toEqual({
      row: 'f2',
      part: 'text',
    });
  });

  test('the first status that fits wins', () => {
    const rest = { limits: 'None', matters: '', next: '' };
    const twice = { ...rest, claim: DONE.claim };
    const facts = [NO_SOURCE, NO_TEXT];
    expect(
      [
        [{ ...rest, claim: '', how: '' }, []],
        [{ ...rest, claim: ALL_THREE, how: '' }, []],
        [{ ...rest, claim: ALL_THREE }, []],
        [{ ...rest, claim: ALL_THREE, how: 'test' }, []],
        [{ ...rest, claim: 'People like it', how: 'test' }, []],
        [twice, []],
        [twice, facts],
        [twice, [NO_SOURCE]],
        [twice, [FACT]],
        [{ ...twice, limits: DONE.limits }, [FACT]],
        [{ ...twice, limits: DONE.limits, matters: DONE.matters }, [FACT]],
        [DONE, [FACT]],
      ].map(([fields, own]) => statusOf(fields, own)),
    ).toEqual([
      'Write the claim',
      'Say how you know',
      'Say only what you saw',
      'Say it less strongly',
      'Put a number in it',
      'Add a fact',
      'Write every fact',
      'Name the source',
      "Say what it can't tell",
      'Say why it matters',
      'Say what to do',
      'Ready',
    ]);
  });

  test.each(['test', 'numbers', 'asked', 'watched'])(
    'AC-27: a complete finding from "%s" is ready, without a callout',
    (how) => {
      // The same fact twice is no problem.
      const finding = findingOf({ how }, [FACT, FACT]);
      expect(sheet.status(finding)).toBe('Ready');
      expect(nextStep(finding)).toBeNull();
    },
  );
});

describe('R4: the counts', () => {
  test.each([
    ['zero is still shown', [], ['0 facts', '0 to change']],
    ['one is "1 fact"', [FACT], ['1 fact', '0 to change']],
    [
      // To change are 2 to 5. The fourth and fifth miss both.
      'each fact to change counts once',
      [FACT, NO_TEXT, NO_SOURCE, {}, { text: ' ', source: ' ' }],
      ['5 facts', '4 to change'],
    ],
  ])('%s', (_, facts, words) => {
    // What is missing or found above the table does not count.
    const finding = findingOf({ claim: ALL_THREE, limits: '' }, facts);
    expect(counts(finding).map((one) => `${one.count} ${one.words}`)).toEqual(
      words,
    );
  });
});

describe('R8: one thing caused another', () => {
  const find = (claim, how = 'numbers') => whyWords({ claim, how });

  test.each([
    'cause',
    'causes',
    'caused',
    'causing',
    'because',
    'because of',
    'due to',
    'thanks to',
    'as a result of',
    'resulted in',
    'results in',
    'result in',
    'led to',
    'leads to',
    'lead to',
    'leading to',
    'makes people',
    'made people',
    'makes them',
    'made them',
    'increases',
    'increased by the',
    'reduces',
    'improves',
    'boosts',
    'drives',
    'drove',
    'triggers',
    'triggered',
    'the reason',
    'is why',
    "that's why",
    'impact of',
    'effect of',
    'affects',
    'affected',
  ])('AC-12, AC-13: "%s" says why, unless it was a test', (words) => {
    const claim = `Sales rose, ${words}, 5 percent`;
    expect(find(claim)).toBe(words);
    expect(find(words.toUpperCase())).toBe(words.toUpperCase());
    for (const how of ['', 'asked', 'watched']) {
      expect(find(claim, how)).toBe(words);
    }
    expect(find(claim, 'test')).toBe('');
  });

  test.each([
    ['The new page increases sales by 5 percent', 'increases'],
    ['Sales increased by the new page', 'increased by the'],
    ['Sales increased by 5 percent', ''],
    ['Sales increased', ''],
    ['Sales improved and costs were reduced', ''],
    // "led to", "cause", "affected" and "due to" inside other words.
    ['30 customers called to ask', ''],
    ['The causeway was closed for 3 days', ''],
    ['Unaffected stores sold 5 more', ''],
    ['The residue took 2 days to clean', ''],
    ['The effect was small', ''],
    ['', ''],
  ])('AC-14: "%s" gives "%s"', (claim, words) => {
    expect(find(claim)).toBe(words);
  });

  test('the first one in the text is named, as it was typed', () => {
    expect(find('Because of the sale, 5 percent was caused by us')).toBe(
      'Because of',
    );
    expect(find('It Caused 5 returns because of the sale')).toBe('Caused');
  });
});

describe('R9: too sure', () => {
  test.each([
    'prove',
    'proves',
    'proved',
    'proven',
    'proof',
    'definitely',
    'certainly',
    'clearly',
    'obviously',
    'undoubtedly',
    'without a doubt',
    'no doubt',
    'always',
    'never',
    'everyone',
    'everybody',
    'nobody',
    'no one',
    'guaranteed',
    'guarantees',
    'impossible',
    '100 percent of',
    '100% of',
  ])('AC-15: "%s" is too sure', (words) => {
    expect(tooSureWords(`Sales rose, ${words}, in May`)).toBe(words);
    expect(tooSureWords(words.toUpperCase())).toBe(words.toUpperCase());
  });

  test.each([
    ['It never proves a thing', 'never'],
    ['Sales improved by 5 percent', ''],
    ['The waterproof bag sold twice', ''],
    ['Nevertheless 3 left', ''],
    ['Hardly anyone came', ''],
    ['It is possible that 3 leave', ''],
    ['We doubt that 3 leave', ''],
    ['10 percent left', ''],
    ['Sales rose 1100 percent', ''],
    ['Sales rose 1100%', ''],
    ['Sales rose 100 percent', ''],
    ['2,100 percent more', ''],
    ['40 percent of new users never come back', ''],
    ['4% always pay late', ''],
    ['One in five never come back', ''],
    ['Line 9 is always 6 minutes late', 'always'],
    ['40 percent clearly never come back', 'clearly'],
    ['', ''],
  ])('"%s" gives "%s"', (text, words) => {
    expect(tooSureWords(text)).toBe(words);
  });
});

describe('R10: a number in the claim', () => {
  // Nobody ran a test here, and none of these say why or are too sure.
  const find = (claim) => linesOf(findingOf({ claim }));

  test.each([
    'half',
    'third',
    'thirds',
    'quarter',
    'quarters',
    'fifth',
    'fifths',
    'tenth',
    'twice',
    'double',
    'doubled',
    'triple',
    'tripled',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
    'twenty',
    'thirty',
    'forty',
    'fifty',
    'sixty',
    'seventy',
    'eighty',
    'ninety',
    'hundred',
    'thousand',
    'million',
    'billion',
    'dozen',
    'percent',
    'one in',
  ])('AC-16: "%s" is a number', (words) => {
    expect(find(`It was ${words} of them`)).toEqual([]);
    expect(find(words.toUpperCase())).toEqual([]);
  });

  test.each([
    'Half of the people like the new page',
    '0 people like the new page',
    'It is -5 outside',
    'It takes 1,5 hours',
    'Q3 was slow',
    '2027 was slow',
    'Version 4 is slow',
    'Twenty-five people left',
    'Sales fell by half.',
  ])('AC-16: there is a number in "%s"', (claim) => {
    expect(find(claim)).toEqual([]);
  });

  test.each([
    'People like the new page',
    'Only one store closed',
    'Someone in the team left',
    'They often get attention',
    'The weight is lower',
    'Thirdly, sales rose',
    'The quarterly report is late',
    'A large percentage left',
  ])('AC-16: there is no number in "%s"', (claim) => {
    expect(find(claim)).toEqual([NO_NUMBER]);
  });
});

describe('R11: no limits', () => {
  test('AC-19: some answers count as empty', () => {
    for (const text of ['', 'n/a', 'NA', 'not applicable', 'Unknown.', 'tbd'])
      expect(isBlankLimit(text), text).toBe(true);
    for (const text of ['-', ' ? ', '...'])
      expect(isBlankLimit(text), text).toBe(true);
    for (const text of ['none', 'Unknown browsers are left out', '- Ohio'])
      expect(isBlankLimit(text), text).toBe(false);
  });

  test.each([
    'none',
    'no',
    'nothing',
    'no limits',
    'no limitations',
    'there are none',
  ])('AC-19: "%s" is no limit', (words) => {
    for (const text of [
      words,
      words.toUpperCase(),
      `  ${words} `,
      `${words}.`,
    ]) {
      expect(isNoLimit(text), text).toBe(true);
    }
  });

  test.each([
    '',
    'None of the stores in Ohio are in it',
    'No online orders',
    'Nothing about May',
    'Unknown browsers are left out',
    'N/A for Ohio',
    '- Ohio',
    'Is Ohio in it?',
  ])('AC-20: "%s" is taken as it is', (text) => {
    expect(isNoLimit(text)).toBe(false);
  });

  test('AC-20: a limit that starts with "None" is enough', () => {
    expect(statusOf({ limits: 'None of the stores in Ohio are in it' })).toBe(
      'Ready',
    );
  });
});

describe('R12: a reason to keep it', () => {
  test.each([
    ['Say only what you saw', 'Free returns caused 20 more returns'],
    ['Say it less strongly', 'This proves that 3 in 10 leave'],
    ['Put a number in it', 'People like the new page'],
  ])('AC-17: with a reason it is no longer "%s"', (status, claim) => {
    expect(statusOf({ claim, reason: '  ' })).toBe(status);
    expect(statusOf({ claim, reason: REASON })).toBe('Ready');
  });

  test('AC-17: one reason closes all three, and the lines stay', () => {
    const finding = findingOf({ claim: ALL_THREE, reason: REASON });
    expect(sheet.status(finding)).toBe('Ready');
    expect(linesOf(finding)).toEqual([
      why('caused'),
      tooSure('proves'),
      NO_NUMBER,
    ]);
  });

  test.each([
    ['Write the claim', { claim: ' ' }, [FACT]],
    ['Say how you know', { how: '' }, [FACT]],
    ['Add a fact', {}, []],
    ['Write every fact', {}, [NO_TEXT]],
    ['Name the source', {}, [NO_SOURCE]],
    ["Say what it can't tell", { limits: '' }, [FACT]],
    ["Say what it can't tell", { limits: 'None' }, [FACT]],
    ['Say why it matters', { matters: '' }, [FACT]],
    ['Say what to do', { next: '' }, [FACT]],
  ])('it does not stand in for a part: "%s"', (status, fields, facts) => {
    expect(statusOf({ ...fields, reason: REASON }, facts)).toBe(status);
  });
});

describe('R13: what was found', () => {
  test('AC-22: the lines are in the order of the kinds, not of the text', () => {
    // "proves" comes before "caused" here.
    expect(linesOf(findingOf({ claim: ALL_THREE }))).toEqual([
      why('caused'),
      tooSure('proves'),
      NO_NUMBER,
    ]);
  });

  test('"caused" is flagged until a controlled test is chosen', () => {
    const claim = 'Free returns caused 20 more returns';
    for (const how of ['', 'numbers', 'asked', 'watched']) {
      expect(linesOf(findingOf({ claim, how }))).toEqual([why('caused')]);
    }
    // AC-13
    expect(linesOf(findingOf({ claim, how: 'test' }))).toEqual([]);
  });

  test('AC-15: after a test it can still be too sure', () => {
    expect(linesOf(findingOf({ claim: ALL_THREE, how: 'test' }))).toEqual([
      tooSure('proves'),
      NO_NUMBER,
    ]);
  });

  test('AC-23: nothing is found in a finished finding', () => {
    expect(linesOf(findingOf())).toEqual([]);
  });

  test('only the claim is looked at', () => {
    const words = 'It always caused this';
    expect(
      linesOf(
        findingOf({ limits: words, matters: words, next: words }, [
          { text: words, source: words },
        ]),
      ),
    ).toEqual([]);
  });
});

describe('R14: the finding to send', () => {
  const finding = findingOf({ title: 'Free returns', reason: REASON }, [
    {
      text: 'One in five orders with a free return came back',
      source: 'return list, January to March',
    },
    { text: 'Stores were asked!', source: 'Store survey.' },
  ]);

  test('AC-24: as Markdown it has every part in order', () => {
    expect(resultMarkdown(finding)).toBe(`# Free returns

Orders with a free return come back twice as often.

## What we saw

- One in five orders with a free return came back. Source: return list, January to March.
- Stores were asked! Source: Store survey.

* **How we know:** Numbers we already had
* **What it can't tell you:** Only online orders
* **Why it matters:** Each return costs us $9
* **What to do:** Try a $3 fee in one state for a month
`);
  });

  test('AC-24: as plain text it has no marks', () => {
    expect(resultPlain(finding).trimEnd()).toBe(`Free returns

Orders with a free return come back twice as often.

What we saw
- One in five orders with a free return came back. Source: return list, January to March.
- Stores were asked! Source: Store survey.

How we know: Numbers we already had
What it can't tell you: Only online orders
Why it matters: Each return costs us $9
What to do: Try a $3 fee in one state for a month`);
  });

  test.each([
    ['test', 'A controlled test'],
    ['numbers', 'Numbers we already had, so this shows what happened, not why'],
    ['asked', 'People told us'],
    ['watched', 'We watched it happen'],
  ])('AC-26: "%s" is written as "%s"', (how, words) => {
    const lines = resultPlain(findingOf({ how })).split('\n');
    expect(lines).toContain(`How we know: ${words}`);
  });

  const EMPTY = { title: 'Mine', how: '', limits: ' ', matters: '', next: ' ' };

  test('AC-25: what is empty is left out, also its name', () => {
    const bare = findingOf({ ...EMPTY, claim: 'Half came back' }, []);
    expect(resultMarkdown(bare)).toBe('# Mine\n\nHalf came back.\n');
    expect(resultPlain(bare).trimEnd()).toBe('Mine\n\nHalf came back.');
  });

  test('AC-25: a fact without text is left out, and so is an empty source', () => {
    const facts = [NO_TEXT, { text: ' ' }, { text: 'It rained', source: ' ' }];
    const lines = (own) =>
      resultPlain(findingOf({ ...EMPTY, claim: 'Half came back' }, own))
        .trimEnd()
        .split('\n');
    expect(lines(facts)).toEqual([
      'Mine',
      '',
      'Half came back.',
      '',
      'What we saw',
      '- It rained.',
    ]);
    expect(lines([NO_TEXT])).toEqual(['Mine', '', 'Half came back.']);
  });

  test.each([
    ['Half came back', 'Half came back.'],
    ['Half came back.', 'Half came back.'],
    ['Half came back!', 'Half came back!'],
    ['Did half come back?', 'Did half come back?'],
    // Words that a question can start with, and still no question.
    ['When it rains, half come back', 'When it rains, half come back.'],
    ['What we sell comes back twice', 'What we sell comes back twice.'],
  ])('a sentence gets its end: "%s"', (typed, words) => {
    const lines = resultPlain(
      findingOf({ claim: typed }, [{ text: typed, source: typed }]),
    ).split('\n');
    expect(lines).toContain(words);
    expect(lines).toContain(`- ${words} Source: ${words}`);
  });

  test('there is nothing to send without a claim', () => {
    for (const claim of ['', '  ']) {
      expect(resultMarkdown(findingOf({ claim }))).toBe('');
      expect(resultPlain(findingOf({ claim }))).toBe('');
    }
  });

  test('marks that were typed show as typed', () => {
    const typed = findingOf(
      { ...EMPTY, title: 'Use *it*', claim: 'Half <b> `x`', next: 'Ask a_b' },
      [{ text: '# one', source: '[list]' }],
    );
    expect(resultMarkdown(typed)).toBe(
      '# Use \\*it\\*\n\nHalf \\<b\\> \\`x\\`.\n\n## What we saw\n\n- \\# one. Source: \\[list\\].\n\n* **What to do:** Ask a\\_b\n',
    );
    expect(resultPlain(typed).trimEnd()).toBe(
      'Use *it*\n\nHalf <b> `x`.\n\nWhat we saw\n- # one. Source: [list].\n\nWhat to do: Ask a_b',
    );
  });
});

test.each([
  ['asked', '6 in 10 said they left because of the price', ''],
  ['asked', 'The new page caused 5 more orders', 'caused'],
  ['numbers', '6 in 10 said they left because of the price', 'because of'],
])('R8: with "%s", "%s" gives "%s"', (how, claim, words) => {
  expect(whyWords({ how, claim })).toBe(words);
});

test.each([
  ['The new checkout page increased sales by 5 percent', 'increased'],
  ['Reminder texts reduced no-shows by 5 percent', 'reduced'],
  ['Reminders increase visits by 5 percent', 'increase'],
  ['The ad boosted sales by half', 'boosted'],
  ['Sales increased last month by 5 percent', ''],
  ['Sales increased 5 percent', ''],
  ['Sales increased two percent', ''],
  ['Costs were reduced everywhere by 5 percent', ''],
  ['The improved page sold 5 more', ''],
  ['Improved pages sold 5 more', ''],
  ['Sales increased.', ''],
  ['The effects of 3 ads', 'effects of'],
])('R8: "%s" says why with "%s"', (claim, words) => {
  expect(whyWords({ how: 'numbers', claim })).toBe(words);
});
