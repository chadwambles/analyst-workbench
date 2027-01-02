import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import {
  findingsOf,
  isFullOfReasons,
  nextStep,
  setReason,
  sheet,
  wasFound,
  withoutOldPrivate,
  withoutOldReasons,
} from './logic.js';

const itemOf = (parts) => ({
  ...createItem(sheet, 'p1', '2027-05-20T09:00:00.000Z'),
  title: 'Weekly report',
  use: 'again',
  ...parts,
});
const idsOf = (item) => findingsOf(item).map(({ id }) => id);
const keep = (finding, part, why = 'Yes', id = finding) => ({
  id,
  finding,
  part,
  why,
});
const BELOW = 'Summarize the report below.';
const HAS_WORDS = 'The copy has the words of your prompt that were found.';
const NO_WORDS = 'The copy has no words of your prompt.';

test('R7: without an answer to "What is it for?" only what is private is shown', () => {
  const prompt = `${BELOW} Mail it to ann@acme.com.`;
  expect(idsOf(itemOf({ use: '', prompt }))).toEqual(['private']);
  expect(idsOf(itemOf({ use: 'once', prompt }))).toEqual(['absent', 'private']);
});

describe('the name that the screen knows a finding by', () => {
  const keysOf = (prompt) =>
    findingsOf(itemOf({ prompt })).map(({ key }) => key);

  test('it has the kind, the words and which one of the same it is', () => {
    expect(
      keysOf(
        'Write a friendly reply to {{email}}. Write a friendly title for it.',
      ),
    ).toEqual(['vague-friendly-1', 'vague-friendly-2']);
  });
  test('it stays when something is put before it', () => {
    const [key] = keysOf('Write a friendly reply to {{email}}.');
    expect(keysOf('Write a friendly reply to {{email}} in 3 lines.')).toEqual([
      key,
    ]);
  });
});

describe('R11: each reason is for one finding', () => {
  const CHECK = itemOf({ prompt: 'Check {{contract}}.' });

  test('two findings without words do not share one', () => {
    const [form, unsure] = findingsOf(CHECK);
    expect([form.words, unsure.words]).toEqual(['', '']);
    const one = setReason(CHECK, unsure, 'It always has it');
    expect(findingsOf(one).map(({ id, reason }) => [id, reason])).toEqual([
      ['form', ''],
      ['unsure', 'It always has it'],
    ]);
  });
  test('changing one leaves the other', () => {
    const [form, unsure] = findingsOf(CHECK);
    const both = setReason(setReason(CHECK, form, 'One'), unsure, 'Two');
    expect(
      findingsOf(setReason(both, unsure, 'Three')).map(({ reason }) => reason),
    ).toEqual(['One', 'Three']);
  });
  test('the list is full at 60', () => {
    const keeps = (length) =>
      Array.from({ length }, (_, nr) => keep('vague', `word ${nr}`));
    expect(isFullOfReasons({ keeps: keeps(59) })).toBe(false);
    expect(isFullOfReasons({ keeps: keeps(60) })).toBe(true);
  });
});

describe('reasons for words that are gone', () => {
  const USED = keep('absent', 'the report below');

  test('only those go', () => {
    const item = itemOf({
      prompt: BELOW,
      keeps: [USED, keep('vague', 'friendly')],
    });
    expect(withoutOldReasons(item)).toEqual({ ...item, keeps: [USED] });
  });
  test('with nothing to take out it is the same item', () => {
    const item = itemOf({ prompt: BELOW, keeps: [USED] });
    expect(withoutOldReasons(item)).toBe(item);
    expect(withoutOldPrivate(item)).toBe(item);
  });
  test.each([
    ['what was private', keep('private', 'hunter22')],
    ['a piece of the material', keep('unmarked', 'The shop was closed')],
    ['words with an address in them', keep('absent', 'ann@acme.com below')],
    ['an address in the reason', keep('vague', 'kind', 'Ask ann@acme.com')],
  ])('before a file is made, %s goes', (_, gone) => {
    const item = itemOf({ prompt: BELOW, keeps: [USED, gone] });
    expect(withoutOldPrivate(item).keeps).toEqual([USED]);
  });
  test('before a file is made, what is not private stays', () => {
    const old = keep('vague', 'friendly', 'The\nstyle guide says it');
    const item = itemOf({ prompt: BELOW, keeps: [old] });
    expect(withoutOldPrivate(item)).toBe(item);
  });
});

describe('R3: where the callout goes', () => {
  test('to the words', () => {
    expect(nextStep(itemOf({ prompt: BELOW })).goTo).toEqual({
      place: 'absent-the report below-1',
      marks: [{ from: 10, to: 26 }],
    });
  });
  test('to both places of a pair', () => {
    const prompt = 'Reply to {{mail}} in one sentence. Explain it in detail.';
    const at = (words) => ({
      from: prompt.indexOf(words),
      to: prompt.indexOf(words) + words.length,
    });
    expect(nextStep(itemOf({ prompt })).goTo).toEqual({
      place: 'clash-one sentence-1',
      marks: [at('one sentence'), at('in detail')],
    });
  });
  test('what is missing has no place in the prompt', () => {
    expect(
      nextStep(itemOf({ prompt: 'You are an experienced lawyer.' })).goTo,
    ).toEqual({ place: 'task--1' });
  });
});

describe('R12: the words of the copy', () => {
  const copy = (lines) =>
    `What was found in "Weekly report"\n\n${lines.join('\n')}\n\nThese are written rules, not AI.\n`;
  const PROSE = `${'The north grew faster than the south. '.repeat(10)}`.trim();

  test.each([
    [
      'nothing found',
      'Translate {{letter}} to Dutch.',
      ['\u2022 The rules found nothing.'],
      NO_WORDS,
    ],
    [
      'only what is private',
      'Translate the letter of ann@acme.com to Dutch: we are closed.',
      ['\u2022 Maybe private: an email address'],
      NO_WORDS,
    ],
    [
      'only something missing',
      'You are an experienced lawyer.',
      [
        '\u2022 No clear task',
        'To add: Your task: [say what the AI has to do].',
      ],
      NO_WORDS,
    ],
    [
      'a pair, with nothing to add',
      'Reply to {{mail}} in one sentence. Explain it in detail.',
      [
        '\u2022 Two instructions that don\'t go together: "one sentence" and "in detail"',
      ],
      HAS_WORDS,
    ],
    [
      'the name of the material in what to add',
      'Find the end date in {{lease}}.',
      [
        "\u2022 What to do when it doesn't know",
        'To add: If the lease doesn\'t have the answer, write "Not in the lease".',
      ],
      HAS_WORDS,
    ],
    [
      'material without marks',
      `Translate the text below to Dutch.\n\n${PROSE}`,
      [`\u2022 Material that isn't marked: ${PROSE.length} characters`],
      NO_WORDS,
    ],
  ])('%s', (_, prompt, lines, line) => {
    expect(wasFound(itemOf({ prompt }))).toEqual({ text: copy(lines), line });
  });

  test('a reason is somebody\u2019s words too', () => {
    const item = itemOf({ prompt: 'You are an experienced lawyer.' });
    expect(wasFound(setReason(item, findingsOf(item)[0], 'A role'))).toEqual({
      text: copy(['\u2022 No clear task', 'Fine because: A role']),
      line: HAS_WORDS,
    });
  });
});

describe('what the files and the list say', () => {
  test.each([
    ['', '', true],
    ['', ' \n', true],
    ['once', '', false],
    ['', BELOW, false],
    ['again', BELOW, false],
  ])('use %j and prompt %j has nothing in it: %s', (use, prompt, isNothing) => {
    expect(sheet.nothing.when(itemOf({ use, prompt }))).toBe(isNothing);
  });
  test('the CSV names what is still open', () => {
    const { found } = sheet.worked.fields;
    const item = itemOf({ prompt: 'Check {{contract}}.' });
    expect(found(item)).toBe(
      "No form for the answer; What to do when it doesn't know",
    );
    expect(found(setReason(item, findingsOf(item)[0], 'Yes'))).toBe(
      "What to do when it doesn't know",
    );
  });
});

test('many prompts after each other each keep their own findings', () => {
  for (let nr = 0; nr < 130; nr += 1)
    expect(
      idsOf(itemOf({ prompt: `Translate {{letter}} ${nr} to Dutch.` })),
    ).toEqual([]);
  expect(idsOf(itemOf({ prompt: BELOW }))).toContain('absent');
});
