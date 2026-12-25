import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, stateOf } from './logic.js';

const DONE = { text: 'Orders arrive', state: 'done', evidence: 'Report 7' };
const NO_EVIDENCE = { text: 'Backups are tested', state: 'done' };
const OPEN = { text: 'Backups are tested' };
const WAIVED = {
  text: 'Backups are tested',
  state: 'waived',
  waivedBy: 'Ben',
  reason: 'June is soon enough',
};
const NICE = { text: 'It works in French', kind: 'nice' };
const NO_OWNER = { ...DONE, text: 'Backups are tested', owner: '' };

// A checklist with a way back and these conditions, each with an owner. Their
// ids are c1, c2.
const launch = (rows, parts = {}) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  back: 'Turn the old store back on',
  ...parts,
  conditions: rows.map((row, index) =>
    newRow(sheet, 'conditions', `c${index + 1}`, { owner: 'Ana', ...row }),
  ),
});
const statusOf = (rows, parts) => sheet.status(launch(rows, parts));
const goTo = (number, part) => ({
  action: `Go to condition ${number}`,
  goTo: { row: `c${number}`, part },
});

test('the sheet has the names, limits and choices of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'checklists',
    item: 'checklist',
    items: 'checklists',
    untitled: 'Untitled checklist',
    column: 'checklist',
    ready: 'Ready to decide',
    alsoReady: ['Decided'],
    fields: {
      back: { name: 'the way back', limit: 300 },
      trigger: { name: 'when to go back', limit: 200 },
      decision: {
        name: 'go or no-go',
        choices: { go: 'Go', no: 'No-go' },
      },
      by: { name: 'decided by', limit: 80 },
      day: { name: 'day', limit: 40 },
      why: { name: 'why', limit: 300 },
    },
    tables: {
      conditions: {
        item: 'condition',
        items: 'conditions',
        limit: 100,
        parts: {
          text: { name: 'condition', limit: 200 },
          kind: {
            name: 'kind',
            choices: { must: 'Must-have', nice: 'Nice-to-have' },
          },
          state: {
            name: 'state',
            choices: { open: 'Open', done: 'Done', waived: 'Waived' },
          },
          owner: { name: 'owner', limit: 80 },
          evidence: { name: 'evidence', limit: 300 },
          waivedBy: { name: 'waived by', limit: 80 },
          reason: { name: 'reason', limit: 300 },
        },
      },
    },
  });
});

test('AC-11: a new condition is an open must-have, and nothing is decided yet', () => {
  expect(newRow(sheet, 'conditions', 'c1')).toEqual({
    id: 'c1',
    text: '',
    kind: 'must',
    state: 'open',
    owner: '',
    evidence: '',
    waivedBy: '',
    reason: '',
  });
  expect(createItem(sheet, 'a', '')).toMatchObject({
    title: 'Untitled checklist',
    back: '',
    trigger: '',
    decision: '',
    by: '',
    day: '',
    why: '',
    conditions: [],
  });
});

describe('R8 and R9: what a condition counts as', () => {
  test.each([
    ['a must-have that is open', {}, 'open'],
    ['done with evidence', { state: 'done', evidence: 'x' }, 'done'],
    ['AC-14: done without evidence', { state: 'done' }, 'open'],
    ['done with only spaces', { state: 'done', evidence: '  ' }, 'open'],
    [
      'AC-17: waived with a name and a reason',
      { state: 'waived', waivedBy: 'Ben', reason: 'x' },
      'waived',
    ],
    ['AC-16: no name', { state: 'waived', reason: 'x' }, 'open'],
    ['AC-16: no reason', { state: 'waived', waivedBy: 'Ben' }, 'open'],
    [
      'a name of only spaces',
      { state: 'waived', waivedBy: ' ', reason: 'x' },
      'open',
    ],
    [
      'a reason of only spaces',
      { state: 'waived', waivedBy: 'Ben', reason: ' ' },
      'open',
    ],
    ['open, with evidence', { evidence: 'x' }, 'open'],
    ['open, with a name and a reason', { waivedBy: 'B', reason: 'x' }, 'open'],
    [
      'done without evidence, with a name and a reason',
      { state: 'done', waivedBy: 'B', reason: 'x' },
      'open',
    ],
    ['waived with only evidence', { state: 'waived', evidence: 'x' }, 'open'],
    ['a nice-to-have that is open', { kind: 'nice' }, 'open'],
    [
      'AC-15: a nice-to-have, done without evidence',
      { kind: 'nice', state: 'done' },
      'done',
    ],
    [
      'a nice-to-have, waived without a name',
      { kind: 'nice', state: 'waived' },
      'waived',
    ],
  ])('%s', (_, parts, state) => {
    expect(stateOf(newRow(sheet, 'conditions', 'c1', parts))).toBe(state);
  });
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'no conditions',
      [],
      {},
      'Add a condition',
      {
        message: 'What has to be true before you launch?',
        action: 'Add a condition',
        goTo: 'conditions',
      },
    ],
    [
      'no text',
      [DONE, { text: '  ' }, { text: '' }],
      {},
      'Write every condition',
      {
        message: 'Condition 2 has no text. What has to be true?',
        ...goTo(2, 'text'),
      },
    ],
    [
      'AC-12: only nice-to-haves',
      [NICE, NICE],
      {},
      'Name a must-have',
      {
        message:
          'Nothing here is a must-have. Which one would stop the launch?',
        ...goTo(1, 'kind'),
      },
    ],
    [
      'AC-13: no owner',
      [DONE, NO_OWNER],
      {},
      'Give every condition an owner',
      {
        message: 'Who owns "Backups are tested"?',
        ...goTo(2, 'owner'),
      },
    ],
    [
      'a nice-to-have with an owner of only spaces',
      [DONE, { ...NICE, owner: '  ' }],
      {},
      'Give every condition an owner',
      {
        message: 'Who owns "It works in French"?',
        ...goTo(2, 'owner'),
      },
    ],
    [
      'AC-16: waived without a name',
      [DONE, { ...WAIVED, waivedBy: '' }],
      {},
      'Say who waived it, and why',
      {
        message: 'Who decided to launch without "Backups are tested"?',
        ...goTo(2, 'waivedBy'),
      },
    ],
    [
      'waived without a name or a reason',
      [DONE, { ...WAIVED, waivedBy: '', reason: '' }],
      {},
      'Say who waived it, and why',
      {
        message: 'Who decided to launch without "Backups are tested"?',
        ...goTo(2, 'waivedBy'),
      },
    ],
    [
      'AC-16: waived without a reason, before one without a name',
      [
        DONE,
        { ...WAIVED, reason: '' },
        { ...WAIVED, text: 'It is fast', waivedBy: '' },
      ],
      {},
      'Say who waived it, and why',
      {
        message: 'Why is it OK to launch without "Backups are tested"?',
        ...goTo(2, 'reason'),
      },
    ],
    [
      'AC-14: done without evidence',
      [DONE, NO_EVIDENCE],
      {},
      'Show the evidence',
      {
        message: '"Backups are tested" is marked as done. How do you know?',
        ...goTo(2, 'evidence'),
      },
    ],
    [
      'AC-18: no way back',
      [DONE],
      { back: '  ', trigger: 'More than 5 failed payments' },
      'Plan the way back',
      {
        message: 'If the launch goes wrong, how will you undo it?',
        action: 'Go to "The way back"',
        goTo: { part: 'back' },
      },
    ],
    [
      'AC-20: an open must-have',
      [NICE, OPEN, { ...OPEN, text: 'It is fast' }],
      {},
      'Not ready',
      {
        message: '"Backups are tested" is still open. What\'s left to do?',
        ...goTo(2, 'state'),
      },
    ],
    [
      'AC-25: a decision without a name',
      [DONE],
      { decision: 'go', by: '  ' },
      'Finish the decision',
      {
        message: 'Who made the decision?',
        action: 'Go to the decision',
        goTo: { part: 'by' },
      },
    ],
    [
      'AC-25: a decision without a day',
      [DONE],
      { decision: 'go', by: 'Ana', day: ' ' },
      'Finish the decision',
      {
        message: 'What day was it decided?',
        action: 'Go to the decision',
        goTo: { part: 'day' },
      },
    ],
    ['AC-21: everything there', [DONE], {}, 'Ready to decide', null],
    ['AC-17: one waived', [WAIVED], {}, 'Ready to decide', null],
    [
      'AC-15: nice-to-haves that are open, or done without evidence',
      [DONE, NICE, { ...NICE, state: 'done' }, { ...NICE, state: 'waived' }],
      {},
      'Ready to decide',
      null,
    ],
    [
      'AC-19: a way back that says there is none',
      [DONE],
      { back: 'None. The old contract ends that day' },
      'Ready to decide',
      null,
    ],
    [
      'a name and a day without a decision',
      [DONE],
      { by: 'Ana', day: 'Monday' },
      'Ready to decide',
      null,
    ],
    [
      'AC-26: go, with a name and a day',
      [DONE],
      { decision: 'go', by: 'Ana', day: 'Monday' },
      'Decided',
      null,
    ],
  ])('%s', (_, rows, parts, status, next) => {
    expect(statusOf(rows, parts)).toBe(status);
    expect(nextStep(launch(rows, parts))).toEqual(next);
  });

  // Each has the problems of all that come after it.
  const ORDER = [
    [[], '', 'Add a condition'],
    [[{ ...NICE, text: '', owner: '' }], '', 'Write every condition'],
    [[{ ...NICE, owner: '' }], '', 'Name a must-have'],
    [
      [OPEN, NO_EVIDENCE, { ...WAIVED, reason: '' }, { ...NICE, owner: '' }],
      '',
      'Give every condition an owner',
    ],
    [
      [OPEN, NO_EVIDENCE, { ...WAIVED, reason: '' }],
      '',
      'Say who waived it, and why',
    ],
    [[OPEN, NO_EVIDENCE], '', 'Show the evidence'],
    [[OPEN], '', 'Plan the way back'],
    [[OPEN], 'Turn it off', 'Not ready'],
    [[DONE], 'Turn it off', 'Finish the decision'],
  ];

  test('AC-24: the first status that fits wins, also when someone said go', () => {
    expect(
      ORDER.map(([rows, back]) => statusOf(rows, { back, decision: 'go' })),
    ).toEqual(ORDER.map(([, , status]) => status));
  });

  test('AC-27: a no-go only asks for conditions, a name and a day', () => {
    const no = { decision: 'no' };
    const signed = { ...no, by: 'Ana', day: 'Monday' };
    expect(
      ORDER.map(([rows, back]) => [
        statusOf(rows, { ...no, back }),
        statusOf(rows, { ...signed, back }),
      ]),
    ).toEqual([
      ['Add a condition', 'Add a condition'],
      ['Write every condition', 'Write every condition'],
      ...Array(7).fill(['Finish the decision', 'Decided']),
    ]);
    expect(nextStep(launch([OPEN], { ...no, back: '' }))).toEqual({
      message: 'Who made the decision?',
      action: 'Go to the decision',
      goTo: { part: 'by' },
    });
    expect(nextStep(launch([OPEN], { ...signed, back: '' }))).toBeNull();
  });

  test('AC-28: without the decision, the status is what it was before', () => {
    const signed = { by: 'Ana', day: 'Monday' };
    expect(statusOf([OPEN], { ...signed, decision: 'no' })).toBe('Decided');
    expect(statusOf([OPEN], { ...signed, decision: '' })).toBe('Not ready');
    expect(statusOf([DONE], { ...signed, decision: 'go' })).toBe('Decided');
    expect(statusOf([DONE], { ...signed, decision: '' })).toBe(
      'Ready to decide',
    );
  });
});

describe('R4: the counts', () => {
  test.each([
    [[], ['0 conditions', '0 must-haves open', '0 waived']],
    [[OPEN], ['1 condition', '1 must-have open', '0 waived']],
    [
      [DONE, WAIVED],
      ['2 conditions', '0 must-haves open', '1 waived'],
    ],
    [
      // Open are the first three and the one without text.
      [
        OPEN,
        NO_EVIDENCE,
        { ...WAIVED, reason: '' },
        { text: '' },
        WAIVED,
        WAIVED,
        DONE,
      ],
      ['7 conditions', '4 must-haves open', '2 waived'],
    ],
    [
      // Nice-to-haves are only in the first number.
      [NICE, { ...NICE, state: 'done' }, { ...WAIVED, kind: 'nice' }],
      ['3 conditions', '0 must-haves open', '0 waived'],
    ],
  ])('%j', (rows, words) => {
    expect(
      counts(launch(rows)).map((one) => `${one.count} ${one.words}`),
    ).toEqual(words);
  });
});
