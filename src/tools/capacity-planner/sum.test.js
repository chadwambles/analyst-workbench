import { describe, expect, test } from 'vitest';
import { daysOf, dependsOn, tableOf, totalsOf } from './sum.js';
import { JUNE, planOf } from './testPlan.js';

const ONLY = { person: 2, backup: 'no' };
const YES = { person: 2, backup: 'yes' };

describe('R8: the days left for work', () => {
  test('AC-18, AC-19: each step of the example, in the order of the table', () => {
    expect(daysOf(JUNE)).toEqual([
      // 10 x 5 / 40 = 1.25, so 1.3. 8.7 x 0.2 = 1.74, so 1.7. 8.7 - 1.7 = 7.
      {
        id: 'p1',
        who: 'Developer 1',
        there: 10,
        lost: 1.3,
        room: 1.7,
        left: 7,
      },
      // 8 x 8 / 40 = 1.6. 6.4 x 0.2 = 1.28, so 1.3. 6.4 - 1.3 = 5.1.
      {
        id: 'p2',
        who: 'Developer 2',
        there: 8,
        lost: 1.6,
        room: 1.3,
        left: 5.1,
      },
      // 9 x 8 / 40 = 1.8. 7.2 x 0.2 = 1.44, so 1.4. 7.2 - 1.4 = 5.8.
      { id: 'p3', who: 'Tester', there: 9, lost: 1.8, room: 1.4, left: 5.8 },
    ]);
  });

  test.each([
    [
      'half a digit goes up: 4.6 x 10 / 40 = 1.15',
      {},
      { off: '5.4', meetings: '10', duties: '' },
      // 3.4 x 0.2 = 0.68, so 0.7. 3.4 - 0.7 = 2.7.
      { there: 4.6, lost: 1.2, room: 0.7, left: 2.7 },
    ],
    [
      'the days there are rounded first: 10 - 1.25 = 8.75',
      { spare: '60' },
      { off: '1.25', meetings: '0', duties: '0' },
      // 8.8 x 0.6 = 5.28, so 5.3. 8.8 - 5.3 = 3.5.
      { there: 8.8, lost: 0, room: 5.3, left: 3.5 },
    ],
    [
      'the longest period, and numbers with digits after the point',
      { days: '130', hours: '12', spare: '12.5' },
      { off: '0', meetings: '5.5', duties: '0.25' },
      // 130 x 5.75 / 60 = 12.458, so 12.5. 117.5 x 0.125 = 14.6875, so 14.7.
      { there: 130, lost: 12.5, room: 14.7, left: 102.8 },
    ],
    [
      'meetings never take more than the days there',
      {},
      // 8 x 120 / 40 = 24
      { off: '2', meetings: '60', duties: '60' },
      { there: 8, lost: 8, room: 0, left: 0 },
    ],
    [
      'all days off',
      {},
      { off: '10', meetings: '5', duties: '3' },
      { there: 0, lost: 0, room: 0, left: 0 },
    ],
  ])('%s', (_, fields, person, steps) => {
    expect(daysOf(planOf(fields, [person]))).toEqual([
      { id: 'p1', who: 'Tester', ...steps },
    ]);
  });

  test.each([
    ['no days off', { off: '' }],
    ['more days off than workdays', { off: '11' }],
    ['no meetings', { meetings: '' }],
    ['61 hours of duties', { duties: '61' }],
  ])('AC-20: a person with %s does not count', (_, parts) => {
    const plan = planOf({}, ['Developer', parts, 'Designer']);
    expect(daysOf(plan).map(({ who }) => who)).toEqual([
      'Developer',
      'Designer',
    ]);
    expect(totalsOf(plan).left).toBe(10.2);
  });

  test.each([
    ['workdays', { days: '131' }],
    ['hours', { hours: '' }],
    ['room for surprises', { spare: '4' }],
  ])('nobody counts without good %s', (_, fields) => {
    const plan = planOf(fields, undefined, [{ size: '500' }]);
    expect(daysOf(plan)).toEqual([]);
    expect(totalsOf(plan)).toBeNull();
  });

  test('without people there is nothing', () => {
    expect(daysOf(planOf({}, []))).toEqual([]);
    expect(totalsOf(planOf({}, []))).toBeNull();
  });
});

describe('R9: more planned than there is time for', () => {
  test('AC-19: the example has 17.9 days, and 15 planned', () => {
    expect(totalsOf(JUNE)).toEqual({
      left: 17.9, // 7 + 5.1 + 5.8
      planned: 15, // 6 + 4 + 3 + 2
      isTooMuch: false,
      missing: 0,
      people: [
        { id: 'p1', who: 'Developer 1', left: 7, planned: 6, isTooMuch: false },
        {
          id: 'p2',
          who: 'Developer 2',
          left: 5.1,
          planned: 4,
          isTooMuch: false,
        },
        { id: 'p3', who: 'Tester', left: 5.8, planned: 3, isTooMuch: false },
      ],
      anyone: 2,
    });
  });

  test.each([
    ['exactly as much', '15.3', false],
    ['a little more', '15.4', true],
  ])('AC-24: %s for the team', (_, size, isTooMuch) => {
    // 5.1 + 5.1 + 5.1 = 15.3
    const plan = planOf({}, ['A', 'B', 'C'], [{ size }]);
    expect(totalsOf(plan)).toMatchObject({ left: 15.3, isTooMuch });
  });

  test.each([
    ['exactly as much', '3.1', false],
    ['a little more', '3.2', true],
  ])('AC-24, AC-25: %s for one person', (_, size, isTooMuch) => {
    // 2 + 3.1 = 5.1
    const totals = totalsOf(
      planOf({}, undefined, [
        { ...YES, size: '2' },
        { ...YES, size },
      ]),
    );
    expect(totals.isTooMuch).toBe(false);
    expect(totals.people.map((one) => one.isTooMuch)).toEqual([
      false,
      isTooMuch,
    ]);
  });

  test('a task without a good size is left out', () => {
    const plan = planOf({}, undefined, [
      { size: '' },
      { size: '0' },
      { size: '501' },
      { size: '2.5' },
    ]);
    expect(totalsOf(plan)).toMatchObject({ planned: 2.5, anyone: 2.5 });
  });

  test('while a person does not count, nothing is too much for the team', () => {
    const plan = planOf(
      {},
      ['Developer', { off: '' }],
      [{ ...YES, size: '6' }],
    );
    const totals = totalsOf(plan);
    expect(totals).toMatchObject({
      left: 5.1,
      planned: 6,
      isTooMuch: false,
      missing: 1,
    });
    expect(totals.people.map(({ who }) => who)).toEqual(['Developer']);
  });

  test('a reason changes the status only', () => {
    const plan = planOf({ tight: 'It fits' }, undefined, [{ size: '20' }]);
    expect(totalsOf(plan).isTooMuch).toBe(true);
  });
});

describe('R10: everything depends on one person', () => {
  test.each([
    [
      'AC-27: exactly half',
      [{ ...ONLY, size: '3' }, { size: '3' }],
      { who: 'Tester', days: 3, planned: 6 },
    ],
    ['less than half', [{ ...ONLY, size: '2.9' }, { size: '3' }], null],
    [
      'half, in parts that do not add up well in binary',
      // 0.7 + 0.1 = 0.8, of 1.6
      [{ ...ONLY, size: '0.7' }, { ...ONLY, size: '0.1' }, { size: '0.8' }],
      { who: 'Tester', days: 0.8, planned: 1.6 },
    ],
    ['someone else can do it', [{ ...YES, size: '3' }], null],
    ['nothing is chosen yet', [{ person: 2, size: '3' }], null],
    ['a task for anyone', [{ backup: 'no', size: '3' }], null],
    ['a task without a size', [{ ...ONLY, size: '' }], null],
    ['no tasks', [], null],
    [
      'the one with the most',
      [
        { person: 1, backup: 'no', size: '2' },
        { ...ONLY, size: '3' },
      ],
      { who: 'Tester', days: 3, planned: 5 },
    ],
    [
      'with the same days, the first one in the table',
      [
        { ...ONLY, size: '2' },
        { person: 1, backup: 'no', size: '2' },
      ],
      { who: 'Developer', days: 2, planned: 4 },
    ],
  ])('%s', (_, tasks, expected) => {
    expect(dependsOn(planOf({}, undefined, tasks))).toEqual(expected);
  });

  test('a person without a role has a number', () => {
    const plan = planOf({}, ['Developer', { who: ' ' }], [ONLY]);
    expect(dependsOn(plan).who).toBe('Person 2');
    expect(daysOf(plan).map(({ who }) => who)).toEqual([
      'Developer',
      'Person 2',
    ]);
  });

  test('AC-27: not in a team of one', () => {
    const task = { person: 1, backup: 'no', size: '3' };
    expect(dependsOn(planOf({}, ['Tester'], [task]))).toBeNull();
  });

  test('a reason changes the status only', () => {
    expect(
      dependsOn(planOf({ alone: 'It is fine' }, undefined, [ONLY])),
    ).toEqual({ who: 'Tester', days: 1, planned: 1 });
  });
});

describe('R11: where the days go', () => {
  const rowsOf = (plan) =>
    tableOf(plan).map(
      ({ who, days, off, lost, room, left, planned, isTooMuch }) => [
        who,
        days,
        off,
        lost,
        room,
        left,
        planned,
        isTooMuch,
      ],
    );

  test('the example, with what is for anyone and the total', () => {
    const none = undefined;
    expect(rowsOf(JUNE)).toEqual([
      ['Developer 1', 10, 0, 1.3, 1.7, 7, 6, false],
      ['Developer 2', 10, 2, 1.6, 1.3, 5.1, 4, false],
      ['Tester', 10, 1, 1.8, 1.4, 5.8, 3, false],
      ['Anyone on the team', none, none, none, none, none, 2, none],
      ['Total', 30, 3, 4.7, 4.4, 17.9, 15, false],
    ]);
  });

  test('without tasks for anyone there is no row for them', () => {
    const plan = planOf({}, ['A', { off: '' }, 'C'], [{ ...YES, size: '1' }]);
    expect(rowsOf(plan).map(([who]) => who)).toEqual(['A', 'C', 'Total']);
    expect(new Set(tableOf(JUNE).map(({ id }) => id)).size).toBe(5);
  });

  test('nobody who counts, no rows', () => {
    expect(tableOf(planOf({}, []))).toEqual([]);
  });
});
