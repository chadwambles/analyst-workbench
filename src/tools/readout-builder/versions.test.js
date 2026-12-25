import { describe, expect, test } from 'vitest';
import { UNTITLED } from './logic.js';
import { factsOf, readoutOf } from './testReadouts.js';
import { canCopy, countWords, versionOf, versionText } from './versions.js';

const copy = (parts, reader = 'sponsor') =>
  versionText(readoutOf(parts), reader, UNTITLED);

test('both versions of one readout, as the spec shows them', () => {
  expect(copy()).toBe(`Online returns pilot
As of May 14, 2027

Bottom line: Online returns work in three of five stores.

Decision needed by May 20: Decide whether we open in all five stores or in three.

Problems
- Returns in two stores take a week longer to pay back. Two of five stores can't scan the new labels.

Going well
- Fewer customers call about their money. Refunds in the other three stores take two days, down from nine.`);
  expect(copy({}, 'team')).toBe(`Online returns pilot
As of May 14, 2027

Bottom line: Online returns work in three of five stores.

Problems
- Two of five stores can't scan the new labels. Test the scanner update in one store first.

Going well
- Refunds in the other three stores take two days, down from nine. Keep the new steps as they are.

We asked the sponsor for a decision by May 20: Decide whether we open in all five stores or in three.`);
});

describe('what is needed', () => {
  const lines = (parts) =>
    ['sponsor', 'team'].map((reader) =>
      copy(parts, reader)
        .split('\n')
        .find((line) => /needed|asked/.test(line)),
    );
  test.each([
    [
      { need: 'help', needWhat: 'Find a tester', needBy: 'Friday' },
      'Help needed by Friday: Find a tester.',
      'We asked the sponsor for help by Friday: Find a tester.',
    ],
    [{ need: 'nothing' }, 'Nothing needed from you right now.', undefined],
    [{ need: '' }, undefined, undefined],
    [{ needWhat: ' ' }, undefined, undefined],
    [
      { needWhat: 'Choose', needBy: '' },
      'Decision needed: Choose.',
      'We asked the sponsor for a decision: Choose.',
    ],
    [
      { needWhat: 'Choose', needBy: 'By ' },
      'Decision needed: Choose.',
      'We asked the sponsor for a decision: Choose.',
    ],
    [
      { needWhat: 'Choose', needBy: 'By 20 May.' },
      'Decision needed by 20 May: Choose.',
      'We asked the sponsor for a decision by 20 May: Choose.',
    ],
  ])('%o', (parts, sponsor, team) => {
    expect(lines(parts)).toEqual([sponsor, team]);
  });
});

test('on screen, a need says what is still missing', () => {
  const need = (parts, reader) => versionOf(readoutOf(parts), reader).need;
  expect(need({ need: '' }, 'sponsor')).toEqual({
    lead: 'What is needed from you',
  });
  expect(need({ need: '' }, 'team')).toBeNull();
  expect(need({ needWhat: '' }, 'team')).toEqual({
    lead: 'We asked the sponsor for a decision by May 20',
    words: '',
  });
});

test('nobody gets what is only for the other, or a reason', () => {
  const parts = {
    noProblemReason: 'secret reason one',
    oneVersionReason: 'secret reason two',
    facts: factsOf(
      'S fact | problem | sponsor | S meaning | left over for the team',
      'T fact | know | team | left over for the sponsor | T meaning',
      'Both | good | both | for S | for T',
    ),
  };
  const [sponsor, team] = [copy(parts), copy(parts, 'team')];
  expect(sponsor).not.toMatch(/T fact|T meaning|for T|left over|secret/);
  expect(team).not.toMatch(/S fact|S meaning|for S|left over|secret/);
  expect(sponsor).toContain('- S meaning. S fact.');
  expect(team).toContain('- T fact. T meaning.');
});

test('problems come first, and a heading without facts is left out', () => {
  const { groups } = versionOf(
    readoutOf({
      facts: factsOf('A', 'B | know', 'C | know', 'D | problem'),
    }),
    'team',
  );
  expect(
    groups.map(({ heading, points }) => [heading, points.map(({ id }) => id)]),
  ).toEqual([
    ['Problems', ['f4']],
    ['Worth knowing', ['f2', 'f3']],
    ['No kind yet', ['f1']],
  ]);
});

test('each sentence ends once', () => {
  const facts = factsOf(
    'It works. | problem | both | Really? | Go!',
    'Wait… | good | both | It costs 3. | No end',
  );
  expect(copy({ facts })).toContain('- Really? It works.\n');
  expect(copy({ facts })).toContain('- It costs 3. Wait…');
  expect(copy({ facts }, 'team')).toContain('- Wait… No end.');
});

test('a copy has no words of the tool for what is missing', () => {
  const text = copy({
    title: UNTITLED,
    asOf: '',
    bottomLine: '',
    need: '',
    facts: factsOf('A fact', ' | problem | both | Meaning alone'),
  });
  expect(text).toBe('Other facts\n- A fact.');
});

test('the words are those of the copy, without the dashes in front', () => {
  const parts = {
    asOf: '',
    bottomLine: '',
    need: '',
    facts: factsOf('Two words | problem | both | - three | x'),
  };
  // Online returns pilot, Problems, "- three.", Two words.
  expect(countWords(readoutOf(parts), 'sponsor', UNTITLED)).toBe(8);
  expect(
    countWords(readoutOf({ ...parts, title: '- Pilot' }), 'sponsor', UNTITLED),
  ).toBe(7);
  expect(countWords(readoutOf({ facts: [] }), 'sponsor', UNTITLED)).toBe(0);
});

test('a version needs a fact with words before it can be copied', () => {
  const can = (...lines) =>
    ['sponsor', 'team'].map((reader) =>
      canCopy(readoutOf({ facts: factsOf(...lines) }), reader),
    );
  expect(can()).toEqual([false, false]);
  expect(can(' | problem | both | a | b')).toEqual([false, false]);
  expect(can('A | | team')).toEqual([false, true]);
  expect(can('A')).toEqual([true, true]);
});

test('a line break is a space, and only the end of a text ends it', () => {
  const text = copy({
    asOf: '14 May \n\n 2027',
    bottomLine: 'Version 2.0\nworks',
    facts: factsOf('Is it? Yes | good | both | Saves 1.5 days'),
  });
  expect(text).toContain('As of 14 May 2027\n');
  expect(text).toContain('Bottom line: Version 2.0 works.\n');
  expect(text).toContain('- Saves 1.5 days. Is it? Yes.');
});

test.each([
  ['By   20 May', '20 May'],
  ['20 May .', '20 May'],
  ['Friday, by noon', 'Friday, by noon'],
  ['approx. 20 May', 'approx. 20 May'],
  ['bylaw day', 'bylaw day'],
])('the date "%s" is said as "by %s"', (needBy, words) => {
  expect(copy({ needBy })).toContain(
    `\nDecision needed by ${words}: Decide whether`,
  );
});

test('on screen, each part of a fact has a name, also when it is empty', () => {
  const parts = { facts: factsOf('A | good | both') };
  const read = (reader) =>
    versionOf(readoutOf(parts), reader).groups[0].points[0].parts;
  const fact = { name: 'Fact', words: 'A.' };
  const meaning = { name: 'What it means for you', words: '' };
  expect(read('sponsor')).toEqual([meaning, fact]);
  expect(read('team')).toEqual([fact, meaning]);
});
