// What reviews of the explanation and the traps found, each with the formula that showed
// it.
import process from 'node:process';
import { expect, test } from 'vitest';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { createItem } from '../../lib/sheet/work.js';
import { csvRows, csvColumns, toMarkdown } from '../../lib/sheet/out.js';
import { toCsv } from '../../lib/export.js';
import { explain } from './explain.js';
import { findingsOf, nextStep, setReason, sheet } from './logic.js';
import { findTraps, movesIfCopied } from './traps.js';

// The mutation tests run the code in a slower copy.
const SLOWER = process.env.TOOL ? 10 : 1;

const ids = (text, options) => findTraps(text, options).map(({ id }) => id);
const itemOf = (parts) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  title: 'Mine',
  ...parts,
});

test.each([
  '=A2/(60*24)',
  '=A2/10^6',
  '=A2/(1+21%)',
  '=A2/21%',
  '=IF($B2=0,"",A2/B2)',
  '=IF(B2=0,"",A2/$B$2)',
])('%s has nothing in it that can be zero', (text) => {
  expect(ids(text)).toEqual([]);
});
test.each(['=A2/0', '=A2/(B2*24)', '=A2/(1+rate)', '=A2/SUM(B2:B9)'])(
  '%s can divide by zero',
  (text) => {
    expect(ids(text)).toContain('zero');
  },
);

test.each([
  '=IF(ISNUMBER(A2),IF(A2=0,"zero","other"),"")',
  '=IF(AND(ISNUMBER(A2),A2>=0),"ok","")',
  '=IF(TRIM(A2)="","",IF(A2=0,"a","b"))',
  '=IF(LEN(TRIM(A2))=0,"",IF(A2=0,"a","b"))',
  '=IF($A2="","",IF(A2=0,"a","b"))',
])('%s keeps an empty cell out', (text) => {
  expect(ids(text)).toEqual([]);
});

test('a dollar sign makes no other cell of it', () => {
  expect(ids('=IF($A1>50,"middle",IF(A1>90,"top","low"))')).toEqual(['never']);
  // But the words are two steps, and two parts.
  expect(explain('=ABS($A1)+ABS(A1)').steps).toHaveLength(3);
});

test.each([
  '=LET(c,LEFT(A2,1),IF(c="5","yes","no"))',
  '=IF(IFERROR(LEFT(A2,1),"")="5","yes","no")',
  '=IF(IF(B2=1,LEFT(A2,1),"")="5","yes","no")',
])('the quotes are needed in %s', (text) => {
  expect(ids(text)).not.toContain('quotes');
});
test('a name for a cell can still be a number', () => {
  expect(ids('=LET(c,A2,IF(c="5","yes","no"))')).toContain('quotes');
});

test.each([
  ['=LARGE(IF(A2:A9="x",B2:B9),1)', 'A2:A9'],
  ['=INDEX($C$2:$C$9,MATCH(TRUE,EXACT(A2,F2:F9),0))', 'F2:F9'],
])('%s has a list that moves, one function deeper', (text, part) => {
  expect(ids(text, { copied: 'down' })).toContain('moves');
  expect(movesIfCopied(text).part).toBe(part);
});
test('SUM in a lookup needs no whole list', () => {
  expect(movesIfCopied('=INDEX($C$2:$C$9,SUM(B2:D2))')).toBeNull();
});
test('one row that moves loses no first row', () => {
  const [found] = findTraps('=COUNTIF(B2:F2,"x")', { copied: 'down' });
  expect(found.why).toMatch(/^One row down, it looks in the next row\./);
});

test.each([
  ['=SUM(Sales[Est. Cost])', 'Sales[Est. Cost]'],
  ["=SUM('No. Items'!B2:B9)", "'No. Items'!B2:B9"],
  ['=COUNTIF(A2:A9,"Dr. Who")', '"Dr. Who"'],
])('the sentence of %s goes on after a point in a name', (text, words) => {
  const { sentence, steps } = explain(text);
  expect(sentence).toContain(words);
  expect(steps[0].says).toContain(words);
});

test('many quotes never stop the page', () => {
  const quotes = '"'.repeat(58);
  const start = performance.now();
  explain(`=CONCATENATE("${quotes}","${quotes}",'a"b'!A1)`);
  expect(performance.now() - start).toBeLessThan(500 * SLOWER);
});

test.each(['=Sales[[#Totals],[Amount]]*1.21', '=(B2:B9 A5:D5)*2'])(
  '%s is one cell',
  (text) => {
    const { says } = explain(text).steps.at(-1);
    expect(says).not.toMatch(/fills|cell by cell/);
  },
);
test('a column of a table is more than one', () => {
  expect(explain('=Sales[Amount]*1.21').steps[0].says).toContain('fills');
  expect(explain('=(B2:B9 A5:D7)*2').steps[0].says).toContain('3 cells');
});

test.each([
  ['~*', 'is "*"'],
  ['*~?*', 'fits "*~?*" (* stands for any text and a sign after ~ is'],
  ['a*', 'fits "a*" (* stands for any text)'],
])('a condition "%s" %s', (sign, words) => {
  expect(explain(`=COUNTIF(A2:A9,"${sign}")`).steps[0].says).toContain(words);
});

test('names of functions are in capitals, without a prefix', () => {
  expect(explain('=sum(a1:a3)').steps[0].written).toBe('SUM(a1:a3)');
  expect(explain('=_xlfn.XLOOKUP(A2,F2:F9,G2:G9)').steps[0].written).toBe(
    'XLOOKUP(A2,F2:F9,G2:G9)',
  );
});

test('a reason finds its part back when that has a line break in a text', () => {
  const formula = '=IFERROR(SUBSTITUTE(A2,"\n",", "),"")';
  let item = itemOf({ formula });
  item = setReason(item, findingsOf(item)[0], 'Agreed');
  expect(nextStep(item)).toBeNull();
  const csv = toCsv(csvColumns(sheet), csvRows(sheet, { formulas: [item] }));
  for (const { found } of [
    fromCsv(sheet, csv),
    fromText(sheet, toMarkdown(sheet, item)),
  ]) {
    expect(found[0].problem).toBeFalsy();
    expect(found[0].value.formula).toBe(formula);
    expect(nextStep(found[0].value)).toBeNull();
  }
});

test('60 reasons fit. The next takes the place of one that is about nothing here', () => {
  const formula = `=${Array.from({ length: 61 }, (_, i) => `A1/B${i + 1}`).join('+')}`;
  let item = itemOf({ formula });
  const all = findingsOf(item);
  expect(all).toHaveLength(61);
  for (const one of all.slice(0, 60)) item = setReason(item, one, 'Fine');
  expect(item.keeps).toHaveLength(60);
  expect(setReason(item, all[60], 'Fine')).toBe(item);
  const other = { ...item, formula: formula.replace('B1+', 'C1+') };
  const more = setReason(other, findingsOf(other)[0], 'Fine');
  expect(more.keeps).toHaveLength(60);
  expect(more.keeps.at(-1).part).toBe('C1');
});

const HEAD = "name,formula,trap,part,why that's fine";
test('an empty formula cell means the same as the row above it', () => {
  const { found } = fromCsv(
    sheet,
    `${HEAD}\nMine,=TODAY()-B2,It recalculates all the time,TODAY(),a\nMine,,It hides every error,B2,b\n`,
  );
  expect(found).toHaveLength(1);
  expect(found[0].value.keeps).toHaveLength(2);
});
test('a choice in two letter cases is one choice', () => {
  const { found } = fromCsv(
    sheet,
    `${HEAD},copy it\nMine,=NOW(),It recalculates all the time,NOW(),a,Down\nMine,=NOW(),It hides every error,B2,b,down\n`,
  );
  expect(found[0].problem).toBeFalsy();
  expect(found).toHaveLength(1);
});

test('a line that looks like a heading stays in the formula', () => {
  for (const formula of ['\n## ', '="a\n## b"', '```\n# x']) {
    const { found } = fromText(sheet, toMarkdown(sheet, itemOf({ formula })));
    expect(found.map(({ value }) => value.formula)).toEqual([formula]);
  }
});

test('a numbered note is named, and a step is not', () => {
  const text = (line) => `## Mine\n\n\`\`\`\n=TODAY()\n\`\`\`\n\n${line}\n`;
  expect(
    fromText(sheet, text('1. TODAY(): gives the date.')).found[0].problem,
  ).toBeFalsy();
  expect(
    fromText(sheet, text('1. Ask Kim about this one.')).found[0].problem,
  ).toContain('Ask Kim');
});

test('a formula with hundreds of findings and 60 reasons is not slow', () => {
  const formula = `=${Array.from({ length: 700 }, (_, i) => `A1/B${i + 1}`).join('+')}`;
  let item = itemOf({ formula });
  for (const one of findingsOf(item).slice(0, 60))
    item = setReason(item, one, 'Fine');
  const start = performance.now();
  nextStep(item);
  sheet.status(item);
  expect(performance.now() - start).toBeLessThan(500 * SLOWER);
});
