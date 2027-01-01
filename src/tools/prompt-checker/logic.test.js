import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import {
  counts,
  findingsOf,
  nextStep,
  setReason,
  sheet,
  STATUS,
  wasFound,
} from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const BELOW = 'Summarize the report below.';
// The layout under "Exports" in the spec.
const DONE =
  'Summarize the report between the tags for our board, in 5 bullets of at most 20 words.\nUse only what the report says. If something important is missing in it, say what in one line at the end.\n\n<report>\n{{report}}\n</report>';

const itemOf = (parts = {}) => ({
  ...createItem(sheet, 'p1', NOW),
  use: 'once',
  prompt: BELOW,
  ...parts,
});
// A reason for everything that was found.
const keepAll = (item, why = 'It is fine') =>
  findingsOf(item).reduce((one, finding) => setReason(one, finding, why), item);
const wordsOf = (item) =>
  counts(item).map(({ count, words }) => `${count} ${words}`);

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'prompts',
    item: 'prompt',
    items: 'prompts',
    untitled: 'Untitled prompt',
    ready: 'Try it',
    fields: { prompt: { limit: 20000 } },
    tables: {
      keeps: {
        limit: 60,
        parts: {
          finding: { limit: 40 },
          part: { limit: 200 },
          why: { limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.fields).toSorted()).toEqual(['prompt', 'use']);
  expect(Object.keys(sheet.fields.use.choices)).toEqual(['once', 'again']);
});

test('R7: a new prompt is empty, and says nothing about its use', () => {
  expect(createItem(sheet, 'p1', NOW)).toEqual({
    id: 'p1',
    title: 'Untitled prompt',
    use: '',
    prompt: '',
    keeps: [],
    updatedAt: NOW,
  });
});

describe('R1 and R3: the status and the callout', () => {
  test('the statuses have the words of R1', () => {
    expect(STATUS).toEqual({
      empty: 'Paste a prompt',
      use: 'Say what it is for',
      look: 'Look at what was found',
      tryIt: 'Try it',
    });
  });

  const PASTE = [
    'Paste a prompt',
    'Paste the prompt as you would send it.',
    'Go to "Prompt"',
  ];
  const USE = [
    'Say what it is for',
    'Is this a one-time question, or a prompt that is used again and again? It changes what you need.',
    'Go to "What is it for?"',
  ];
  const LOOK = [
    'Look at what was found',
    '"the report below" is mentioned, and nothing comes after it. Add the report, or say why that\'s fine.',
    'Go to that finding',
  ];

  test.each([
    ['nothing at all', { use: '', prompt: '' }, PASTE],
    ['no prompt, with its use', { use: 'again', prompt: '' }, PASTE],
    ['only spaces and line breaks', { prompt: ' \n\t ' }, PASTE],
    // It comes before what was found.
    ['a prompt without its use', { use: '' }, USE],
    ['a finding', {}, LOOK],
  ])('AC-25: %s', (_, parts, [status, message, action]) => {
    const item = itemOf(parts);
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toMatchObject({ message, action });
  });

  test.each([
    ['nothing was found', itemOf({ use: 'again', prompt: DONE })],
    ['a short question', itemOf({ prompt: 'What does a product owner do?' })],
    ['every finding has a reason', keepAll(itemOf())],
  ])('AC-26: %s', (_, item) => {
    expect(sheet.status(item)).toBe('Try it');
    expect(nextStep(item)).toBeNull();
  });

  test('AC-25: one finding without a reason is enough', () => {
    const item = itemOf({
      prompt: `${BELOW} Mail it to tom@acme.com and anna@acme.com.`,
    });
    const found = findingsOf(item);
    expect(found.length).toBeGreaterThan(2);
    const almost = found
      .slice(0, -1)
      .reduce((one, finding) => setReason(one, finding, 'Yes'), item);
    expect(sheet.status(almost)).toBe('Look at what was found');
    expect(sheet.status(keepAll(item))).toBe('Try it');
  });

  // One prompt for each finding.
  test.each([
    ['task', 'You are an experienced tax lawyer.'],
    ['several', `${DONE}\n\nAnother thing: write a job ad for a nurse.`],
    ['vague', 'Write a friendly reply to {{email}}.'],
    ['reader', 'Write an article about electric bikes in 800 words.'],
    ['form', 'Explain what went wrong in {{incident}}.'],
    ['absent', BELOW],
    ['unsure', 'Find the end date in {{contract}}. Answer in one line.'],
    [
      'clash',
      'Answer {{question}} in one sentence. Explain your answer in detail.',
    ],
    ['onlyNot', 'Explain {{topic}}. No bullets.'],
    [
      'example',
      'Reply to {{review}}. No exclamation marks.\n\nExample:\nThanks for your kind words!',
    ],
    [
      'unmarked',
      `Summarize the text below in 3 bullets.\n\n${'The north grew faster than the south. '.repeat(10)}`,
    ],
    ['private', 'Write a letter to tom@acme.com in 3 sentences.'],
  ])('AC-25: the callout can be read for a finding "%s"', (id, prompt) => {
    // Everything else has a reason, so the callout is about this one.
    const item = itemOf({ use: 'again', prompt });
    const rest = findingsOf(item).filter((finding) => finding.id !== id);
    const left = rest.reduce(
      (one, finding) => setReason(one, finding, 'Yes'),
      item,
    );
    expect(sheet.status(left)).toBe('Look at what was found');
    const { message, action } = nextStep(left);
    expect(action).toBe('Go to that finding');
    expect(message).toMatch(/[.?]$/);
    expect(message).not.toMatch(/undefined|null|NaN|\u2014|""/);
  });
});

describe('R4: the counts', () => {
  test('they have their ids', () => {
    expect(counts(itemOf()).map(({ id }) => id)).toEqual([
      'characters',
      'open',
      'kept',
    ]);
  });

  test.each([
    [
      'no prompt',
      itemOf({ prompt: '' }),
      ['0 characters', '0 to look at', '0 kept'],
    ],
    // 27 characters: 26 letters and spaces, and a period.
    ['a finding', itemOf(), ['27 characters', '1 to look at', '0 kept']],
    [
      'the same with a reason',
      keepAll(itemOf()),
      ['27 characters', '0 to look at', '1 kept'],
    ],
  ])('%s', (_, item, words) => {
    expect(wordsOf(item)).toEqual(words);
  });

  test.each([
    [999, '999 characters'],
    [1000, '1,000 characters'],
    [1240, '1,240 characters'],
    // AC-6: the longest there can be.
    [20000, '20,000 characters'],
  ])('%i characters', (length, words) => {
    const item = itemOf({ prompt: 'a'.repeat(length) });
    expect(wordsOf(item)[0]).toBe(words);
  });
});

describe('what was found', () => {
  test.each(['', '   ', '\n\n'])('nothing in %j', (prompt) => {
    expect(findingsOf(itemOf({ prompt }))).toEqual([]);
  });

  test('without a reason', () => {
    expect(findingsOf(itemOf())).toMatchObject([
      { id: 'absent', words: 'the report below', reason: '', isKept: false },
    ]);
  });

  test('AC-8: for instructions in German only what is private', () => {
    const prompt =
      'Fasse den folgenden Bericht in kurzen Sätzen zusammen und schicke ihn an tom@acme.com.';
    for (const use of ['once', 'again'])
      expect(findingsOf(itemOf({ use, prompt })).map(({ id }) => id)).toEqual([
        'private',
      ]);
  });
});

describe('R11: a reason', () => {
  const [FINDING] = findingsOf(itemOf());
  const KEPT = setReason(itemOf(), FINDING, 'I attach it later');

  test('AC-21: it is kept with the finding and its words', () => {
    expect(KEPT.keeps).toEqual([
      {
        id: expect.any(String),
        finding: 'absent',
        part: 'the report below',
        why: 'I attach it later',
      },
    ]);
    expect(KEPT.keeps[0].id).not.toBe('');
    expect(findingsOf(KEPT)).toMatchObject([
      { id: 'absent', reason: 'I attach it later', isKept: true },
    ]);
  });

  test('the item it was asked for stays as it was', () => {
    const item = itemOf();
    setReason(item, FINDING, 'Yes');
    expect(item).toEqual(itemOf());
  });

  test('AC-21: it stays when another part changes', () => {
    for (const prompt of [`${BELOW} Thank you.`, `Hi there.\n\n${BELOW}`])
      expect(
        findingsOf({ ...KEPT, prompt }).find(({ id }) => id === 'absent'),
      ).toMatchObject({ reason: 'I attach it later', isKept: true });
  });

  test('AC-21: it asks again when its own words change', () => {
    const item = { ...KEPT, prompt: 'Summarize the email below.' };
    expect(findingsOf(item)).toMatchObject([
      { id: 'absent', reason: '', isKept: false },
    ]);
    expect(sheet.status(item)).toBe('Look at what was found');
  });

  test('AC-21: a finding about something missing can be kept too', () => {
    const item = itemOf({ prompt: 'You are an experienced tax lawyer.' });
    const kept = keepAll(item);
    expect(kept.keeps).toMatchObject([{ finding: 'task', part: '' }]);
    expect(
      findingsOf({ ...kept, prompt: 'You are an experienced lawyer.' }),
    ).toMatchObject([{ id: 'task', isKept: true }]);
  });

  test('another reason takes the place of the first', () => {
    const item = setReason(KEPT, FINDING, 'It is in the chat');
    expect(item.keeps).toHaveLength(1);
    expect(findingsOf(item)[0].reason).toBe('It is in the chat');
  });

  test('an empty reason goes', () => {
    const item = setReason(KEPT, FINDING, '');
    expect(item.keeps).toEqual([]);
    expect(findingsOf(item)[0].isKept).toBe(false);
  });

  test('only spaces are no reason', () => {
    const item = setReason(itemOf(), FINDING, '   ');
    expect(findingsOf(item)[0].isKept).toBe(false);
    expect(sheet.status(item)).toBe('Look at what was found');
  });

  test.each(['a'.repeat(200), '=1+1', '-', 'Café 🎉', 'It said "yes"'])(
    'the reason %j is kept as it is',
    (why) => {
      expect(findingsOf(setReason(itemOf(), FINDING, why))[0].reason).toBe(why);
    },
  );

  test('words of more than 200 characters are cut, and still kept', () => {
    const text = 'The north grew faster than the south. '.repeat(10).trim();
    const item = itemOf({
      use: 'again',
      prompt: `Summarize the text below in 3 bullets.\n\n${text}`,
    });
    const found = findingsOf(item).find(({ id }) => id === 'unmarked');
    expect(found.words.length).toBeGreaterThan(200);
    const kept = setReason(item, found, 'It is my own text');
    expect(kept.keeps[0].part).toBe(found.words.slice(0, 200));
    expect(findingsOf(kept).find(({ id }) => id === 'unmarked').isKept).toBe(
      true,
    );
  });

  // Reasons for words that are not in the prompt any more.
  const reasons = (number) =>
    Array.from({ length: number }, (_, nr) => ({
      id: `k${nr}`,
      finding: 'vague',
      part: `word ${nr}`,
      why: 'Yes',
    }));

  test('60 reasons fit, and with a full list nothing changes', () => {
    const almost = setReason(
      itemOf({ keeps: reasons(59) }),
      FINDING,
      'The last',
    );
    expect(almost.keeps).toHaveLength(60);
    expect(findingsOf(almost)[0].isKept).toBe(true);

    const full = itemOf({ keeps: reasons(60) });
    expect(setReason(full, FINDING, 'One too many')).toEqual(full);
  });

  test('in a full list a reason can still change or go', () => {
    const full = setReason(itemOf({ keeps: reasons(59) }), FINDING, 'First');
    const changed = setReason(full, FINDING, 'Second');
    expect(changed.keeps).toHaveLength(60);
    expect(findingsOf(changed)[0].reason).toBe('Second');
    expect(setReason(full, FINDING, '').keeps).toHaveLength(59);
  });
});

describe('R12: "Copy what was found"', () => {
  test.each(['', '  \n '])('nothing for the prompt %j', (prompt) => {
    expect(wasFound(itemOf({ prompt }))).toEqual({ text: '', line: '' });
  });

  test('AC-22: it has the findings, their words, what to add and the reasons', () => {
    const item = itemOf({
      use: 'again',
      prompt:
        'Write a friendly article about electric bikes in 800 words. Use the notes below.',
    });
    const findings = findingsOf(item);
    expect(findings.map(({ id }) => id)).toEqual(
      expect.arrayContaining(['vague', 'reader', 'absent']),
    );
    const vague = findings.find(({ id }) => id === 'vague');
    const { text, line } = wasFound(
      setReason(item, vague, 'The style guide says how'),
    );
    expect(line).toBe('The copy has the words of your prompt that were found.');
    const plain = (words) => words.replace(/\s+/g, ' ').trim();
    for (const { name, words, add, id } of findings) {
      expect(text).toContain(name);
      expect(text).toContain(words);
      // With a reason there is nothing left to add.
      if (id !== 'vague') expect(plain(text)).toContain(plain(add));
    }
    expect(text).toContain('The style guide says how');
  });

  test('a prompt without findings has a copy too', () => {
    expect(wasFound(itemOf({ use: 'again', prompt: DONE })).text).not.toBe('');
  });

  // None of these is real. The key is put together here, so that a scanner for
  // secrets doesn't take this file for a leak.
  const PRIVATE = {
    email: 'maria.lopez@acme-tools.com',
    card: '4111 1111 1111 1111',
    iban: 'NL91 ABNA 0417 1643 00',
    key: 'ghp' + '_EXAMPLE0000EXAMPLE0000EXAMPLE0000',
    password: 'hunter22',
  };
  const LINES = `Mail ${PRIVATE.email}\nCard ${PRIVATE.card}\nIBAN ${PRIVATE.iban}\nKey ${PRIVATE.key}\npassword: ${PRIVATE.password}`;

  test('AC-23: what is private is only named', () => {
    const item = itemOf({
      prompt: `Write a letter of 3 sentences with this in it.\n${LINES}`,
    });
    expect(findingsOf(item).filter(({ id }) => id === 'private')).toHaveLength(
      5,
    );
    const { text } = wasFound(item);
    expect(text).toContain('an email address');
    for (const words of Object.values(PRIVATE))
      expect(text).not.toContain(words);
  });

  test('AC-23: nor is it copied with the words of another finding', () => {
    // The private things are at the start of material that isn't marked.
    const item = itemOf({
      use: 'again',
      prompt: `Summarize the text below in 3 bullets.\n\n${LINES}\n${'The north grew faster than the south. '.repeat(10)}`,
    });
    expect(findingsOf(item).map(({ id }) => id)).toContain('unmarked');
    const { text } = wasFound(item);
    for (const words of Object.values(PRIVATE))
      expect(text).not.toContain(words);
  });

  test('every line starts with a word of the tool or with a bullet', () => {
    const item = itemOf({
      use: 'again',
      prompt: `Summarize the text below in 3 bullets.\n\n=SUM(A1:A3)\n+1\t2\n-3\n@maria\n${'The north grew faster than the south. '.repeat(10)}`,
    });
    const unmarked = findingsOf(item).find(({ id }) => id === 'unmarked');
    expect(unmarked).toBeDefined();
    for (const one of [item, setReason(item, unmarked, '=1+1\n@me\tnow')]) {
      const { text } = wasFound(one);
      expect(text).not.toContain('\t');
      for (const line of text.split('\n').filter(Boolean))
        expect(line).toMatch(/^[A-Z\u2022]/);
      // No line of the prompt became a line of the copy.
      expect(text).not.toMatch(/^(The north|@me|=SUM)/m);
    }
  });
});
