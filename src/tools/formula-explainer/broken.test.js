// What the breaker found in the finished tool on 30 December 2026.
import { expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { fromText } from '../../lib/sheet/in.js';
import { toMarkdown } from '../../lib/sheet/out.js';
import { explain } from './explain.js';
import { findingsOf, nextStep, partOf, setReason, sheet } from './logic.js';

const about = (parts) => ({ ...createItem(sheet, 'a', 1), ...parts });
const saysOf = (formula, program = 'excel') =>
  explain(formula, { program })
    .steps.map(({ says }) => says)
    .join(' ');

test('five formulas come in when two of them have three backticks', () => {
  const formulas = ['=A1', '="```"&A1', '=A3', '="```"&A4', '=A5'];
  const text = formulas
    .map((formula, index) =>
      toMarkdown(sheet, about({ title: `Number ${index}`, formula })),
    )
    .join('\n');
  const { found, problem } = fromText(sheet, text);
  expect(problem).toBeUndefined();
  expect(found.map(({ value }) => value.formula)).toEqual(formulas);
});

test('a reason for a long part is not for another one that starts the same', () => {
  const start = `IF(A1>1,"${'text '.repeat(45)}",1)`;
  const formula = `=IFERROR(${start}+SUM(A1),0)&IFERROR(${start}+SUM(B1),0)`;
  const item = about({ formula, copied: 'no' });
  const [one, two] = findingsOf(item);
  expect(partOf(one)).not.toBe(partOf(two));
  expect(partOf(one).length).toBeLessThanOrEqual(200);
  const kept = findingsOf(setReason(item, one, 'ok'));
  expect(kept.map(({ isKept }) => isKept)).toEqual([true, false]);
});

test('a column that the range does not have', () => {
  expect(saysOf('=VLOOKUP(A1,B2:C9,3,FALSE)')).toContain(
    'But B2:C9 only has 2 columns, so it gives #REF! when it finds the value.',
  );
  expect(saysOf('=HLOOKUP(A1,B1:F2,3,FALSE)')).toContain('only has 2 rows');
  expect(saysOf('=VLOOKUP(A1,B:C,0,0)')).toContain(
    'there is no column 0, so it gives #VALUE! when it finds the value.',
  );
  for (const formula of [
    '=VLOOKUP(A1,B2:C9,2,FALSE)',
    '=VLOOKUP(A1,B2:C9,2.9,FALSE)',
    '=VLOOKUP(A1,B2:C9,D1,FALSE)',
    '=VLOOKUP(A1,B:C,3,FALSE)',
  ])
    expect(saysOf(formula)).not.toContain('But');
});

test('three minus signs', () => {
  expect(saysOf('=---A1')).not.toContain('TRUE becomes 1');
  expect(saysOf('=--A1')).toContain('TRUE becomes 1');
  // One cell of a range can be TRUE or a text.
  for (const formula of ['=--@A1:A9', '=--@Sales[Done]'])
    expect(saysOf(formula)).toContain('TRUE becomes 1');
});

test.each(['={1;2},3', '=A1,5', '=1.234,56', '=IF(A1>1,"a","b"),2'])(
  'a comma that is no separator, and no ";" either: %s',
  (formula) => {
    const { message } = nextStep(about({ formula }));
    expect(message).not.toContain('";"');
    expect(message).toContain('character');
  },
);

test('small ones', () => {
  expect(nextStep(about({ formula: '=' })).action).toBe('Go to "Formula"');
  expect(saysOf('=SEQUENCE(5)')).toContain('5 rows and 1 column,');
  expect(saysOf('=SEQUENCE(1,A1)')).toContain('1 row and A1 columns,');
  expect(saysOf('=A1/0')).toContain('Dividing by 0 gives #DIV/0!.');
  expect(saysOf('=DATEDIF(A1,B1,"X")')).toContain('gives #NUM!');
  expect(saysOf('=DATEDIF(A1,B1,"d")')).toContain('days');
});
