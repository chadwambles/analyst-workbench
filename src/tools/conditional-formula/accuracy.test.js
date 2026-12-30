import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import closed from './accuracy/closed.json';
import open from './accuracy/open.json';
import { emptyGets, never, twoFit, uncovered } from './cover.js';
import { formulasFor } from './formula.js';
import { sheet } from './logic.js';
import { answerFor, counts, totalOf } from './result.js';

// The 120 questions of R14. Half of them stayed closed until step 73.6.
const questions = [...open, ...closed];

const withIds = (rows) => rows.map((row, nr) => ({ id: `r${nr}`, ...row }));
const setOf = ({ set }) => ({
  ...createItem(sheet, 's1', '2027-05-20T09:00:00.000Z'),
  ...set,
  columns: withIds(set.columns),
  rules: withIds(set.rules),
});
const named = (list) => list.map((question) => [question.id, question]);
const answered = questions.filter(({ noFormula }) => !noFormula);
const labels = named(answered.filter(({ set }) => set.kind === 'label'));
const totals = named(answered.filter(({ set }) => set.kind === 'total'));

// An answer that is a cell moves down with the rows, unless it stays the same cell.
const othersFor = ({ set, others = {} }, down) => {
  const cells = [set.otherwise, ...set.rules.map(({ answer }) => answer)];
  return Object.fromEntries(
    cells.flatMap((cell) => {
      const [, column, row] = /^([A-Z]+)(\d+)$/.exec(cell) ?? [];
      if (!column) return [];
      const from = set.sameCell ? cell : `${column}${Number(row) + down}`;
      return from in others ? [[cell, others[from]]] : [];
    }),
  );
};

// 1 January 1970 is day 25569.
const daysOf = (text) => Date.parse(text) / 86400000 + 25569;

// The kind of case that an example is, in words, so that any example of it will do.
function kindOf({ columns, rules }, cells) {
  return cells
    .map((cell, at) => {
      if (cell === null) return 'empty';
      const { kind } = columns[at];
      const limits = rules
        .flatMap((rule) => [rule[`a${at + 1}`], rule[`b${at + 1}`]])
        .filter((text) => text !== '');
      if (kind === 'text') {
        const text = cell.toLowerCase();
        return limits.some((limit) => limit.toLowerCase() === text)
          ? `is ${text}`
          : 'another text';
      }
      const size = kind === 'date' ? Math.floor(cell.date) : cell;
      const sizes = limits.map(kind === 'date' ? daysOf : Number);
      if (sizes.includes(size)) return `on ${size}`;
      return `past ${new Set(sizes.filter((limit) => limit < size)).size} limits`;
    })
    .join(', ');
}

test('there are 120 questions', () => {
  expect(questions).toHaveLength(120);
  expect(labels.length).toBeGreaterThan(0);
  expect(totals.length).toBeGreaterThan(0);
});

test.each(named(questions))('%s: the status', (_, question) => {
  const set = setOf(question);
  expect(sheet.status(set)).toBe(question.status);
  expect(formulasFor(set).length > 0).toBe(!question.noFormula);
});

test.each(named(answered))('%s: what is not covered', (_, question) => {
  const kinds = (examples) =>
    examples.map((cells) => kindOf(question.set, cells)).toSorted();
  const found = uncovered(setOf(question)).map(({ cells }) => cells);
  expect(kinds(found)).toEqual(kinds(question.uncovered));
});

test.each(named(answered))('%s: what is never reached', (_, question) => {
  const found = never(setOf(question)).map(({ number }) => number);
  expect(found.toSorted((a, b) => a - b)).toEqual(question.never);
});

test.each(named(answered))('%s: what the page warns for', (_, question) => {
  const set = setOf(question);
  const { warns } = question;
  expect(emptyGets(set) !== null).toBe(warns.includes('empty-gets-rule'));
  expect(twoFit(set).length > 0).toBe(warns.includes('two-fit'));
});

describe('a label', () => {
  test.each(labels)('%s: each row', (_, question) => {
    const set = setOf(question);
    const found = question.rows.map(({ cells }, down) =>
      answerFor(set, cells, othersFor(question, down)),
    );
    expect(found).toEqual(
      question.rows.map(({ rule, gives }) => ({ rule, gives })),
    );
  });
});

describe('a total', () => {
  test.each(totals)('%s: each row, and the total', (_, question) => {
    const set = setOf(question);
    expect(question.rows.map(({ cells }) => counts(set, cells))).toEqual(
      question.rows.map((row) => row.counts),
    );
    expect(totalOf(set, question.rows)).toEqual(question.total);
  });
});
