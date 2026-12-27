import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';

const SIGN = {
  area: 'Signing in',
  now: 'Visitors write their name in a book',
  source: 'Two mornings at the desk',
  wanted: 'The guard can see who is inside',
  gap: 'In a fire, nobody knows who is inside',
  plan: 'close',
  fix: 'Visitors sign in on a tablet, and the guard has the list',
  owner: 'Front desk',
};
const BADGE = {
  area: 'Badges',
  now: 'Visitors have no badge',
  source: 'Two mornings at the desk',
  wanted: 'Everyone can see who is a visitor',
  gap: "Staff can't tell visitors from new people",
  plan: 'leave',
  reason: 'Someone always walks with a visitor',
};
const SAME = {
  ...SIGN,
  now: 'Visitors sign a book',
  wanted: 'The visitors should sign a book.',
};
const SOLUTION = { ...SIGN, gap: 'Buy a booking app' };
const REASON = 'The fire service asked for it';

// A gap analysis of these parts. Their ids are p1, p2.
const analysisOf = (...rows) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  parts: rows.map((row, index) => newRow(sheet, 'parts', `p${index + 1}`, row)),
});
const statusOf = (...rows) => sheet.status(analysisOf(...rows));

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'analyses',
    item: 'gap analysis',
    items: 'gap analyses',
    untitled: 'Untitled gap analysis',
    column: 'gap analysis',
    ready: 'Ready',
    tables: {
      parts: {
        item: 'part',
        items: 'parts',
        limit: 100,
        parts: {
          area: { name: 'part of the work', limit: 80 },
          now: { name: 'how it works now', limit: 300 },
          wanted: { name: 'how it should work', limit: 300 },
          source: { name: 'how you know', limit: 80 },
          gap: { name: 'the gap', limit: 200 },
          plan: {
            name: 'what to do',
            choices: {
              close: 'Close it',
              leave: 'Leave it',
              none: 'There is no gap',
            },
          },
          fix: { name: 'what closes it', limit: 200 },
          owner: { name: 'who owns it', limit: 80 },
          reason: { name: 'reason', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['parts']);
});

test('R1: every status is in STATUS', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a part',
      'Name every part',
      'Say how it works now',
      'Say how you know',
      'Say how it should work',
      'Find the difference',
      'Name the gap',
      'Name the problem',
      'Decide what to do',
      'Say what closes it',
      'Say who owns it',
      'Say why you leave it',
      'Ready',
    ].sort(),
  );
});

test('R7: nothing is chosen yet in a new part', () => {
  expect(newRow(sheet, 'parts', 'p1').plan).toBe('');
});

describe('R1 and R3: the status and the callout', () => {
  test('a gap analysis without parts asks for one', () => {
    expect(statusOf()).toBe('Add a part');
    expect(nextStep(analysisOf())).toEqual({
      message: 'Which part of the work do you want to look at first?',
      action: 'Add a part',
      goTo: 'parts',
    });
  });

  test.each([
    [
      'AC-11',
      { area: '' },
      'Name every part',
      'Part 2 has no name. Which part of the work is it?',
      'area',
    ],
    [
      'AC-12',
      { now: '' },
      'Say how it works now',
      'How does "Signing in" work now?',
      'now',
    ],
    [
      'AC-12',
      { source: '' },
      'Say how you know',
      'How do you know that "Signing in" works like this now? Did you see it, or did someone tell you?',
      'source',
    ],
    [
      'AC-13',
      { wanted: '' },
      'Say how it should work',
      'How should "Signing in" work?',
      'wanted',
    ],
    [
      'AC-14',
      { now: SAME.now, wanted: SAME.wanted },
      'Find the difference',
      '"Signing in" has the same text for now and for should. What\'s the difference? If there isn\'t one, choose "There is no gap".',
      'wanted',
    ],
    [
      'AC-16',
      { gap: '', plan: '' },
      'Name the gap',
      'What goes wrong with "Signing in" because of the difference?',
      'gap',
    ],
    [
      'AC-17',
      { gap: SOLUTION.gap },
      'Name the problem',
      'The gap in "Signing in" sounds like a solution: "Buy". What goes wrong today without it?',
      'gap',
    ],
    [
      'AC-19',
      { plan: '' },
      'Decide what to do',
      'Will you close the gap in "Signing in", or leave it?',
      'plan',
    ],
    [
      'AC-20',
      { fix: '' },
      'Say what closes it',
      'What will close the gap in "Signing in"?',
      'fix',
    ],
    [
      'AC-20',
      { owner: '' },
      'Say who owns it',
      'Who will make sure the gap in "Signing in" gets closed?',
      'owner',
    ],
    [
      'AC-21',
      { plan: 'leave' },
      'Say why you leave it',
      'Why are you leaving the gap in "Signing in"?',
      'reason',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const analysis = analysisOf(BADGE, { ...SIGN, ...parts });
    expect(sheet.status(analysis)).toBe(status);
    expect(nextStep(analysis)).toEqual({
      message,
      action: 'Go to part 2',
      goTo: { row: 'p2', part },
    });
  });

  test.each([
    ['area', SIGN, 'Name every part'],
    ['now', SIGN, 'Say how it works now'],
    ['source', SIGN, 'Say how you know'],
    ['wanted', SIGN, 'Say how it should work'],
    ['gap', SIGN, 'Name the gap'],
    ['fix', SIGN, 'Say what closes it'],
    ['owner', SIGN, 'Say who owns it'],
    ['reason', BADGE, 'Say why you leave it'],
  ])('only spaces in %s count as empty', (part, row, status) => {
    expect(statusOf({ ...row, [part]: '   ' })).toBe(status);
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      SIGN,
      { ...BADGE, reason: '' },
      { ...SIGN, owner: '' },
      { ...SIGN, fix: '' },
      { ...SIGN, plan: '' },
      SOLUTION,
      { ...SIGN, gap: '' },
      SAME,
      { ...SIGN, wanted: '' },
      { ...SIGN, source: '' },
      { ...SIGN, now: '' },
      { ...SIGN, area: '' },
    ];
    const statuses = [];
    // Each time the last one is taken out.
    for (let left = rows.length; left > 0; left -= 1) {
      statuses.push(statusOf(...rows.slice(0, left)));
    }
    expect(statuses).toEqual([
      'Name every part',
      'Say how it works now',
      'Say how you know',
      'Say how it should work',
      'Find the difference',
      'Name the gap',
      'Name the problem',
      'Decide what to do',
      'Say what closes it',
      'Say who owns it',
      'Say why you leave it',
      'Ready',
    ]);
  });

  test('within a status, the first part with the problem counts', () => {
    expect(
      nextStep(
        analysisOf(SIGN, { ...BADGE, source: '' }, { ...SIGN, source: '' }),
      ),
    ).toMatchObject({
      action: 'Go to part 2',
      goTo: { row: 'p2', part: 'source' },
    });
  });

  test.each([
    ['x'.repeat(60), 'x'.repeat(60)],
    ['x'.repeat(61), `${'x'.repeat(60)}...`],
    ['x'.repeat(80), `${'x'.repeat(60)}...`],
  ])('R7: the name %s is "%s" in the callout', (area, name) => {
    expect(nextStep(analysisOf({ ...SIGN, area, now: '' })).message).toBe(
      `How does "${name}" work now?`,
    );
  });

  test('AC-28: with everything filled in it is ready, without a callout', () => {
    const analysis = analysisOf(SIGN, BADGE);
    expect(sheet.status(analysis)).toBe('Ready');
    expect(nextStep(analysis)).toBeNull();
  });
});

describe('what to do', () => {
  test('AC-15: with "There is no gap" nothing is flagged or asked about the gap', () => {
    const none = { plan: 'none', fix: '', owner: '' };
    expect(statusOf({ ...SAME, ...none, gap: '' })).toBe('Ready');
    expect(statusOf({ ...SIGN, ...none, gap: '' })).toBe('Ready');
    expect(statusOf({ ...SOLUTION, ...none })).toBe('Ready');
  });

  test.each([
    ['area', 'Name every part'],
    ['now', 'Say how it works now'],
    ['source', 'Say how you know'],
    ['wanted', 'Say how it should work'],
  ])('"There is no gap" does not stand in for %s', (part, status) => {
    expect(statusOf({ ...SIGN, plan: 'none', [part]: '' })).toBe(status);
  });

  test.each(['close', 'leave'])('"%s" needs a gap', (plan) => {
    expect(statusOf({ ...SIGN, plan, gap: '', reason: REASON })).toBe(
      'Name the gap',
    );
  });

  test('AC-21: with "Leave it" only a reason is asked for', () => {
    expect(statusOf({ ...BADGE, reason: '' })).toBe('Say why you leave it');
    expect(statusOf(BADGE)).toBe('Ready');
  });
});

describe('R10: a reason', () => {
  test.each([
    ['Find the difference', SAME],
    ['Name the problem', SOLUTION],
  ])('AC-22: with a reason it is no longer "%s"', (status, row) => {
    expect(statusOf(row)).toBe(status);
    expect(statusOf({ ...row, reason: '   ' })).toBe(status);
    expect(statusOf({ ...row, reason: REASON })).toBe('Ready');
  });

  test('one reason both leaves a gap and closes what was found', () => {
    const left = { ...SOLUTION, plan: 'leave' };
    expect(statusOf(left)).toBe('Name the problem');
    expect(statusOf({ ...left, reason: REASON })).toBe('Ready');
  });

  test.each([
    ['area', 'Name every part'],
    ['now', 'Say how it works now'],
    ['source', 'Say how you know'],
    ['wanted', 'Say how it should work'],
    ['gap', 'Name the gap'],
    ['plan', 'Decide what to do'],
    ['fix', 'Say what closes it'],
    ['owner', 'Say who owns it'],
  ])('a reason does not stand in for %s', (part, status) => {
    expect(statusOf({ ...SIGN, reason: REASON, [part]: '' })).toBe(status);
  });
});

describe('R4: the counts', () => {
  const words = (...rows) =>
    counts(analysisOf(...rows)).map((one) => `${one.count} ${one.words}`);

  test('zero is still shown', () => {
    expect(words()).toEqual(['0 parts', '0 to close', '0 to change']);
  });

  test('one is "1 part"', () => {
    expect(words(SIGN)).toEqual(['1 part', '1 to close', '0 to change']);
  });

  test.each([
    ['name', { area: '' }],
    ['now', { now: '' }],
    ['source', { source: '' }],
    ['should', { wanted: '' }],
    ['the same', { now: SAME.now, wanted: SAME.wanted }],
    ['gap', { gap: '' }],
    ['solution', { gap: SOLUTION.gap }],
    ['what to do', { plan: '' }],
    ['what closes it', { fix: '' }],
    ['owner', { owner: '' }],
    ['reason to leave it', { plan: 'leave' }],
  ])('each of the statuses 2 to 12 is to change: %s', (_, parts) => {
    expect(words({ ...SIGN, ...parts })[2]).toBe('1 to change');
  });

  test('parts count, not what is missing in them', () => {
    expect(
      words(
        {},
        SIGN,
        BADGE,
        { ...SOLUTION, fix: '', owner: '' },
        { ...SAME, reason: REASON },
        { ...SAME, plan: 'none' },
      ),
      // To close are 2, 4 and 5. To change are 1 and 4.
    ).toEqual(['6 parts', '3 to close', '2 to change']);
  });
});
