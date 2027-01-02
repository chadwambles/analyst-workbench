import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { STATUS, sheet } from './logic.js';
import { OWASP } from './owasp.js';
import samples from './sample.json';
import { addPastedTopics } from './sheet.js';
import skill from './SKILL.md?raw';
import { TOPICS } from './topics.js';

const csvOf = (features) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { features, selectedId: null }));
const plain = (feature) => {
  const noId = (rows) => rows.map((row) => ({ ...row, id: '' }));
  return {
    ...feature,
    id: '',
    updatedAt: '',
    topics: noId(feature.topics),
    risks: noId(feature.risks),
  };
};
const [first] = samples.features;

test('AC-47: 9 samples, with every status', () => {
  expect(samples.features).toHaveLength(9);
  expect(new Set(samples.features.map(sheet.status))).toEqual(
    new Set(Object.values(STATUS)),
  );
  expect(sheet.status(first)).toBe(STATUS.ready);
});

test('AC-27: every sample comes back from a CSV', () => {
  const { found } = fromCsv(sheet, csvOf(samples.features));
  expect(found.map(({ value }) => plain(value))).toEqual(
    samples.features.map(plain),
  );
});

test('AC-28: every sample comes back from its Markdown', () => {
  for (const feature of samples.features) {
    const { found } = fromText(sheet, toMarkdown(sheet, feature));
    expect(plain(found[0].value)).toEqual(plain(feature));
  }
});

describe('the skill', () => {
  const example = skill.match(/```\n(## [\s\S]*?\n)```/)[1];
  const { found, leftOut } = fromText(sheet, example);
  test('AC-39: its example gives one feature with nothing missing', () => {
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ status: STATUS.ready, ready: true });
    expect(leftOut).toBe(false);
  });
  test('it is what the tool writes', () => {
    expect(toMarkdown(sheet, found[0].value)).toBe(example);
  });
  test('AC-40: it has the topics and the risks as the tool has them', () => {
    for (const { name, asks } of TOPICS)
      expect(skill).toContain(`| ${name} | ${asks} |`);
    for (const { code, name, question } of OWASP.risks)
      expect(skill).toContain(`| ${code} ${name} | ${question} |`);
    expect(skill).toContain('Ask who takes over');
    expect(skill).toContain('Never promise that the AI is never wrong');
    expect(skill).toContain('Never make up a number');
  });
});

describe('a topic that is there twice', () => {
  const table = (rows) =>
    `## Mine\n\n| Topic | Is it needed? | What should happen? |\n| --- | --- | --- |\n${rows.map((cells) => `| ${cells} |\n`).join('')}`;
  test('the second one stays, as a topic of its own', () => {
    const { found } = fromText(
      sheet,
      table(['it is slow | Yes | A', 'It is slow | Yes | B', 'Smell | No | ']),
    );
    expect(found[0].value.topics).toMatchObject([
      { topic: 'slow', name: '', what: 'A' },
      { topic: 'own', name: 'It is slow', what: 'B' },
      { topic: 'own', name: 'Smell', needed: 'no' },
    ]);
  });
  test('also when several are pasted under the ones that are there', () => {
    let number = 0;
    const slow = first.topics.find(({ topic }) => topic === 'slow');
    const { item, ids, message } = addPastedTopics(
      { ...first, topics: [slow] },
      'topics',
      'It is slow\tYes\tOne\nIt is down\tNo\t\t\t\t\tNobody waits\nSmell',
      () => `n${(number += 1)}`,
    );
    expect(message).toBe('Added 3 topics.');
    expect(ids).toEqual(['n1', 'n2', 'n3']);
    expect(item.topics[0]).toBe(slow);
    expect(item.topics.slice(1)).toMatchObject([
      { topic: 'own', name: 'It is slow', needed: 'yes', what: 'One' },
      { topic: 'down', name: '', needed: 'no', why: 'Nobody waits' },
      { topic: 'own', name: 'Smell', needed: '' },
    ]);
  });
  test('a problem in what was pasted is said', () => {
    expect(
      addPastedTopics(first, 'topics', 'Smell\tPerhaps', () => 'x').problem,
    ).toContain('Nothing was added.');
  });
});

test('the preview says it when a topic is there twice', () => {
  const { found } = fromText(
    sheet,
    '## Mine\n\n| Topic | Is it needed? | What should happen? |\n| --- | --- | --- |\n| It is slow | Yes | One |\n| It is slow | Yes | Two |\n',
  );
  expect(found[0].detail).toContain(
    '"It is slow" is there more than once. The one after the first becomes a topic of your own.',
  );
});

describe('risks in a file', () => {
  const table = (rows) =>
    `## Mine\n\n| Risk | Does it apply? | What we do, or why not |\n| --- | --- | --- |\n${rows.map((cells) => `| ${cells} |\n`).join('')}`;
  const read = (...rows) => fromText(sheet, table(rows)).found[0];
  test('only the code counts, in any letter case', () => {
    expect(
      read('llm02:2026 something else | No | Nothing private').value.risks,
    ).toMatchObject([
      { risk: 'LLM02:2026', applies: 'no', what: '', why: 'Nothing private' },
    ]);
  });
  test('one that is there twice is refused', () => {
    expect(
      read('LLM02:2026 | Yes | A', 'LLM02:2026 | No | B').problem,
    ).toContain('LLM02:2026 is in it more than once.');
  });
  test('a code without a year is in neither list', () => {
    expect(read('LLM02 Sensitive | Yes | A').problem).toContain(
      '"LLM02 Sensitive" is in neither list of risks.',
    );
  });
  test('a reason that is too long is refused, and not cut', () => {
    expect(read(`LLM02:2026 | No | ${'a'.repeat(501)}`).problem).toContain(
      'The limit is 500.',
    );
    expect(
      read(`LLM02:2026 | No | ${'a'.repeat(500)}`).problem,
    ).toBeUndefined();
  });
});
