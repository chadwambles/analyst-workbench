import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { withRowNumbers } from '../../lib/sheet/random.js';
import { STATUS, sheet } from './logic.js';
import samples from './sample.json';
import skill from './SKILL.md?raw';

const csvOf = (sets) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { sets, selectedId: null }));
const plain = (set) => {
  const own = withRowNumbers(sheet, set);
  const noId = (rows) => rows.map((row) => ({ ...row, id: '' }));
  return {
    ...own,
    id: '',
    updatedAt: '',
    questions: noId(own.questions),
    versions: noId(own.versions),
    results: noId(own.results),
  };
};
const [first] = samples.sets;

test('AC-52: 8 samples, with every status', () => {
  expect(samples.sets).toHaveLength(8);
  expect(new Set(samples.sets.map(sheet.status))).toEqual(
    new Set(Object.values(STATUS)),
  );
  expect(sheet.status(first)).toBe(STATUS.tested);
});

test('AC-32: every sample comes back from a CSV', () => {
  const { found } = fromCsv(sheet, csvOf(samples.sets));
  expect(found.map(({ value }) => plain(value))).toEqual(
    samples.sets.map(plain),
  );
});

test('AC-33: every sample comes back from its Markdown, but for a reason to keep something', () => {
  for (const set of samples.sets) {
    const { found } = fromText(sheet, toMarkdown(sheet, set));
    expect(plain(found[0].value)).toEqual(plain(set));
  }
});

describe('the example of the skill', () => {
  const example = skill.match(/```\n(## [\s\S]*?\n)```/)[1];
  const { found, leftOut } = fromText(sheet, example);
  test('AC-44: it gives one set with nothing missing', () => {
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ status: STATUS.tested, ready: true });
    expect(leftOut).toBe(false);
  });
  test('it is what the tool writes', () => {
    expect(toMarkdown(sheet, found[0].value)).toBe(example);
  });
});

const HEAD = 'test set,row kind,what goes in,version,question,right,wrong\n';
describe('results in a file', () => {
  test('two rows for the same question and version are one result', () => {
    const { found } = fromCsv(
      sheet,
      `${HEAD}Mine,question,Hello?,,,,\nMine,version,,One,,,\nMine,result,,One,1,1,\nMine,result,,One,1,2,1\n`,
    );
    expect(found[0].value.results).toMatchObject([{ right: '3', wrong: '1' }]);
  });
  test('more than 20 tries are refused, with the number of the question', () => {
    const { found } = fromCsv(
      sheet,
      `${HEAD}Mine,question,Hello?,,,,\nMine,version,,One,,,\nMine,result,,One,1,15,6\n`,
    );
    expect(found[0].problem).toContain(
      'Question 1 has 21 tries in one version. The most is 20.',
    );
  });
  test('a result without a version is refused', () => {
    const { found } = fromCsv(
      sheet,
      `${HEAD}Mine,question,Hello?,,,,\nMine,result,,,1,1,\n`,
    );
    expect(found[0].problem).toContain('needs the number of a question');
  });
});
