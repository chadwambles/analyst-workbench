// The edges of R1, R3, R4, R7 and R9 in specs/ai-requirements.md.
import { describe, expect, test } from 'vitest';
import { csvRows } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, hasRoom, nextStep, sheet } from './logic.js';
import { fullName, isOlder, OWASP } from './owasp.js';
import { withRisk } from './risks.js';
import { addWords, missingTopics, TOPICS } from './topics.js';

const IDS = TOPICS.map(({ id }) => id);
const needed = (topic, parts) => ({
  topic,
  needed: 'yes',
  what: 'The form still works',
  who: 'Support team',
  ...parts,
});
const own = (name, parts) => needed('own', { name, ...parts });
const allTopics = (changes = {}) => IDS.map((id) => needed(id, changes[id]));
const unknownRisks = (changes = {}) =>
  OWASP.risks.map(({ code }) => ({
    risk: code,
    applies: 'unknown',
    ...changes[code],
  }));
const feature = (topics, risks = unknownRisks()) => ({
  ...createItem(sheet, 'f', ''),
  does: 'Answers questions about returns',
  who: 'Customers',
  topics: topics.map((parts, index) =>
    newRow(sheet, 'topics', `t${index + 1}`, parts),
  ),
  risks: risks.map((parts, index) =>
    newRow(sheet, 'risks', `r${index + 1}`, parts),
  ),
});

describe('R3: where the button goes', () => {
  test('without topics it adds the 13', () => {
    expect(nextStep(feature([])).goTo).toEqual({ press: 'Add the 13 topics' });
  });
  test('a topic without a choice', () => {
    const item = feature([
      needed('wrong'),
      own('In another language', { needed: '' }),
    ]);
    expect(sheet.status(item)).toBe('Look at every topic');
    expect(nextStep(item)).toEqual({
      message:
        'What should happen with "In another language"? If it doesn\'t matter here, choose "No" and say why.',
      action: 'Go to that topic',
      goTo: { row: 't2', part: 'needed' },
    });
  });
  test('a topic of your own without a name', () => {
    const item = feature([...allTopics(), own('  ')]);
    expect(sheet.status(item)).toBe('Look at every topic');
    expect(nextStep(item)).toEqual({
      message: 'Topic 14 has no name. What is it about?',
      action: 'Go to that topic',
      goTo: { row: 't14', part: 'name' },
    });
  });
  test('"A person takes over" with "No"', () => {
    const item = feature(
      allTopics({ person: { needed: 'no', why: 'It is small' } }),
    );
    expect(sheet.status(item)).toBe('Look at every topic');
    expect(nextStep(item)).toMatchObject({
      message:
        'Who can correct it, overrule it or switch it off? Every feature needs this one.',
      goTo: { row: 't8', part: 'needed' },
    });
  });
  test('a topic that is not needed, and one without words', () => {
    const why = feature([own('Smell', { needed: 'no' })]);
    expect(nextStep(why)).toMatchObject({
      message: 'Why doesn\'t "Smell" matter here? Someone will ask.',
      goTo: { row: 't1', part: 'why' },
    });
    const say = feature([own('Smell', { what: '' })]);
    expect(nextStep(say)).toMatchObject({
      message: 'What should happen with "Smell"?',
      goTo: { row: 't1', part: 'what' },
    });
  });
  test('"A person takes over" is not there', () => {
    const item = feature(allTopics().filter(({ topic }) => topic !== 'person'));
    expect(sheet.status(item)).toBe('Name who takes over');
    expect(nextStep(item)).toEqual({
      message:
        'Who can step in when it goes wrong? Every feature needs the topic "A person takes over".',
      action: 'Add the 1 that is missing',
      goTo: { press: 'Add the 1 that is missing' },
    });
  });
  test('"A person takes over" is not there, and has no room', () => {
    const item = feature(Array.from({ length: 40 }, () => own('Smell')));
    expect(nextStep(item)).toEqual({
      message:
        'Every feature needs the topic "A person takes over", and there is no room for it. Delete a few topics first.',
      action: 'Go to the last topic',
      goTo: { row: 't40', part: 'name' },
    });
  });

  test.each([
    ['wrong', { what: 'The user will notice' }, 'what', 'help them see it?'],
    [
      'wrong',
      { what: 'The AI is always right' },
      'what',
      'Every AI is wrong sometimes.',
    ],
    ['after', { who: '' }, 'who', 'team or a role'],
    [
      'alone',
      { what: 'It can send a message' },
      'what',
      'Up to which amount, and how many a day?',
    ],
    [
      'good',
      { what: '19 of 20 answers are right' },
      'test',
      'How will you find out if it gets',
    ],
    [
      'wrong',
      { what: 'The AI must be accurate' },
      'what',
      '"The AI must be accurate" has no number.',
    ],
  ])('what was found at "%s": %o', (topic, parts, part, words) => {
    const item = feature(allTopics({ [topic]: parts }));
    const { message, goTo } = nextStep(item);
    expect(sheet.status(item)).toBe('Look at what was found');
    expect(message).toContain(words);
    expect(goTo).toEqual({ row: `t${IDS.indexOf(topic) + 1}`, part });
  });
  test('what was found and has a reason is passed over', () => {
    const what = 'The AI must be accurate';
    const item = feature(
      allTopics({ wrong: { what, why: 'We measure it' }, old: { what } }),
    );
    expect(nextStep(item).goTo).toEqual({ row: 't5', part: 'what' });
  });

  test.each([
    [{ applies: '' }, 'applies', 'Go to "Known risks"'],
    [{ applies: 'yes' }, 'what', 'Go to that risk'],
    [{ applies: 'no' }, 'why', 'Go to that risk'],
  ])('the last risk with %o', (parts, part, action) => {
    const risks = unknownRisks({ 'LLM10:2026': parts });
    expect(nextStep(feature(allTopics(), risks))).toMatchObject({
      action,
      goTo: { within: 'risks', row: 'LLM10:2026', part },
    });
  });
  test('the question about a risk that does not apply', () => {
    const risks = unknownRisks({ 'LLM10:2026': { applies: 'no' } });
    expect(nextStep(feature(allTopics(), risks)).message).toBe(
      "Why doesn't this risk apply?",
    );
  });
  test('risks that were never opened are left too', () => {
    // Three of the ten have their answer from a topic.
    const item = feature(allTopics(), []);
    expect(sheet.status(item)).toBe('Go through the risks');
    expect(nextStep(item)).toEqual({
      message:
        '7 of the 10 known risks are left. Which private or secret things can it get at, and who could see them in an answer or in a log?',
      action: 'Go to "Known risks"',
      goTo: { within: 'risks', row: 'LLM02:2026', part: 'applies' },
    });
  });
});

test('R4: the three counts can be told apart', () => {
  const what = 'The AI must be accurate';
  const item = feature([
    own('One', { needed: '' }),
    own('Two', { what }),
    own('Three', { what }),
    own('Four', { what, why: 'We measure it in spring' }),
  ]);
  expect(counts(item)).toEqual([
    { id: 'requirements', count: 3, words: 'requirements' },
    { id: 'toAnswer', count: 1, words: 'to answer' },
    { id: 'toLookAt', count: 2, words: 'to look at' },
  ]);
  expect(counts(feature([own('Two', { what })]))[2]).toEqual({
    id: 'toLookAt',
    count: 1,
    words: 'to look at',
  });
});

describe('R7: adding what is missing', () => {
  test('up to 40 topics fit', () => {
    const ofMine = (length) => Array.from({ length }, () => own('Smell'));
    expect(hasRoom(feature(ofMine(27)))).toBe(true);
    expect(hasRoom(feature(ofMine(28)))).toBe(false);
    expect(hasRoom(feature([...allTopics(), ...ofMine(27)]))).toBe(true);
  });
  test('the button says how many', () => {
    const words = (topics) => addWords(missingTopics({ topics }));
    expect(words([])).toBe('Add the 13 topics');
    expect(words([needed('down')])).toBe('Add the 12 that are missing');
    expect(words(allTopics().slice(1))).toBe('Add the 1 that is missing');
  });
});

describe('R9: answering a risk', () => {
  const start = () =>
    feature(
      [],
      [
        { risk: 'LLM02:2026', applies: 'yes', what: 'No names' },
        { risk: 'LLM04:2026', applies: 'yes', what: 'We know who makes it' },
      ],
    );
  test('the first answer gives it a row with nothing else in it', () => {
    const item = start();
    expect(withRisk(item, 'LLM06:2026', 'applies', 'unknown', 'new').risks)
      // The others stay as they were.
      .toEqual([
        ...item.risks,
        {
          id: 'new',
          risk: 'LLM06:2026',
          applies: 'unknown',
          what: '',
          why: '',
        },
      ]);
  });
  test('the text goes along with another answer, and only there', () => {
    const item = start();
    expect(withRisk(item, 'LLM04:2026', 'applies', 'no', 'new').risks).toEqual([
      item.risks[0],
      {
        ...item.risks[1],
        applies: 'no',
        what: '',
        why: 'We know who makes it',
      },
    ]);
  });
  test('what is typed stays as it is typed', () => {
    const { risks } = withRisk(start(), 'LLM04:2026', 'what', ' ', 'new');
    expect(risks[1].what).toBe(' ');
  });
});

test('R9: which codes are from the list of 2025', () => {
  expect(
    ['LLM01:2025', 'LLM10:2025', 'LLM01:2026', 'LLM11:2025'].map(isOlder),
  ).toEqual([true, true, false, false]);
  expect(fullName('LLM07:2025')).toBe('LLM07:2025 System Prompt Leakage');
  expect(fullName('LLM11:2025')).toBe('LLM11:2025');
});

test('Exports: the CSV has what was found at each topic, without what is kept', () => {
  const what = 'The AI must be accurate. The user will notice.';
  const item = feature(
    [
      needed('wrong', { what }),
      needed('down'),
      own('Smell', { what, why: 'We measure it in spring' }),
    ],
    [],
  );
  const rows = csvRows(sheet, { features: [item], selectedId: null });
  expect(rows.map((row) => row.found)).toEqual([
    'How often, and how do you measure it? People often trust an answer that sounds sure, also when it is wrong. What does the feature do to help them see it?',
    '',
    '',
  ]);
});
