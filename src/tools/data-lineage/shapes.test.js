import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { layOut, toShapes } from './diagram.js';
import { findingsAt, nextStep, sheet } from './logic.js';

// One step: [name, what it gets its numbers from, other parts].
const mapOf = (rows) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  steps: rows.map(([name, from = '', parts = {}], index) =>
    newRow(sheet, 'steps', `a${index + 1}`, {
      name,
      from,
      kind: 'step',
      who: 'Data team',
      way: 'auto',
      ...parts,
    }),
  ),
});
const SOURCE = { kind: 'source' };
const REPORT = { kind: 'report' };
const measure = (text, isBold) => text.length * (isBold ? 8 : 7);
const boxesOf = (rows) =>
  toShapes(layOut(mapOf(rows), measure)).filter(({ type }) => type === 'group');
const wordsOf = ({ shapes }) =>
  shapes.flatMap(({ text }) => (text === undefined ? [] : [text]));

describe('R11: what is in a box', () => {
  test('its name in bold, its owner under it, and "by hand"', () => {
    const rows = [['Cash register', '', { ...SOURCE, way: 'hand' }]];
    const [{ x, y, width, height }] = layOut(mapOf(rows), measure).boxes;
    expect([width, height]).toEqual([24 + 13 * 8, 30 + 2 * 22 + 6]);
    const text = (words, down, isBold) => ({
      type: 'text',
      text: words,
      x: x + 12,
      y: y + down,
      isBold,
      align: 'start',
    });
    expect(boxesOf(rows)).toEqual([
      {
        type: 'group',
        data: { step: 'Cash register' },
        shapes: [
          {
            type: 'box',
            x,
            y,
            width,
            height,
            radius: 8,
            fill: 'panel',
            line: 'ink',
          },
          text('Cash register', 20, true),
          text('Data team', 46, false),
          text('by hand', 68, false),
        ],
      },
    ]);
  });

  test('the longest line makes the width, and nothing is left out', () => {
    const rows = [['A', '', { ...SOURCE, who: 'The whole finance team' }]];
    expect(layOut(mapOf(rows), measure).width).toBeGreaterThan(22 * 7 + 24);
    expect(boxesOf(rows).map(wordsOf)).toEqual([
      ['A', 'The whole finance team'],
    ]);
    // Without an owner there is only the name.
    expect(boxesOf([['A', '', { who: '' }]]).map(wordsOf)).toEqual([['A']]);
  });

  test('a name of 30 letters fits, and one of 31 is cut', () => {
    const [thirty, more] = ['n'.repeat(30), 'n'.repeat(31)];
    expect(wordsOf(boxesOf([[thirty]])[0])[0]).toBe(thirty);
    expect(wordsOf(boxesOf([[more]])[0])[0]).toBe(`${thirty}...`);
    expect(boxesOf([[more]])[0].data).toEqual({ step: more });
  });

  test('a report, a missing step and an unknown source each look different', () => {
    const boxes = boxesOf([['Sales', 'Old list, Unknown', REPORT]]);
    expect(boxes.map((box) => [box.shapes[0].fill, ...wordsOf(box)])).toEqual([
      ['allow-bg', 'Sales', 'Data team'],
      ['ground', 'Old list', 'not in the table'],
      ['ground', '?', 'nobody knows'],
    ]);
  });

  test('an arrow knows which boxes it is between', () => {
    const lines = toShapes(
      layOut(
        mapOf([
          ['A', '', SOURCE],
          ['B', 'A', REPORT],
        ]),
        measure,
      ),
    ).filter(({ type }) => type === 'line');
    expect(lines.map(({ data }) => data)).toEqual([{ from: 'A', to: 'B' }]);
  });
});

describe('R11: where a box stands', () => {
  const placesOf = (rows) =>
    Object.fromEntries(
      layOut(mapOf(rows), measure).boxes.map(({ name, x, y }) => [
        name,
        { x, y },
      ]),
    );

  test('a step stands between the ones it gets its numbers from', () => {
    const at = placesOf([
      ['A', '', SOURCE],
      ['B', '', SOURCE],
      ['C', '', SOURCE],
      ['Sum', 'A, B, C', REPORT],
    ]);
    expect(at.A.y).toBeLessThan(at.B.y);
    expect(at.B.y).toBeLessThan(at.C.y);
    expect(at.Sum.y).toBe(at.B.y);
    expect(at.Sum.x).toBeGreaterThan(at.A.x);
  });

  test('boxes stand in the order of what is before them, and not of the table', () => {
    const at = placesOf([
      ['A', '', SOURCE],
      ['B', '', SOURCE],
      ['From B', 'B', REPORT],
      ['From A', 'A', REPORT],
    ]);
    expect(at['From A'].y).toBe(at.A.y);
    expect(at['From B'].y).toBe(at.B.y);
  });
});

describe('R12: what is found at a step', () => {
  const linesAt = (rows, index) =>
    findingsAt(mapOf(rows), index).map(({ id, line }) => `${id}: ${line}`);

  test('each has its own words', () => {
    expect(
      linesAt([['Sales', 'Old list, Unknown', { who: '', way: 'hand' }]], 0),
    ).toEqual([
      'missing: "Old list" isn\'t in the table.',
      'unknown: Nobody can say where some of its numbers come from.',
      'owner: Nobody owns it.',
      'hand: Someone updates it by hand.',
    ]);
    expect(linesAt([['Unknown', '', SOURCE]], 0)).toEqual([
      'unknown: Nobody can say what this source is.',
    ]);
    expect(linesAt([['A', 'A']], 0)).toEqual([
      'loop: It gets its numbers from itself.',
    ]);
    expect(linesAt([['', 'Old list', { who: '' }]], 0)).toEqual([]);
  });

  const all = (reports) => [
    ['Store list', '', SOURCE],
    ...reports.map((name) => [name, 'Store list', REPORT]),
  ];
  test('the step that every report needs, by how many there are', () => {
    expect(linesAt(all(['A', 'B']), 0)).toEqual([
      'all: Every report depends on it.',
    ]);
    expect(nextStep(mapOf(all(['A', 'B']))).message).toMatch(
      /^Both reports depend on "Store list"/,
    );
    expect(nextStep(mapOf(all(['A', 'B', 'C']))).message).toMatch(
      /^All 3 reports depend on "Store list"/,
    );
  });

  test('a report that the others need', () => {
    // What is wrong with the source has a reason, so the report is asked about.
    const start = [
      ['Cash', '', { ...SOURCE, way: 'hand', keep: 'Two people check it' }],
      ['First', 'Cash', REPORT],
    ];
    const messageOf = (names) =>
      nextStep(
        mapOf([...start, ...names.map((name) => [name, 'First', REPORT])]),
      ).message;
    expect(messageOf(['B'])).toMatch(/^The other report depends on "First"/);
    expect(messageOf(['B', 'C'])).toMatch(
      /^The other 2 reports depend on "First"/,
    );
  });
});
