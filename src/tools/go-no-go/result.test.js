import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { resultLine, resultText } from './result.js';

const DONE = { text: 'Orders arrive', state: 'done', evidence: 'Report 7' };
const OPEN = { text: 'Backups are tested' };
const SIGNED = { by: 'Ana', day: 'May 3, 2027' };
const EARLY = "The decision is go, but this checklist isn't ready yet.";

const launch = (rows, parts = {}) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  title: 'Mine',
  back: 'Turn it off',
  ...parts,
  conditions: rows.map((row, index) =>
    newRow(sheet, 'conditions', `c${index + 1}`, { owner: 'Ana', ...row }),
  ),
});
const linesOf = (rows, parts) =>
  resultText(launch(rows, parts)).trimEnd().split('\n');

describe('R10: the first line', () => {
  test.each([
    ['no text', [DONE, { text: ' ' }], {}],
    ['only nice-to-haves', [{ ...DONE, kind: 'nice' }], {}],
    ['no owner', [{ ...DONE, owner: '' }], {}],
    ['waived without a name', [{ ...OPEN, state: 'waived', reason: 'x' }], {}],
    ['done without evidence', [{ ...OPEN, state: 'done' }], {}],
    ['no way back', [DONE], { back: ' ' }],
    ['AC-20: an open must-have', [DONE, OPEN], {}],
    ['AC-24: go too early', [OPEN], { decision: 'go', ...SIGNED }],
    ['go without a way back', [DONE], { decision: 'go', ...SIGNED, back: '' }],
    ['a no-go without text', [{ text: '' }], { decision: 'no', ...SIGNED }],
  ])('not ready: %s', (_, rows, parts) => {
    expect(resultLine(launch(rows, parts))).toBe('Not ready');
    expect(linesOf(rows, parts).slice(0, 2)).toEqual(['Mine', 'Not ready']);
  });

  test.each([
    ['AC-21', [DONE], {}, 'Ready to decide'],
    ['a name and a day only', [DONE], SIGNED, 'Ready to decide'],
    [
      'AC-26',
      [DONE],
      { decision: 'go', ...SIGNED },
      'Decided: go. Ana, May 3, 2027',
    ],
    ['no name or day', [DONE], { decision: 'go' }, 'Decided: go'],
    ['no day', [DONE], { decision: 'go', by: 'Ana' }, 'Decided: go. Ana'],
    [
      'no name',
      [DONE],
      { decision: 'go', by: ' ', day: 'Monday' },
      'Decided: go. Monday',
    ],
    [
      'AC-27',
      [OPEN],
      { decision: 'no', ...SIGNED },
      'Decided: no-go. Ana, May 3, 2027',
    ],
    [
      'a no-go with nothing else',
      [{ ...OPEN, kind: 'nice', owner: '' }],
      { decision: 'no', back: '' },
      'Decided: no-go',
    ],
  ])('%s', (_, rows, parts, line) => {
    expect(resultLine(launch(rows, parts))).toBe(line);
    expect(linesOf(rows, parts).slice(0, 2)).toEqual(['Mine', line]);
  });
});

describe('R10: the text', () => {
  test('AC-22: is the layout of the spec', () => {
    const checklist = launch(
      [
        { ...DONE, text: 'A test order arrives at the warehouse' },
        {
          text: 'Backups are tested',
          state: 'waived',
          waivedBy: 'the operations lead',
          reason: 'The old system keeps its own backups until June',
        },
        { text: 'The store works in Spanish', kind: 'nice' },
      ],
      {
        title: 'New online store',
        back: 'Turn the old store back on. It takes 10 minutes',
        trigger: 'More than 5 failed payments in 10 minutes',
        decision: 'go',
        by: 'The head of sales',
        day: 'May 3, 2027',
        why: 'The old contract ends in June',
      },
    );
    expect(resultText(checklist).trimEnd()).toBe(`New online store
Decided: go. The head of sales, May 3, 2027
Why: The old contract ends in June

The way back: Turn the old store back on. It takes 10 minutes
When to go back: More than 5 failed payments in 10 minutes

Waived must-haves:
- 2. Backups are tested. Waived by the operations lead: The old system keeps its own backups until June

Nice-to-haves not done:
- 3. The store works in Spanish`);
  });

  test('AC-16, AC-17, AC-20: each condition is in its own list, with what is missing', () => {
    const waived = { state: 'waived', waivedBy: 'Ben', reason: 'June' };
    expect(
      linesOf([
        { text: 'One', kind: 'nice', state: 'waived' },
        { text: 'Two', ...waived },
        { text: 'Three', state: 'done' },
        { text: 'Four', ...waived, waivedBy: ' ', reason: '' },
        { text: 'Five', ...waived, waivedBy: '' },
        { text: 'Six', ...waived, reason: ' ' },
        { text: 'Seven' },
        { text: 'Eight', kind: 'nice', state: 'done' },
        { text: 'Nine', state: 'done', evidence: 'Report 7' },
        { text: 'Ten', kind: 'nice' },
      ]),
    ).toEqual([
      'Mine',
      'Not ready',
      '',
      'The way back: Turn it off',
      '',
      'Still open:',
      '- 3. Three (no evidence)',
      '- 4. Four (no name)',
      '- 5. Five (no name)',
      '- 6. Six (no reason)',
      '- 7. Seven',
      '',
      'Waived must-haves:',
      '- 2. Two. Waived by Ben: June',
      '',
      'Nice-to-haves not done:',
      '- 1. One',
      '- 10. Ten',
    ]);
  });

  test('AC-27: a no-go still lists what is open', () => {
    expect(
      linesOf([DONE, OPEN], { decision: 'no', ...SIGNED, back: '' }),
    ).toEqual([
      'Mine',
      'Decided: no-go. Ana, May 3, 2027',
      '',
      'Still open:',
      '- 2. Backups are tested',
    ]);
  });

  test('what has nothing to say is left out', () => {
    expect(linesOf([DONE], { back: '' })).toEqual([
      'Mine',
      'Not ready',
      'To do first: Plan the way back',
    ]);
    expect(linesOf([DONE], { back: ' ', trigger: 'It stops' })).toEqual([
      'Mine',
      'Not ready',
      'To do first: Plan the way back',
      '',
      'When to go back: It stops',
    ]);
  });

  test('a condition without text is left out, and the numbers go on', () => {
    expect(linesOf([{ text: ' ' }, OPEN, OPEN]).slice(4)).toEqual([
      '',
      'Still open:',
      '- 2. Backups are tested',
      '- 3. Backups are tested',
    ]);
  });

  test('odd text stays as it was typed', () => {
    const odd = ['=1+1', '+3', '-5', '@home', 'Caf\u00e9 \u{1F680}'];
    expect(linesOf(odd.map((text) => ({ text }))).slice(-5)).toEqual([
      '- 1. =1+1',
      '- 2. +3',
      '- 3. -5',
      '- 4. @home',
      '- 5. Caf\u00e9 \u{1F680}',
    ]);
  });

  test('without conditions there is none', () => {
    for (const parts of [{}, { decision: 'no', ...SIGNED }]) {
      expect(resultText(launch([], parts))).toBe('');
      expect(resultLine(launch([], parts))).toBe('');
    }
  });
});

describe('R11: someone said go too early', () => {
  test('AC-24: a line says so', () => {
    expect(linesOf([DONE, OPEN], { decision: 'go', ...SIGNED })).toContain(
      EARLY,
    );
  });

  test.each([
    ['no decision', [OPEN], {}],
    ['a no-go', [OPEN], { decision: 'no', ...SIGNED }],
    ['a go that counts', [DONE], { decision: 'go', ...SIGNED }],
  ])('not with %s', (_, rows, parts) => {
    expect(resultText(launch(rows, parts))).not.toContain('Someone said go');
  });
});
