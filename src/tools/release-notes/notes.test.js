import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { notesOf, notesPlain, notesText } from './notes.js';

const releaseOf = (rows, parts) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  title: 'Library app, May',
  ...parts,
  changes: rows.map((row, index) =>
    newRow(sheet, 'changes', `c${index + 1}`, row),
  ),
});
// Without the empty lines, which make no difference to what it says.
const linesIn = (text) =>
  text
    .split('\n')
    .map((line) => line.trimEnd())
    .filter(Boolean);
const TIME = { text: 'You can pick your own time', kind: 'new' };
const CARD = {
  text: 'The old cards stop',
  kind: 'improved',
  who: 'VIP members',
  action: 'yes',
  todo: 'Choose a new password',
  by: 'June 1',
};

test('AC-20, AC-21, AC-23: the notes are in the order that people read', () => {
  const release = releaseOf(
    [
      { text: 'Books show the right day', kind: 'fixed', who: 'VIP members' },
      { ...TIME, who: 'customers' },
      CARD,
      { ...TIME, text: 'You can block a card' },
    ],
    { day: 'May 3, 2027', intro: 'This month was all about books.' },
  );
  expect(linesIn(notesText(release))).toEqual([
    '# Library app, May',
    'May 3, 2027',
    'This month was all about books.',
    '## What you need to do',
    '- Choose a new password by June 1. For: VIP members.',
    '## New',
    '- You can pick your own time. For: customers.',
    '- You can block a card.',
    '## Improved',
    '- The old cards stop. For: VIP members.',
    '## Fixed',
    '- Books show the right day. For: VIP members.',
  ]);
  expect(linesIn(notesPlain(release))).toEqual([
    'Library app, May',
    'May 3, 2027',
    'This month was all about books.',
    'What you need to do:',
    '- Choose a new password by June 1. For: VIP members.',
    'New:',
    '- You can pick your own time. For: customers.',
    '- You can block a card.',
    'Improved:',
    '- The old cards stop. For: VIP members.',
    'Fixed:',
    '- Books show the right day. For: VIP members.',
  ]);
});

test('typed symbols stay as they are in Markdown', () => {
  const release = releaseOf([{ ...TIME, text: 'Use *stars* and <b>' }]);
  expect(notesText(release)).toContain('- Use \\*stars\\* and \\<b\\>.');
  expect(notesPlain(release)).toContain('- Use *stars* and <b>.');
});

test('without a day, a first line or other kinds, those are left out', () => {
  expect(linesIn(notesText(releaseOf([TIME], { day: '  ' })))).toEqual([
    '# Library app, May',
    '## New',
    '- You can pick your own time.',
  ]);
});

test.each([
  ['You can pay', 'You can pay.'],
  ['You can pay.', 'You can pay.'],
  ['You can pay!', 'You can pay!'],
  ['Did you lose it?', 'Did you lose it?'],
])('R11: %j ends as %j', (text, ending) => {
  const last = (words) => linesIn(notesText(releaseOf(words))).at(-1);
  expect(last([{ ...TIME, text }])).toBe(`- ${ending}`);
  expect(last([{ ...TIME, text, who: 'customers.' }])).toBe(
    `- ${ending} For: customers.`,
  );
});

describe('what people need to do', () => {
  test('R7: what is under it only shows with "Yes"', () => {
    const text = notesText(releaseOf([{ ...CARD, action: 'no' }]));
    expect(text).not.toContain('What you need to do');
    expect(text).not.toContain('Choose a new password');
    expect(text).not.toContain('June 1');
  });

  test('without what to do and by when, it shows the change itself', () => {
    const lines = linesIn(
      notesText(releaseOf([{ ...CARD, todo: '', by: ' ' }])),
    );
    expect(lines[1]).toBe('## What you need to do');
    expect(lines[2]).toMatch(/^- The old cards stop\./);
  });

  test.each([
    ['June 1', 'by June 1'],
    ['before June 1', 'before June 1'],
    ['By Friday', 'by Friday'],
    ['on May 3, 2027', 'on May 3, 2027'],
    ['the next time you sign in', 'the next time you sign in'],
    ['From June 1', 'from June 1'],
    ['No later than June 1', 'no later than June 1'],
    ['immediately', 'immediately'],
    ['5 p.m', 'by 5 p.m'],
    ['the end of May', 'by the end of May'],
    ['Monday', 'by Monday'],
  ])('with %j it reads "%s"', (by, words) => {
    const release = releaseOf([
      { ...CARD, todo: 'Choose a new password.', by },
    ]);
    expect(linesIn(notesText(release))[2]).toBe(
      `- Choose a new password ${words}. For: VIP members.`,
    );
  });

  test('without by when, it still says what to do', () => {
    expect(linesIn(notesText(releaseOf([{ ...CARD, by: '' }])))[2]).toBe(
      '- Choose a new password. For: VIP members.',
    );
  });
});

test('AC-22: a change that is not in the notes is nowhere in them', () => {
  const release = releaseOf([
    { ...CARD, kind: 'inside' },
    TIME,
    { text: 'You can wait here' },
    { text: '  ', kind: 'fixed', who: 'customers' },
  ]);
  expect(linesIn(notesText(release))).toEqual([
    '# Library app, May',
    '## New',
    '- You can pick your own time.',
  ]);
  expect(linesIn(notesPlain(release))).toEqual([
    'Library app, May',
    'New:',
    '- You can pick your own time.',
  ]);
});

test.each([
  ['no changes', []],
  ['a change without a kind', [{ text: 'You can pay online' }]],
  ['a change without text', [{ text: ' ', kind: 'new' }]],
  ['a change that is not in them', [{ ...TIME, kind: 'inside' }]],
])('with only %s there are no notes', (_, rows) => {
  const release = releaseOf(rows, { day: 'May 3, 2027' });
  expect(notesText(release)).toBe('');
  expect(notesPlain(release)).toBe('');
});

test('spaces around the texts are left out', () => {
  const { day, intro, parts } = notesOf(
    releaseOf(
      [
        { ...TIME, text: ` ${TIME.text} `, who: ' customers ' },
        { ...CARD, todo: ' Choose a new password. ', by: ' June 1 ' },
        { ...CARD, text: ' The old cards stop ', todo: '', who: '' },
      ],
      { day: ' May 20 ', intro: ' Hello ' },
    ),
  );
  expect([day, intro]).toEqual(['May 20', 'Hello']);
  expect(parts.map(({ items }) => items)).toEqual([
    [
      'Choose a new password by June 1. For: VIP members.',
      'The old cards stop.',
    ],
    ['You can pick your own time. For: customers.'],
    ['The old cards stop. For: VIP members.', 'The old cards stop.'],
  ]);
});

test('only a period or a "!" at the end is left out of what to do', () => {
  const todoOf = (todo) =>
    notesOf(releaseOf([{ ...CARD, todo, who: '' }])).parts[0].items[0];
  expect(todoOf('Go to app.example! Then sign in!')).toBe(
    'Go to app.example! Then sign in by June 1.',
  );
});
