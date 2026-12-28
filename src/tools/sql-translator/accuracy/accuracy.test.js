import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  asked,
  databasesOf,
  listed,
  listsOfReading,
  listsOfWords,
  readJson,
  resultsOf,
} from './run.js';

// Rule R19 in specs/sql-translator.md. The questions were written by somebody who never
// saw the code. "open" is for building with, and so are the practice sets that came later.
// "closed" was opened once, when the rules were done. README.md has how that went.
const SETS = [
  ['open', 'databases.json', 'open.json'],
  ['closed', 'databases.json', 'closed.json'],
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((nr) => [
    `practice ${nr}`,
    `practice/databases-${nr}.json`,
    `practice/questions-${nr}.json`,
  ]),
];
// Where the answer that came with the question can be argued with.
const DISPUTED = {
  // The answer has a count beside each region. The question asks for the regions.
  'practice 1': ['p068'],
  // It should ask which date, and "signed up" is the name of one of them.
  'practice 2': ['r076'],
  // Only one table in the question has a date. The average of the rows of each pupil.
  'practice 4': ['t061', 't111'],
};

describe.each(SETS)('the questions of %s', (name, databases, questions) => {
  const all = readJson(databases);
  let own = {};
  let results = [];

  beforeAll(async () => {
    own = await databasesOf(all);
    results = await resultsOf(readJson(questions), own);
  }, 120_000);
  afterAll(() => Promise.all(Object.values(own).map(({ close }) => close())));

  test('AC-51, AC-72: no answer is wrong', () => {
    const wrong = results
      .filter(({ result }) => result === 'wrong')
      .map(({ question }) => question.id);
    expect(wrong).toEqual(DISPUTED[name] ?? []);
  });

  test('AC-74: none that should be asked about or turned down gives SQL', () => {
    const given = results
      .filter(({ question }) => question.expect !== 'sql')
      .filter(({ reading }) => reading.sql !== null)
      .map(({ question }) => question.id);
    expect(given.filter((id) => !DISPUTED[name]?.includes(id))).toEqual([]);
  });
});

// Parts of two questions put together, as somebody has it halfway through typing.
test('AC-51: no question, however odd, makes it stop with an error', () => {
  // These did once.
  const twice = 'does each doctor have patients does each doctor have';
  for (const [nr, db, question, answers] of [
    [...[1, 'clinic', twice], [{ words: 'doctors', means: 'appointments' }]],
    [2, 'letting', 'how many repiars average repair cost per unit', []],
  ]) {
    const all = readJson(`practice/databases-${nr}.json`);
    const own = all.find(({ id }) => id === db);
    expect(() =>
      asked({ question, answers }, listed(own), 'postgresql'),
    ).not.toThrow();
  }
  let seed = 7;
  const pick = (most) => {
    seed = (seed * 48271) % 2147483647;
    return seed % most;
  };
  for (const [, databases, questions] of SETS) {
    const all = readJson(databases);
    const asks = readJson(questions);
    for (let many = 0; many < 100; many += 1) {
      const one = asks[pick(asks.length)];
      const same = asks.filter(({ db }) => db === one.db);
      const words = one.question.split(' ');
      const others = same[pick(same.length)].question.split(' ');
      const question = [
        ...words.slice(pick(2), pick(words.length) + 2),
        ...others.slice(pick(others.length)),
      ].join(' ');
      const tables = listed(all.find(({ id }) => id === one.db));
      expect(
        () => asked({ ...one, question }, tables, 'postgresql'),
        `${one.db}: ${question}`,
      ).not.toThrow();
    }
  }
}, 30_000);

describe('AC-73: the SQL, back to words, agrees with "How I read it"', () => {
  test.each(SETS)('%s', (name, databases, questions) => {
    const all = readJson(databases);
    let many = 0;
    const asks = readJson(questions);
    for (const question of asks) {
      const tables = listed(all.find(({ id }) => id === question.db));
      let reading = asked(question, tables, 'postgresql');
      // "Not paid" asks about the empty ones. Here either answer will do.
      const flags = reading.asks.filter(({ choices }) =>
        choices.some(({ means }) => means === 'any'),
      );
      if (flags.length > 0) {
        const answers = [
          ...question.answers,
          ...flags.map(({ words }) => ({ words, means: 'any' })),
        ];
        reading = asked({ ...question, answers }, tables, 'postgresql');
      }
      if (!reading.sql) continue;
      many += 1;
      const lists = listsOfReading(reading);
      expect(
        listsOfWords(reading.sql, 'postgresql', tables, lists),
        `${question.id}: ${question.question}`,
      ).toEqual(lists);
    }
    expect(many).toBeGreaterThan(Math.min(40, asks.length / 2));
  });
});
