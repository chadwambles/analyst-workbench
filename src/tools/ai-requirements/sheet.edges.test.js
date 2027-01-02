// The edges of R12 in specs/ai-requirements.md, and of adding several topics at once.
import { describe, expect, test } from 'vitest';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { addPastedTopics } from './sheet.js';

const paste = (topics, risks = []) => {
  const lines = (rows) => rows.map((cells) => `| ${cells} |\n`).join('');
  const text = `## Mine

| Topic | Is it needed? | What should happen? |
| --- | --- | --- |
${lines(topics)}
| Risk | Does it apply? | What we do, or why not |
| --- | --- | --- |
${lines(risks)}`;
  return fromText(sheet, text).found[0];
};
const DOWN = 'It is down | Yes | The form still works';

describe('R12: what the preview says', () => {
  const OLD = 'LLM07:2025 System Prompt Leakage | Yes | It has no secrets';
  const NEW = 'LLM02:2026 | Yes | It has no names';
  test('one risk of the list of 2025', () => {
    expect(paste([DOWN], [OLD, NEW]).detail).toMatch(
      / 1 risk is from the OWASP list of 2025\.$/,
    );
  });
  test('two of them', () => {
    const other = 'LLM03:2025 Supply Chain | No | We made it';
    expect(paste([DOWN], [OLD, NEW, other]).detail).toMatch(
      / 2 risks are from the OWASP list of 2025\.$/,
    );
  });
  test('nothing about it without one', () => {
    expect(paste([DOWN], [NEW]).detail).toBe('1 topic, 1 risk.');
  });
  test('a name that is there three times is said once, before the risks', () => {
    const slow = 'It is slow | Yes | A message shows';
    expect(paste([slow, slow, slow], [OLD]).detail).toMatch(
      /\. "It is slow" is there more than once\. The one after the first becomes a topic of your own\. 1 risk is from the OWASP list of 2025\.$/,
    );
  });
  test('nothing about names that are there once', () => {
    const { detail } = paste([DOWN, 'Smell | No | ', ' | Yes | Something']);
    expect(detail).not.toContain('more than once');
  });
});

describe('R12: a risk with two texts in a CSV', () => {
  const read = (what, why) =>
    fromCsv(
      sheet,
      `feature,row kind,topic or risk,is it needed,what should happen,why\nMine,risk,LLM02:2026,No,${what},${why}\n`,
    ).found[0];
  test('is refused, because one would be lost', () => {
    expect(read('It has no names', 'Nobody reads it').problem).toBe(
      'LLM02:2026 has a text under "What should happen" and under "Why". Put it in one of them.',
    );
  });
  test.each([
    ['It has no names', ''],
    ['', 'It has no names'],
  ])('with "%s" and "%s" it is taken, as the reason', (what, why) => {
    expect(read(what, why).value.risks).toMatchObject([
      { applies: 'no', what: '', why: 'It has no names' },
    ]);
  });
});

test('R7: only the name of a listed topic is that topic', () => {
  let number = 0;
  const { item } = addPastedTopics(
    createItem(sheet, 'f', ''),
    'topics',
    'slow\nIt is slow',
    () => `n${(number += 1)}`,
  );
  expect(item.topics).toMatchObject([
    { topic: 'own', name: 'slow' },
    { topic: 'slow', name: '' },
  ]);
});
