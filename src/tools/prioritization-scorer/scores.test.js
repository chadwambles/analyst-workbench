import { describe, expect, test } from 'vitest';
import { newOption } from './logic.js';
import {
  divideEffort,
  fullScore,
  groupOptions,
  rankOptions,
  scoreOf,
  sharesLine,
  showScore,
} from './scores.js';

const rice = (name, reach, impact, confidence, effort) =>
  newOption(`o-${name}`, { name, reach, impact, confidence, effort });
const wsjf = (name, value, urgency, risk, size) =>
  newOption(`o-${name}`, { name, value, urgency, risk, size });
const moscow = (name, group, work = '') =>
  newOption(`o-${name}`, { name, group, work });

const ranked = (method, options) =>
  rankOptions({ method, options }).map(({ label, rank }) => [label, rank]);
const only = (method, option) => {
  const [row] = rankOptions({ method, options: [option] });
  return [row.score && showScore(row.score), row.how];
};

describe('R4 and R5. Scores', () => {
  test('RICE', () => {
    expect(only('rice', rice('A', '1200', '2', '80', '3'))).toEqual([
      '640.0',
      '1200 x 2 x 80% / 3',
    ]);
    expect(only('rice', rice('A', '10', '0.25', '50', '0.5'))[0]).toBe('2.5');
  });

  test('WSJF', () => {
    expect(only('wsjf', wsjf('A', '8', '5', '1', '3'))).toEqual([
      '4.7',
      '(8 + 5 + 1) / 3',
    ]);
  });

  test('are shown with one decimal, or two under 1', () => {
    const show = (over, under) => showScore({ over, under });
    expect(show(0, 5)).toBe('0');
    expect(show(1, 3)).toBe('0.33');
    expect(show(1, 1)).toBe('1.0');
    expect(show(1, 200)).toBe('0.01');
    expect(show(1, 201)).toBe('under 0.01');
    // Exactly half goes up.
    expect(show(29, 20)).toBe('1.5');
    expect(show(27, 20)).toBe('1.4');
    expect(show(1, 8)).toBe('0.13');
    expect(show(999, 1000)).toBe('1.00');
    expect(show(1e14, 1)).toBe('100000000000000.0');
  });

  test('have six decimals at most in the CSV', () => {
    expect(fullScore({ over: 14, under: 3 })).toBe('4.666667');
    expect(fullScore({ over: 640, under: 1 })).toBe('640');
    expect(fullScore({ over: 0, under: 1 })).toBe('0');
    expect(fullScore({ over: 29, under: 20 })).toBe('1.45');
  });

  test('there is none until every part can be used', () => {
    expect(scoreOf(rice('A', '1', '2', '80', ''), 'rice')).toBeNull();
    expect(scoreOf(rice('A', '1', '2', '80', '0'), 'rice')).toBeNull();
    expect(scoreOf(moscow('A', 'must', '3'), 'moscow')).toBeNull();
  });
});

describe('R6. The order', () => {
  test('is highest first, and equal scores share a rank', () => {
    const options = [
      wsjf('Low', '1', '1', '1', '20'),
      wsjf('Same', '2', '2', '2', '2'),
      wsjf('Also same', '3', '3', '3', '3'),
      wsjf('High', '20', '20', '20', '1'),
    ];
    expect(ranked('wsjf', options)).toEqual([
      ['High', 1],
      ['Same', 2],
      ['Also same', 2],
      ['Low', 4],
    ]);
  });

  test('three equal scores, then the next rank', () => {
    const same = ['A', 'B', 'C'].map((name) => wsjf(name, '1', '1', '1', '1'));
    const options = [...same, wsjf('D', '1', '1', '1', '2')];
    expect(ranked('wsjf', options).map(([, rank]) => rank)).toEqual([
      1, 1, 1, 4,
    ]);
  });

  test('scores that only look the same do not share a rank', () => {
    const options = [
      rice('A', '100000', '1', '100', '3'),
      rice('B', '100000.01', '1', '100', '3'),
    ];
    expect(ranked('rice', options)).toEqual([
      ['B', 1],
      ['A', 2],
    ]);
  });

  test('small decimals do not break a tie', () => {
    const options = [
      rice('A', '0.1', '3', '100', '1'),
      rice('B', '0.3', '1', '100', '1'),
    ];
    expect(ranked('rice', options)).toEqual([
      ['A', 1],
      ['B', 1],
    ]);
  });

  test('the longest numbers are still told apart', () => {
    const options = [
      rice('A', '999999999.99', '3', '100', '1000000000'),
      rice('B', '1000000000', '3', '100', '1000000000'),
      rice('C', '999999999.98', '3', '100', '999999999.99'),
    ];
    // A is 0.99999999999, C is 0.99999999998999..., so A is just above it.
    expect(ranked('rice', options)).toEqual([
      ['B', 1],
      ['A', 2],
      ['C', 3],
    ]);
  });

  test('an option without a score is last, and says why', () => {
    const options = [
      rice('', '5', '2', '80', ''),
      rice('Two gone', '5', '', '80', ''),
      rice('Broken', 'lots', '2', '80', ''),
      rice('Zero', '0', '2', '80', '1'),
    ];
    const rows = rankOptions({ method: 'rice', options });
    expect(rows.map(({ label, rank, how }) => [label, rank, how])).toEqual([
      ['Zero', 1, '0 x 2 x 80% / 1'],
      ['Option 1', null, 'Effort is missing'],
      ['Two gone', null, 'Impact and effort are missing'],
      ['Broken', null, "Effort is missing. Reach can't be used"],
    ]);
  });
});

describe('R7. MoSCoW', () => {
  const line = (...options) => {
    const divided = divideEffort(options);
    return divided && [sharesLine(divided), divided.isOver];
  };

  test('exactly 60% is allowed', () => {
    expect(
      line(
        moscow('A', 'must', '6'),
        moscow('B', 'should', '2'),
        moscow('C', 'could', '2'),
      ),
    ).toEqual(['Must 60%, Should 20%, Could 20%.', false]);
  });

  test('just over is rounded up', () => {
    expect(
      line(moscow('A', 'must', '60.1'), moscow('B', 'should', '39.9')),
    ).toEqual(['Must 61%, Should 40%, Could 0%.', true]);
    expect(
      line(
        moscow('A', 'must', '600000000.01'),
        moscow('B', 'could', '399999999.99'),
      ),
    ).toEqual(['Must 61%, Should 0%, Could 40%.', true]);
    expect(line(moscow('A', 'must', '3'))).toEqual([
      'Must 100%, Should 0%, Could 0%.',
      true,
    ]);
  });

  test('just under is not over', () => {
    expect(
      line(moscow('A', 'must', '59.9'), moscow('B', 'could', '40.1')),
    ).toEqual(['Must 60%, Should 0%, Could 40%.', false]);
  });

  test('"Won\'t this time" never counts', () => {
    const others = [moscow('A', 'must', '1'), moscow('B', 'should', '1')];
    const without = line(...others);
    for (const work of ['', '5', 'lots', '0']) {
      expect(line(...others, moscow('C', 'wont', work))).toEqual(without);
    }
  });

  test('nothing is worked out too early', () => {
    const must = moscow('A', 'must', '6');
    expect(line(must, moscow('B', 'should'))).toBeNull();
    expect(line(must, moscow('B', 'should', '0'))).toBeNull();
    expect(line(must, moscow('B', '', '2'))).toBeNull();
    expect(line(moscow('B', 'wont'))).toBeNull();
    expect(line()).toBeNull();
  });

  test('goes by group, then by the order of the list', () => {
    const rows = groupOptions({
      options: [
        moscow('None', '', '1'),
        moscow('Out', 'wont', '9'),
        moscow('Could', 'could', '1'),
        moscow('Must 1', 'must', '1'),
        moscow('Should', 'should'),
        moscow('Must 2', 'must', '1/2'),
      ],
    });
    expect(
      rows.map(({ label, group, effort, share }) => [
        label,
        group,
        effort,
        share,
      ]),
    ).toEqual([
      ['Must 1', 'Must', '1', ''],
      ['Must 2', 'Must', '1/2', ''],
      ['Should', 'Should', 'No effort yet', ''],
      ['Could', 'Could', '1', ''],
      ['Out', "Won't this time", '9', ''],
      ['None', 'No group yet', '1', ''],
    ]);
  });

  test('has the share of each option once all is known', () => {
    const rows = groupOptions({
      options: [
        moscow('A', 'must', '1'),
        moscow('B', 'could', '2'),
        moscow('C', 'wont', '7'),
      ],
    });
    expect(rows.map(({ share }) => share)).toEqual(['33%', '67%', '']);
    const [must] = groupOptions({
      options: [moscow('A', 'must', '60.1'), moscow('B', 'should', '39.9')],
    });
    expect(must.share).toBe('61%');
  });
});

describe('Spaces, and who is left out', () => {
  test('spaces around a name or a number are not shown', () => {
    const spaced = { ...rice(' A ', ' 5 ', '1', '100', ' 2 '), work: ' 3 ' };
    expect(rankOptions({ method: 'rice', options: [spaced] })).toMatchObject([
      { label: 'A', how: '5 x 1 x 100% / 2' },
    ]);
    expect(
      groupOptions({ options: [{ ...spaced, group: 'must' }] }),
    ).toMatchObject([{ label: 'A', effort: '3', share: '100%' }]);
    const [unnamed] = rankOptions({
      method: 'rice',
      options: [rice(' ', '5', '1', '100', '1')],
    });
    expect(unnamed.label).toBe('Option 1');
  });

  test('"Won\'t this time" leaves nothing out of RICE', () => {
    const option = { ...rice('A', '5', '1', '100', ''), group: 'wont' };
    expect(only('rice', option)).toEqual([null, 'Effort is missing']);
  });

  test('a number that is wrong is named, without what is missing', () => {
    expect(only('rice', rice('A', '5', '1', '100', '0'))[1]).toBe(
      "Effort can't be used",
    );
    expect(only('rice', rice('A', 'x', '1', '100', '0'))[1]).toBe(
      "Reach and effort can't be used",
    );
  });

  test('only the Musts are rounded up', () => {
    const divided = divideEffort([
      moscow('A', 'must', '39.9'),
      moscow('B', 'should', '60.1'),
    ]);
    expect(sharesLine(divided)).toBe('Must 40%, Should 60%, Could 0%.');
  });
});
