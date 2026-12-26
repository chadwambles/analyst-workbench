import { describe, expect, test } from 'vitest';
import { planPlain, planText } from './plan.js';
import { JUNE, JUNE_COPY, JUNE_PLAIN, planOf } from './testPlan.js';

const REASON = 'The last week is quiet';
const TOO_MUCH = [{ size: '12' }];

describe('R12: the plan', () => {
  test('AC-29, AC-30: as Markdown, and without marks', () => {
    expect(planText(JUNE)).toMatch(JUNE_COPY);
    expect(planPlain(JUNE)).toMatch(JUNE_PLAIN);
  });

  test('with too much, it says how much, and why it still fits', () => {
    // 5.1 + 5.1 = 10.2, and 12 - 10.2 = 1.8
    const line =
      'We have 10.2 days for work, and 12 are planned. That is 1.8 too many.';
    const without = planPlain(planOf({}, undefined, TOO_MUCH));
    expect(without).toContain(`\n${line}\n`);
    expect(without).not.toContain('Why it still fits');
    for (const toText of [planText, planPlain]) {
      const text = toText(planOf({ tight: REASON }, undefined, TOO_MUCH));
      const places = [
        line,
        'Why it still fits',
        REASON,
        'Anyone on the team',
        'Room for surprises',
      ].map((words) => text.indexOf(words));
      expect(places).not.toContain(-1);
      expect(places).toEqual(places.toSorted((a, b) => a - b));
    }
  });

  test.each([
    [1, "1 person isn't counted yet."],
    [2, "2 people aren't counted yet."],
  ])('it says that %i of the team are not counted yet', (missing, words) => {
    const people = ['Developer', ...Array(missing).fill({ off: '' })];
    const line = `We have 5.1 days for work, and 12 are planned. ${words}`;
    expect(planPlain(planOf({}, people, TOO_MUCH))).toContain(`\n${line}\n`);
  });

  test('one day is one day', () => {
    // 1.25 there is 1.3, and 0.3 of it is room. 1 is left.
    const one = planOf(
      { days: '2' },
      [{ off: '0.7', meetings: '0', duties: '' }],
      [{ size: '1' }],
    );
    expect(planPlain(one)).toContain(
      'We have 1 day for work, and 1 is planned.',
    );
  });

  test('a reason is left out while everything fits', () => {
    expect(planText(planOf({ tight: REASON }))).not.toContain(REASON);
  });

  test.each([
    [{ size: '1' }, 'Refund screen: 1 day.'],
    [{ size: '0.5' }, 'Refund screen: 0.5 days.'],
    [
      { size: '1', person: 1, backup: 'no' },
      'Refund screen: 1 day. Nobody else can do it.',
    ],
    [{ size: '1', person: 1, backup: 'yes' }, 'Refund screen: 1 day.'],
    // It only counts with a person.
    [{ size: '1', backup: 'no' }, 'Refund screen: 1 day.'],
    [{ size: '' }, 'Refund screen.'],
    [{ size: '501' }, 'Refund screen.'],
  ])('the point of a task: %j', (task, words) => {
    expect(planPlain(planOf({}, undefined, [task])).split('\n')).toContain(
      `- ${words}`,
    );
  });

  test('people are in the order of the table, and those without tasks are left out', () => {
    const lines = planPlain(
      planOf(
        {},
        ['Developer', 'Tester', 'Designer'],
        [
          'For anyone',
          { task: 'Third', person: 3, backup: 'yes' },
          { task: 'First', person: 1, backup: 'yes' },
          { task: 'First too', person: 1, backup: 'yes' },
        ],
      ),
    ).split('\n');
    const from = lines.indexOf('Developer: 5.1 days left for work');
    expect(lines.slice(from, from + 9)).toEqual([
      'Developer: 5.1 days left for work',
      '- First: 1 day.',
      '- First too: 1 day.',
      '',
      'Designer: 5.1 days left for work',
      '- Third: 1 day.',
      '',
      'Anyone on the team',
      '- For anyone: 1 day.',
    ]);
    expect(lines.join('\n')).not.toContain('Tester');
  });

  test('a task without text is left out', () => {
    const text = planPlain(
      planOf({}, undefined, [{ task: '  ', size: '3' }, 'Refund screen']),
    );
    expect(text.match(/^- .*$/gm)).toEqual(['- Refund screen: 1 day.']);
  });

  test.each([
    ['no task', planOf({}, undefined, [])],
    ['no task with text', planOf({}, undefined, [{ task: '  ' }])],
    ['nobody', planOf({}, [])],
    ['nobody who counts', planOf({}, [{ off: '' }])],
    ['no good workdays', planOf({ days: '' })],
  ])('there is nothing with %s', (_, plan) => {
    expect(planText(plan)).toBe('');
    expect(planPlain(plan)).toBe('');
  });

  test('marks that were typed show as typed', () => {
    const plan = planOf({ title: 'Use *it*' }, undefined, ['Read a_b']);
    expect(planText(plan)).toMatch(/^# Use \\\*it\\\*\n/);
    expect(planText(plan)).toContain('- Read a\\_b: 1 day.');
    expect(planPlain(plan)).toMatch(/^Use \*it\*\n/);
    expect(planPlain(plan)).toContain('- Read a_b: 1 day.');
  });
});
