import { describe, expect, test } from 'vitest';
import { rowsOf } from '../../lib/readCsv.js';
import { fromCsv } from '../../lib/sheet/in.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet as checker } from '../requirement-checker/logic.js';
import { matricesFromCsv } from '../traceability-matrix/import.js';
import { sheet } from './logic.js';
import {
  checkerCsv,
  matrixCsv,
  openQuestionsOf,
  requirementsOf,
  requirementsText,
} from './requirements.js';

// The three topics that a risk can take its answer from are only in the tests that say so.
const feature = (topics, risks = [], title = 'Answers about returns') => ({
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  title,
  topics: topics.map((topic, index) =>
    newRow(sheet, 'topics', `t${index + 1}`, { needed: 'yes', ...topic }),
  ),
  risks: risks.map((risk, index) =>
    newRow(sheet, 'risks', `r${index + 1}`, risk),
  ),
});
const own = (name, what, parts = {}) => ({
  topic: 'own',
  name,
  what,
  ...parts,
});
const DOWN = {
  topic: 'down',
  what: 'The form still works, and a person reads it within a day',
  measure: 'A test each month',
  who: 'Support team',
};
const MIXED = feature(
  [
    DOWN,
    { topic: 'old', needed: 'no', what: 'Left over', why: 'It never changes' },
    own('Language', 'It answers in Dutch and in English'),
    { topic: 'slow', needed: 'yes', what: '   ' },
    { topic: 'says', needed: '', what: 'Not chosen yet' },
    { topic: 'kept', what: 'Questions stay for 30 days' },
  ],
  [
    {
      risk: 'LLM02:2026',
      applies: 'yes',
      what: 'It can only read the policy',
    },
    { risk: 'LLM04:2026', applies: 'no', why: 'We made the model' },
    { risk: 'LLM05:2026', applies: 'yes', what: '' },
    { risk: 'LLM06:2026', applies: 'unknown' },
    {
      risk: 'LLM08:2026',
      applies: 'yes',
      what: 'The instructions have no secrets',
    },
  ],
);

describe('AC-13: the numbered requirements', () => {
  test('AC-13: they are what is needed and has words, in the order of the page', () => {
    expect(
      requirementsOf(MIXED).map(({ number, source }) => [number, source]),
    ).toEqual([
      ['AI-1', 't1'],
      ['AI-2', 't3'],
      ['AI-3', 't6'],
      ['AI-4', 'r1'],
      ['AI-5', 'r5'],
    ]);
  });

  test('AC-13: one has the topic in front, and how it is measured and who behind', () => {
    // The spec has the same words with a small letter, so capitals don't count here.
    expect(requirementsOf(MIXED)[0].text.toLowerCase()).toBe(
      'when it is down: the form still works, and a person reads it within a day. measured by: a test each month. who: support team.',
    );
  });

  test('AC-13: the words are those of the visitor', () => {
    const texts = requirementsOf(MIXED).map(({ text }) => text.toLowerCase());
    expect(texts[1]).toContain('language');
    expect(texts[1]).toContain('it answers in dutch and in english');
    expect(texts[1]).not.toMatch(/measured by|who:/);
    expect(texts[2]).toContain('questions stay for 30 days');
    expect(texts[3]).toContain('it can only read the policy');
    expect(texts[4]).toContain('the instructions have no secrets');
  });

  test("AC-13: what isn't needed isn't there", () => {
    const text = requirementsText(MIXED);
    for (const words of [
      'Left over',
      'It never changes',
      'Not chosen yet',
      'We made the model',
    ]) {
      expect(text).not.toContain(words);
    }
  });

  test('R10: the numbers follow the order when a topic is taken out', () => {
    const fewer = { ...MIXED, topics: MIXED.topics.slice(1) };
    expect(
      requirementsOf(fewer).map(({ number, source }) => [number, source]),
    ).toEqual([
      ['AI-1', 't3'],
      ['AI-2', 't6'],
      ['AI-3', 'r1'],
      ['AI-4', 'r5'],
    ]);
  });

  test('R10: an empty feature has none', () => {
    expect(requirementsOf(feature([]))).toEqual([]);
    expect(openQuestionsOf(feature([]))).toEqual([]);
  });
});

describe('AC-12: the open questions', () => {
  test('AC-12: a risk with "Yes" and no words is one, in the words of the spec', () => {
    const item = feature(
      [DOWN],
      [{ risk: 'LLM02:2026', applies: 'yes', what: '  ' }],
    );
    const words =
      'LLM02:2026 Sensitive Information Disclosure applies, and nothing is written down yet.';
    expect(openQuestionsOf(item)).toEqual([words]);
    expect(requirementsOf(item)).toHaveLength(1);
    expect(requirementsText(item)).toContain(words);
  });

  test('R9: "I don\'t know" is one too, and "No" is not', () => {
    const questions = openQuestionsOf(MIXED);
    const risks = questions.filter((words) => words.startsWith('LLM'));
    expect(risks).toHaveLength(2);
    expect(risks[0]).toContain('LLM05:2026 Data and Model Poisoning');
    expect(risks[1]).toContain('LLM06:2026');
  });

  test('AC-12: the copied list has them under the requirements', () => {
    const text = requirementsText(MIXED);
    const places = [
      ...requirementsOf(MIXED).flatMap((one) => [one.number, one.text]),
      ...openQuestionsOf(MIXED),
    ].map((words) => text.indexOf(words));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });
});

const headerOf = (csv) => csv.replace(/^\uFEFF/, '').split(/\r?\n/)[0];
// What each tool has after its own import: [[reference, text]].
const inChecker = (item) => {
  const read = fromCsv(checker, checkerCsv(item));
  expect(read).toMatchObject({ unused: [], unnamed: false });
  expect(read.found).toHaveLength(1);
  expect(read.found[0].problem).toBeUndefined();
  expect(read.found[0].title).toBe(item.title);
  return read.found[0].value.requirements.map(({ ref, text }) => [ref, text]);
};
const inMatrix = (item) => {
  const read = matricesFromCsv(matrixCsv(item));
  expect(read).toMatchObject({ unused: [], unnamed: false });
  expect(read.found).toHaveLength(1);
  expect(read.found[0].problem).toBeUndefined();
  expect(read.found[0].title).toBe(item.title);
  const { requirements, stories, tests } = read.found[0].value;
  expect([stories, tests]).toEqual([[], []]);
  return requirements.map(({ reference, text }) => [reference, text]);
};
const TOOLS = [
  ['requirement checker', inChecker, 500],
  ['traceability matrix', inMatrix, 240],
];

describe('AC-14: the files for two other tools', () => {
  test('AC-14: they have the columns of the spec', () => {
    expect(headerOf(checkerCsv(MIXED))).toBe('list,requirement,reference');
    expect(headerOf(matrixCsv(MIXED))).toBe('matrix,kind,reference,text');
    const [, ...rows] = [
      ...rowsOf(matrixCsv(MIXED).replace(/^\uFEFF/, ''), ','),
    ];
    expect(rows.map(({ cells }) => cells[1].toLowerCase())).toEqual(
      Array(5).fill('requirement'),
    );
  });

  test.each(TOOLS)('AC-14: the %s takes all of them', (_, read) => {
    expect(read(MIXED)).toEqual(
      requirementsOf(MIXED).map(({ number, text }) => [number, text]),
    );
  });

  test.each(TOOLS)('AC-14: the %s takes odd text', (_, read) => {
    const item = feature(
      [
        own('One', 'It says "no", always, and \'never\' yes'),
        own('=1+1', '=1+1'),
        own('-5', '+3 | @home'),
        own('Où', 'Café \u{1F680} <b> *star*'),
      ],
      [],
      '=Returns, "new"',
    );
    expect(read(item)).toEqual(
      requirementsOf(item).map(({ number, text }) => [number, text]),
    );
  });

  test.each(TOOLS)('AC-14: the %s takes 50 requirements', (_, read) => {
    // 40 topics and 10 risks that no topic answers
    const item = feature(
      Array.from({ length: 40 }, (_one, nr) => own(`Topic ${nr}`, 'It works')),
      Array.from({ length: 10 }, (_one, nr) => ({
        risk: `LLM${String(nr + 1).padStart(2, '0')}:2026`,
        applies: 'yes',
        what: 'We look at it each month',
      })),
    );
    const rows = read(item);
    expect(rows).toHaveLength(50);
    expect(rows[49][0]).toBe('AI-50');
  });
});

describe('AC-15: a requirement that is too long for a file', () => {
  // A feature whose first requirement has exactly this many characters.
  const ofLength = (length, word = 'word ') => {
    const make = (what) => feature([own('Long', what), DOWN]);
    const around = requirementsOf(make('abc'))[0].text.length - 3;
    const size = length - around;
    const what = `${word
      .repeat(size)
      .slice(0, size - 1)
      .replace(/ $/, 'x')}x`;
    const item = make(what);
    expect(requirementsOf(item)[0].text).toHaveLength(length);
    return item;
  };
  const expectParts = (rows, whole, limit) => {
    const parts = rows.filter(([ref]) => ref.startsWith('AI-1'));
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.map(([ref]) => ref)).toEqual(
      parts.map((_, index) => `AI-1${'abcdefgh'[index]}`),
    );
    for (const [, text] of parts) {
      expect(text.length).toBeLessThanOrEqual(limit);
      expect(text.trim()).not.toBe('');
    }
    expect(parts.map(([, text]) => text.trim()).join(' ')).toBe(whole);
  };

  test.each(TOOLS)(
    'AC-15: what just fits the %s stays one',
    (_, read, limit) => {
      const item = ofLength(limit);
      expect(read(item).map(([ref]) => ref)).toEqual(['AI-1', 'AI-2']);
      expect(read(item)[0][1]).toBe(requirementsOf(item)[0].text);
    },
  );

  test.each(TOOLS)(
    'AC-15: one more for the %s gives a and b',
    (_, read, limit) => {
      const item = ofLength(limit + 1);
      const rows = read(item);
      expect(rows.map(([ref]) => ref)).toEqual(['AI-1a', 'AI-1b', 'AI-2']);
      expectParts(rows, requirementsOf(item)[0].text, limit);
    },
  );

  const LONGEST = {
    what: 'The form still works and a person reads it soon '
      .repeat(11)
      .slice(0, 500)
      .trim(),
    measure: 'A test in each month of the year '.repeat(7).slice(0, 200).trim(),
    who: 'The support team in Utrecht '.repeat(5).slice(0, 120).trim(),
  };

  test.each(TOOLS)(
    'AC-15: the longest one is whole in the %s',
    (_, read, limit) => {
      const item = feature([own('Long', LONGEST.what, LONGEST), DOWN]);
      const rows = read(item);
      expectParts(rows, requirementsOf(item)[0].text, limit);
      expect(rows.at(-1)[0]).toBe('AI-2');
    },
  );

  // A part can start with a sign that a spreadsheet takes for a formula.
  test.each(TOOLS)(
    'AC-15: parts of only "=1+1" are whole in the %s',
    (_, read, limit) => {
      const what = '=1+1 '.repeat(100).trim();
      const item = feature([own('Long', what, { measure: LONGEST.measure })]);
      expectParts(read(item), requirementsOf(item)[0].text, limit);
    },
  );

  test.each(TOOLS)(
    'AC-15: a word that is too long loses nothing in the %s',
    (_, read, limit) => {
      const item = feature([
        own('Long', 'x'.repeat(500), { measure: 'y'.repeat(200) }),
      ]);
      const rows = read(item);
      const whole = requirementsOf(item)[0].text;
      for (const [, text] of rows) {
        expect(text.length).toBeLessThanOrEqual(limit);
      }
      expect(
        rows
          .map(([, text]) => text)
          .join('')
          .replace(/\s/g, ''),
      ).toBe(whole.replace(/\s/g, ''));
    },
  );

  test('AC-15: the copied list has it in one piece', () => {
    const item = feature([own('Long', LONGEST.what, LONGEST)]);
    expect(requirementsText(item)).toContain(requirementsOf(item)[0].text);
    expect(requirementsText(item)).not.toContain('AI-1a');
  });
});
