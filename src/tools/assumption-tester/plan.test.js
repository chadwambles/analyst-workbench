import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { planPlain, planText } from './plan.js';

const CHECK = {
  assumption: 'Drivers check the app before a shift',
  basis: 'guess',
  harm: 'stop',
  test: 'Send a fake schedule change at 6 a.m.',
  stop: 'Fewer than 8 of 15 open it',
  length: 'day',
};
const PHONE = {
  assumption: 'Drivers have a phone',
  basis: 'seen',
  harm: 'stop',
  evidence: '15 of 15 showed theirs',
};
const PLANNERS = {
  assumption: 'Planners stop calling',
  basis: 'told',
  harm: 'change',
  evidence: 'Two of three planners said so',
};
const ideaOf = (...rows) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Shift changes by phone',
  assumptions: rows.map((row, index) =>
    newRow(sheet, 'assumptions', `a${index + 1}`, row),
  ),
});

// The spec does not say how a heading and its text are set apart, or whether the
// chosen words get a "." too. This takes out the marks, puts the first line of
// each part behind its heading, and leaves that "." out.
const linesOf = (text) =>
  text
    .replace(/\*\*|^(#+|[-*]) /gm, '')
    .replace(
      /^(Test this first|If it's wrong|The test|Stop if|Test later|What we saw):?\s+/gm,
      '$1: ',
    )
    .replace(/^(If it's wrong: .*)\.$/m, '$1')
    .split('\n')
    .filter(Boolean);

describe('R14: the plan', () => {
  const WHOLE = [
    'Shift changes by phone',
    'Test this first: Drivers check the app before a shift.',
    "If it's wrong: The idea fails",
    'The test: Send a fake schedule change at 6 a.m. Takes a day or less.',
    'Stop if: Fewer than 8 of 15 open it.',
    // 3 x 2 = 6 comes before 2 x 2 = 4.
    'Test later: Managers read the log.',
    'Planners stop calling.',
    'What we saw: Drivers have a phone: 15 of 15 showed theirs.',
  ];
  const whole = ideaOf(
    PHONE,
    PLANNERS,
    { ...PLANNERS, assumption: 'Managers read the log', harm: 'stop' },
    CHECK,
    // Needs no test, and nobody saw it.
    { assumption: 'The icon is green', basis: 'guess', harm: 'small' },
  );

  test('AC-27, AC-28: every part in order, in both', () => {
    expect(linesOf(planText(whole))).toEqual(WHOLE);
    expect(linesOf(planPlain(whole))).toEqual(WHOLE);
  });

  test('AC-28: Markdown has marks, and plain text has none', () => {
    expect(planText(whole)).toMatch(/^#+ Shift changes by phone\n/);
    expect(planPlain(whole)).toMatch(/^Shift changes by phone\n/);
    expect(planPlain(whole)).not.toMatch(/^#|\*\*/m);
  });

  test('AC-27: what is empty is left out, with its heading', () => {
    const bare = { ...CHECK, test: ' ', stop: ' ', length: '' };
    expect(linesOf(planPlain(ideaOf(bare)))).toEqual(WHOLE.slice(0, 3));
    expect(linesOf(planText(ideaOf(bare)))).toEqual(WHOLE.slice(0, 3));
    expect(linesOf(planPlain(ideaOf(CHECK)))).toEqual(WHOLE.slice(0, 5));
  });

  test.each([
    ['Ask 20 to sign up', 'week', 'Ask 20 to sign up. Takes a week or less.'],
    ['Who signs up?', 'longer', 'Who signs up? Takes longer than a week.'],
    ['Count them!', 'day', 'Count them! Takes a day or less.'],
    ['Count them', '', 'Count them.'],
  ])('the test "%s" that takes "%s"', (text, length, line) => {
    const lines = linesOf(planPlain(ideaOf({ ...CHECK, test: text, length })));
    expect(lines[3]).toBe(`The test: ${line}`);
  });

  test('a text that ends with a mark of its own gets no other', () => {
    const lines = linesOf(
      planPlain(
        ideaOf(
          { ...CHECK, assumption: 'Do they look?', stop: 'Nobody looks!' },
          { ...PHONE, evidence: 'All of them did.' },
        ),
      ),
    );
    expect(lines).toEqual([
      'Shift changes by phone',
      'Test this first: Do they look?',
      "If it's wrong: The idea fails",
      WHOLE[3],
      'Stop if: Nobody looks!',
      'What we saw: Drivers have a phone: All of them did.',
    ]);
  });

  test('marks that were typed show as typed', () => {
    const idea = ideaOf({ ...CHECK, assumption: 'Use *all* of it' });
    expect(planText(idea)).toContain('Use \\*all\\* of it.');
    expect(planPlain(idea)).toContain('Use *all* of it.');
  });

  test.each([
    ['no assumptions', []],
    ['only what you saw', [PHONE]],
    ['only what matters little', [{ ...CHECK, harm: 'small' }]],
    ['one without a choice', [{ ...CHECK, harm: '' }]],
    ['one without a text', [{ ...CHECK, assumption: ' ' }]],
  ])('there is none with %s', (_, rows) => {
    expect(planText(ideaOf(...rows))).toBe('');
    expect(planPlain(ideaOf(...rows))).toBe('');
  });

  test('what turned out wrong has a heading of its own', () => {
    const wrong = { ...CHECK, basis: 'wrong', evidence: '3 of 15 opened it' };
    const lines = planPlain(ideaOf(CHECK, wrong, PHONE)).split('\n');
    const from = lines.indexOf('What turned out wrong');
    expect(lines[from + 1]).toMatch(/3 of 15 opened it\.$/);
    expect(from).toBeGreaterThan(lines.indexOf('What we saw'));
  });
});
