import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { compare, numbersOf } from './numbers.js';

const NOW = '2027-01-01T00:00:00.000Z';

// Each question: { kind, closed, opened, old, now }. old and now are the tries of the two
// versions as [right, partly, wrong], or left out for none.
function setOf(questions) {
  const results = questions.flatMap(({ old, now }, index) =>
    [
      ['v1', old],
      ['v2', now],
    ]
      .filter(([, tries]) => tries)
      .map(([version, [right, partly, wrong]]) =>
        newRow(sheet, 'results', `${version}-${index + 1}`, {
          question: `q${index + 1}`,
          version,
          right,
          partly,
          wrong,
        }),
      ),
  );
  return {
    ...createItem(sheet, 'i1', NOW),
    questions: questions.map(
      ({ kind = 'ordinary', closed = '', opened = '' }, index) =>
        newRow(sheet, 'questions', `q${index + 1}`, {
          ask: `Question number ${index + 1}?`,
          must: 'The 14 days of the policy',
          kind,
          closed,
          opened,
        }),
    ),
    versions: ['v1', 'v2'].map((id) =>
      newRow(sheet, 'versions', id, { name: id }),
    ),
    results,
  };
}
const times = (number, question) => Array(number).fill(question);
const RIGHT = ['1', '', ''];
const WRONG = ['', '', '1'];
const both = { old: RIGHT, now: RIGHT };
const better = { old: WRONG, now: RIGHT };
const worse = { old: RIGHT, now: WRONG };
const neither = { old: WRONG, now: WRONG };

describe('R11: the numbers of a version', () => {
  test('26 of 32 right is 81 percent, and could be 65 to 91', () => {
    // 26 / 32 = 81.25 percent. Wilson: 64.69 to 91.11
    const item = setOf([
      ...times(26, { old: RIGHT }),
      ...times(6, { old: WRONG }),
    ]);
    expect(numbersOf(item, 'v1').open).toEqual({
      right: 26,
      of: 32,
      percent: 81,
      from: 65,
      to: 91,
      tries: 1,
    });
  });

  test('only questions with a result in that version count', () => {
    const item = setOf([
      ...times(4, { old: RIGHT }),
      { old: WRONG },
      { now: RIGHT },
      {},
      { old: ['', '', ''] },
      { old: ['0', '0', '0'] },
    ]);
    // 4 / 5 = 80 percent. Wilson: 37.55 to 96.38
    expect(numbersOf(item, 'v1').open).toMatchObject({
      right: 4,
      of: 5,
      percent: 80,
      from: 38,
      to: 96,
    });
    expect(numbersOf(item, 'v2').open).toMatchObject({ right: 1, of: 1 });
  });

  test('AC-14: only a question with all its tries right is right', () => {
    const item = setOf([
      { old: ['3', '0', '0'] },
      { old: ['2', '0', '1'] },
      { old: ['2', '1', '0'] },
      { old: ['0', '3', '0'] },
      { old: ['0', '0', '3'] },
    ]);
    // 1 / 5 = 20 percent. Wilson: 3.62 to 62.45
    expect(numbersOf(item, 'v1').open).toEqual({
      right: 1,
      of: 5,
      percent: 20,
      from: 4,
      to: 62,
      tries: 3,
    });
  });

  test('a kind with fewer than 5 questions has its counts and no percentage', () => {
    const item = setOf([
      ...times(23, { old: RIGHT }),
      ...times(5, { old: WRONG }),
      ...times(3, { old: RIGHT, kind: 'refuse' }),
      { old: WRONG, kind: 'refuse' },
      ...times(4, { old: RIGHT, kind: 'unknown' }),
      { old: WRONG, kind: 'unknown' },
    ]);
    const { kinds } = numbersOf(item, 'v1');
    // 23 / 28 = 82.14 percent. Wilson: 64.41 to 92.12
    expect(kinds.ordinary).toMatchObject({
      right: 23,
      of: 28,
      percent: 82,
      from: 64,
      to: 92,
    });
    expect(kinds.refuse).toMatchObject({
      right: 3,
      of: 4,
      percent: null,
      from: null,
      to: null,
    });
    expect(kinds.unknown).toMatchObject({
      right: 4,
      of: 5,
      percent: 80,
      from: 38,
      to: 96,
    });
  });

  test('every question right is 100 percent, and none is 0', () => {
    // Wilson: 56.55 to 100, and 0 to 43.45
    expect(numbersOf(setOf(times(5, { old: RIGHT })), 'v1').open).toMatchObject(
      { percent: 100, from: 57, to: 100 },
    );
    expect(numbersOf(setOf(times(5, { old: WRONG })), 'v1').open).toMatchObject(
      { percent: 0, from: 0, to: 43 },
    );
  });

  test('closed and open questions are counted apart', () => {
    const opened = { closed: 'yes', opened: '2027-03-14' };
    const item = setOf([
      ...times(4, { ...opened, old: WRONG }),
      ...times(6, { ...opened, old: RIGHT }),
      ...times(5, { old: RIGHT }),
      ...times(2, { old: WRONG }),
    ]);
    const { open, closed } = numbersOf(item, 'v1');
    expect(open).toMatchObject({ right: 5, of: 7 });
    // 6 / 10 = 60 percent. Wilson: 31.27 to 83.18
    expect(closed).toMatchObject({
      right: 6,
      of: 10,
      percent: 60,
      from: 31,
      to: 83,
    });
  });

  test('the number of tries shows only when it is the same for all', () => {
    const same = setOf([{ old: ['3', '', ''] }, { old: ['1', '1', '1'] }, {}]);
    const other = setOf([{ old: ['3', '', ''] }, { old: ['1', '1', ''] }]);
    expect(numbersOf(same, 'v1').open.tries).toBe(3);
    expect(numbersOf(other, 'v1').open.tries).toBeNull();
  });

  test('without results there is nothing to give a percentage of', () => {
    expect(numbersOf(setOf(times(6, {})), 'v1').open).toMatchObject({
      right: 0,
      of: 0,
      percent: null,
      from: null,
      to: null,
    });
  });
});

describe('R11: two versions', () => {
  test('6 got better, 0 got worse and 26 stayed the same', () => {
    const item = setOf([
      ...times(20, both),
      ...times(6, better),
      ...times(6, neither),
    ]);
    const result = compare(item, 'v1', 'v2');
    expect(result).toMatchObject({
      better: [21, 22, 23, 24, 25, 26],
      worse: [],
      same: 26,
      skipped: [],
      isChance: false,
    });
    expect(result.from).toBeCloseTo(0.036804, 5);
    expect(result.to).toBeCloseTo(0.333048, 5);
  });

  test('AC-16: one answer of 20 can be chance, up or down', () => {
    const list = (one) =>
      setOf([...times(17, both), one, ...times(2, neither)]);
    const up = compare(list(better), 'v1', 'v2');
    expect(up).toMatchObject({ better: [18], worse: [], isChance: true });
    expect(up.from).toBeCloseTo(-0.117211, 5);
    expect(up.to).toBeCloseTo(0.230212, 5);
    const down = compare(list(worse), 'v1', 'v2');
    expect(down).toMatchObject({ better: [], worse: [18], isChance: true });
    expect(down.from).toBeCloseTo(-0.230212, 5);
    expect(down.to).toBeCloseTo(0.117211, 5);
  });

  test('R11: 10 better of 200 and none worse is more than chance', () => {
    const list = (ten) =>
      setOf([...times(150, both), ...times(10, ten), ...times(40, neither)]);
    expect(compare(list(better), 'v1', 'v2').isChance).toBe(false);
    expect(compare(list(worse), 'v1', 'v2').isChance).toBe(false);
  });

  test('R11: no difference at all can be chance', () => {
    expect(compare(setOf(times(32, both)), 'v1', 'v2')).toMatchObject({
      better: [],
      worse: [],
      same: 32,
      isChance: true,
    });
  });

  test('AC-17: what got worse is named, when it has a result in both', () => {
    const item = setOf([
      both,
      worse,
      { old: RIGHT },
      { now: RIGHT },
      better,
      {},
      worse,
      neither,
      { old: RIGHT, now: ['0', '0', '0'] },
    ]);
    expect(compare(item, 'v1', 'v2')).toMatchObject({
      better: [5],
      worse: [2, 7],
      same: 2,
      skipped: [],
    });
  });

  test('R11: the range is that of the questions that count', () => {
    const counted = [...times(17, both), better, ...times(2, neither)];
    const item = setOf([
      ...counted,
      ...times(10, { old: RIGHT }),
      ...times(10, { old: ['1', '', ''], now: ['', '', '3'] }),
    ]);
    const { from, to } = compare(item, 'v1', 'v2');
    expect(from).toBeCloseTo(-0.117211, 5);
    expect(to).toBeCloseTo(0.230212, 5);
  });

  test('AC-14: partly and sometimes right are both not right', () => {
    const item = setOf([
      { old: ['3', '', ''], now: ['2', '', '1'] },
      { old: ['2', '', '1'], now: ['3', '', ''] },
      { old: ['', '', '3'], now: ['2', '1', ''] },
      { old: ['', '3', ''], now: ['', '', '3'] },
    ]);
    expect(compare(item, 'v1', 'v2')).toMatchObject({
      better: [2],
      worse: [1],
      same: 2,
      skipped: [],
    });
  });

  test('AC-18: a question with another number of tries is not compared', () => {
    const item = setOf([
      both,
      both,
      { old: ['1', '', ''], now: ['2', '', '1'] },
      better,
      worse,
      neither,
      { old: ['', '', '1'], now: ['3', '', ''] },
    ]);
    expect(compare(item, 'v1', 'v2')).toMatchObject({
      better: [4],
      worse: [5],
      same: 3,
      skipped: [3, 7],
    });
  });

  test('R11: the same number of tries counts, however they went', () => {
    const item = setOf([{ old: ['1', '1', '1'], now: ['3', '0', '0'] }]);
    expect(compare(item, 'v1', 'v2')).toMatchObject({
      better: [1],
      skipped: [],
    });
  });

  test('R11: the other way around, better and worse change places', () => {
    const item = setOf([both, better, worse, worse]);
    expect(compare(item, 'v2', 'v1')).toMatchObject({
      better: [3, 4],
      worse: [2],
      same: 1,
    });
  });
});
