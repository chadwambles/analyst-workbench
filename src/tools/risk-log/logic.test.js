import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, levelOf, nextStep, rankedRisks, sheet } from './logic.js';

const HIGH = {
  cause: 'Only one person knows the old system',
  event: "They leave before we've switched over",
  effect: 'Nobody can fix the invoices in June',
  chance: 'medium',
  impact: 'high',
  trigger: 'They stop planning past May',
  owner: 'Finance lead',
  next: 'Spend two days in March writing it all down',
};
const MEDIUM = {
  ...HIGH,
  event: 'Some invoices go out with the wrong date',
  chance: 'low',
  next: '',
};
const HAPPENED = { ...HIGH, event: 'The supplier has already stopped' };
const VAGUE = { ...HIGH, event: 'There could be problems' };
const REASON = 'The board uses this word';

// A log of these risks. Their ids are r1, r2.
const logOf = (...rows) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  risks: rows.map((row, index) => newRow(sheet, 'risks', `r${index + 1}`, row)),
});
const statusOf = (...rows) => sheet.status(logOf(...rows));

test('the sheet has the names and limits of the spec', () => {
  const levels = { low: 'Low', medium: 'Medium', high: 'High' };
  expect(sheet).toMatchObject({
    key: 'logs',
    item: 'log',
    items: 'logs',
    untitled: 'Untitled log',
    column: 'log',
    ready: 'Ready',
    tables: {
      risks: {
        item: 'risk',
        items: 'risks',
        limit: 100,
        parts: {
          cause: { name: 'because', limit: 200 },
          event: { name: 'this could happen', limit: 200 },
          effect: { name: 'and then', limit: 200 },
          chance: { name: 'chance', choices: levels },
          impact: { name: 'impact', choices: levels },
          trigger: { name: 'sign to watch for', limit: 200 },
          owner: { name: 'owner', limit: 80 },
          next: { name: 'next step', limit: 200 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['risks']);
});

test('R8: a new risk has no chance and no impact', () => {
  expect(newRow(sheet, 'risks', 'r1')).toMatchObject({
    chance: '',
    impact: '',
  });
});

describe('R1 and R3: the status and the callout', () => {
  test('a log without risks asks for one', () => {
    expect(statusOf()).toBe('Add a risk');
    expect(nextStep(logOf())).toEqual({
      message: 'What could go wrong?',
      action: 'Add a risk',
      goTo: 'risks',
    });
  });

  test.each([
    [
      'AC-11',
      { event: '' },
      'Say what could happen',
      "Risk 2 doesn't say what could happen. What are you afraid of?",
      'event',
    ],
    [
      'AC-18',
      { event: HAPPENED.event },
      'Take out the issue',
      'Risk 2 says "already". If it has happened, it\'s an issue. Take it out of this log and give it to someone who can work on it now.',
      'event',
    ],
    [
      'AC-12',
      { cause: '' },
      'Name the cause',
      'Why could risk 2 happen?',
      'cause',
    ],
    [
      'AC-12',
      { effect: '' },
      'Say what it would lead to',
      'If risk 2 happens, what would it lead to?',
      'effect',
    ],
    [
      'AC-20',
      { event: VAGUE.event },
      'Be more specific',
      'Risk 2 says "problems". What exactly would go wrong?',
      'event',
    ],
    [
      'AC-15',
      { chance: '' },
      'Rate every risk',
      'How likely is risk 2?',
      'chance',
    ],
    [
      'AC-15',
      { impact: '' },
      'Rate every risk',
      'How bad would risk 2 be?',
      'impact',
    ],
    [
      'AC-15',
      { chance: '', impact: '' },
      'Rate every risk',
      'How likely is risk 2?',
      'chance',
    ],
    [
      'AC-17',
      { next: '' },
      'Plan the next step',
      'Risk 2 is high. What will you do about it, and when?',
      'next',
    ],
    [
      'AC-13',
      { trigger: '' },
      'Name the sign to watch for',
      'How will you see risk 2 coming?',
      'trigger',
    ],
    [
      'AC-13',
      { owner: '' },
      'Give every risk an owner',
      'Who keeps an eye on risk 2?',
      'owner',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const log = logOf(MEDIUM, { ...HIGH, ...parts });
    expect(sheet.status(log)).toBe(status);
    expect(nextStep(log)).toEqual({
      message,
      action: 'Go to risk 2',
      goTo: { row: 'r2', part },
    });
  });

  test.each([
    ['event', 'Say what could happen'],
    ['cause', 'Name the cause'],
    ['effect', 'Say what it would lead to'],
    ['next', 'Plan the next step'],
    ['trigger', 'Name the sign to watch for'],
    ['owner', 'Give every risk an owner'],
  ])('only spaces in %s count as empty', (part, status) => {
    expect(statusOf({ ...HIGH, [part]: '  \n ' })).toBe(status);
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      HIGH,
      HIGH,
      { ...HIGH, owner: '' },
      { ...HIGH, trigger: '' },
      { ...HIGH, next: '' },
      { ...HIGH, impact: '' },
      VAGUE,
      { ...HIGH, effect: '' },
      { ...HIGH, cause: '' },
      HAPPENED,
      { ...HIGH, event: '' },
    ];
    const statuses = [];
    // Each time the last one is taken out.
    for (let left = rows.length; left > 0; left -= 1) {
      statuses.push(statusOf(...rows.slice(0, left)));
    }
    expect(statuses).toEqual([
      'Say what could happen',
      'Take out the issue',
      'Name the cause',
      'Say what it would lead to',
      'Be more specific',
      'Rate every risk',
      'Plan the next step',
      'Name the sign to watch for',
      'Give every risk an owner',
      'Remove the duplicate',
      'Ready',
    ]);
  });

  test('within a status, the first risk with the problem counts', () => {
    expect(
      nextStep(
        logOf(HIGH, { ...MEDIUM, impact: '' }, { ...MEDIUM, chance: '' }),
      ),
    ).toEqual({
      message: 'How bad would risk 2 be?',
      action: 'Go to risk 2',
      goTo: { row: 'r2', part: 'impact' },
    });
  });

  test('AC-14: the same words twice are named, and the later one is gone to', () => {
    const log = logOf(
      HIGH,
      MEDIUM,
      { ...HIGH, event: 'The provider changes its prices' },
      { ...MEDIUM, event: " they LEAVE before  we've switched OVER " },
    );
    expect(sheet.status(log)).toBe('Remove the duplicate');
    expect(nextStep(log)).toEqual({
      message: 'Risks 1 and 4 say the same thing. Which one stays?',
      action: 'Go to risk 4',
      goTo: { row: 'r4', part: 'event' },
    });
  });

  test('AC-14: the same cause and effect with another event are fine', () => {
    expect(statusOf(HIGH, MEDIUM)).toBe('Ready');
  });

  test('AC-17: a medium or a low risk needs no next step', () => {
    expect(statusOf(MEDIUM)).toBe('Ready');
    expect(statusOf({ ...MEDIUM, impact: 'low' })).toBe('Ready');
  });

  test('AC-29: a complete log is ready, without a callout', () => {
    const log = logOf(HIGH, MEDIUM);
    expect(sheet.status(log)).toBe('Ready');
    expect(nextStep(log)).toBeNull();
  });
});

describe('R11: a reason to keep it', () => {
  const kept = (risk) => ({ ...risk, keep: REASON });

  test.each([
    ['Take out the issue', HAPPENED],
    ['Be more specific', VAGUE],
  ])('AC-22: with a reason it is no longer "%s"', (status, risk) => {
    expect(statusOf(risk)).toBe(status);
    expect(statusOf({ ...risk, keep: '   ' })).toBe(status);
    expect(statusOf(kept(risk))).toBe('Ready');
  });

  test('a risk that is kept is passed over', () => {
    expect(
      nextStep(logOf(kept(VAGUE), { ...HIGH, event: 'Delays' })),
    ).toMatchObject({
      message: 'Risk 2 says "Delays". What exactly would go wrong?',
      goTo: { row: 'r2', part: 'event' },
    });
  });

  test.each([
    ['event', 'Say what could happen'],
    ['cause', 'Name the cause'],
    ['effect', 'Say what it would lead to'],
    ['chance', 'Rate every risk'],
    ['next', 'Plan the next step'],
    ['trigger', 'Name the sign to watch for'],
    ['owner', 'Give every risk an owner'],
  ])('AC-23: a reason does not stand in for %s', (part, status) => {
    expect(statusOf({ ...kept(VAGUE), [part]: '' })).toBe(status);
  });

  test('a reason on a risk without findings changes nothing', () => {
    expect(statusOf(kept(HIGH))).toBe('Ready');
  });

  test('a second one with the same words can stay with a reason', () => {
    expect(statusOf(kept(HIGH), HIGH)).toBe('Remove the duplicate');
    expect(statusOf(HIGH, kept(HIGH))).toBe('Ready');
  });
});

describe('R4: the counts', () => {
  const words = (...rows) =>
    counts(logOf(...rows)).map((one) => `${one.count} ${one.words}`);

  test('zero is still shown', () => {
    expect(words()).toEqual(['0 risks', '0 high', '0 to change']);
  });

  test('one is "1 risk"', () => {
    expect(words(HIGH)).toEqual(['1 risk', '1 high', '0 to change']);
  });

  test.each([
    ['event', { event: '' }],
    ['happened', { event: HAPPENED.event }],
    ['cause', { cause: '' }],
    ['effect', { effect: '' }],
    ['vague', { event: VAGUE.event }],
    ['chance', { chance: '' }],
    ['impact', { impact: '' }],
    ['next step', { chance: 'high', next: '' }],
    ['sign', { trigger: '' }],
    ['owner', { owner: '' }],
  ])('each of the statuses 2 to 10 is to change: %s', (_, parts) => {
    expect(words({ ...MEDIUM, ...parts })[2]).toBe('1 to change');
  });

  test('risks count, not what is missing, and the second of a pair is to change', () => {
    expect(
      words(
        {},
        HIGH,
        HIGH,
        MEDIUM,
        { ...VAGUE, owner: '', trigger: '' },
        { ...HAPPENED, keep: REASON },
      ),
      // High are 2, 3, 5 and 6. To change are 1, 3 and 5.
    ).toEqual(['6 risks', '4 high', '3 to change']);
  });
});

test.each([
  ['high', 'high', 'High'],
  ['high', 'medium', 'High'],
  ['medium', 'high', 'High'],
  ['high', 'low', 'Medium'],
  ['low', 'high', 'Medium'],
  ['medium', 'medium', 'Medium'],
  ['medium', 'low', 'Low'],
  ['low', 'medium', 'Low'],
  ['low', 'low', 'Low'],
  ['', 'high', ''],
  ['high', '', ''],
  ['', '', ''],
])(
  'AC-16: a chance "%s" with an impact "%s" is "%s"',
  (chance, impact, level) => {
    expect(levelOf({ chance, impact })).toBe(level);
  },
);

describe('R13: the highest first', () => {
  const rated = (chance, impact) => ({ ...HIGH, chance, impact });
  const ranked = (log) =>
    rankedRisks(log).map(({ number, level }) => [number, level]);

  test('AC-26: by level, then by impact, then as in the table', () => {
    expect(
      ranked(
        logOf(
          rated('low', 'low'),
          rated('low', 'medium'),
          rated('low', 'high'),
          rated('medium', 'low'),
          rated('medium', 'medium'),
          rated('medium', 'high'),
          rated('high', 'low'),
          rated('high', 'medium'),
          rated('high', 'high'),
        ),
      ),
    ).toEqual([
      [9, 'High'],
      [6, 'High'],
      [8, 'High'],
      [3, 'Medium'],
      [5, 'Medium'],
      [7, 'Medium'],
      [2, 'Low'],
      [4, 'Low'],
      [1, 'Low'],
    ]);
  });

  test('AC-27: only risks with both are in it, and they keep their number', () => {
    const log = logOf(
      rated('', 'high'),
      rated('low', 'low'),
      rated('high', ''),
      { chance: 'high', impact: 'high' },
    );
    expect(rankedRisks(log)).toEqual([
      { number: 4, risk: log.risks[3], level: 'High' },
      { number: 2, risk: log.risks[1], level: 'Low' },
    ]);
    expect(rankedRisks(logOf())).toEqual([]);
  });

  test('the log itself keeps its order', () => {
    const log = logOf(rated('low', 'low'), rated('high', 'high'));
    const before = structuredClone(log);
    rankedRisks(log);
    expect(log).toEqual(before);
  });
});
