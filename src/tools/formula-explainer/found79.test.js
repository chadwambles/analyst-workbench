// What breaking the tool in milestone 79 showed.
import { describe, expect, test } from 'vitest';
import { explain } from './explain.js';
import { findTraps } from './traps.js';

const lastOf = (text) => explain(text, { program: 'sheets' }).steps.at(-1).says;

describe('AC-11: ARRAYFORMULA says how many answers there are, or leaves it open', () => {
  test.each([
    ['=ARRAYFORMULA(SUM(FILTER(A2:A9,B2:B9>0)*2))', 'SUM'],
    ['=ARRAYFORMULA(SUM(SORT(A2:A9)*2))', 'SUM'],
    ['=ARRAYFORMULA(MAX(UNIQUE(A2:A9)+1))', 'MAX'],
    ['=ARRAYFORMULA(SUM(SEQUENCE(5)*2))', 'SUM'],
    ['=ARRAYFORMULA(COUNTA(FILTER(A2:A9,B2:B9>0)))', 'COUNTA'],
    ['=ARRAYFORMULA(SUM(IFERROR(FILTER(A2:A9,B2:B9>0)*2,0)))', 'SUM'],
    ['=ARRAYFORMULA(SUM(SUMIFS(C2:C9,A2:A9,{"a";"b"})))', 'SUM'],
    ['=ARRAYFORMULA(TEXTJOIN(",",TRUE,A2:A9&"x"))', 'TEXTJOIN'],
    ['=ARRAYFORMULA(SUM(A2:A9*2)+1)', 'SUM'],
  ])('%s gives one', (formula, name) => {
    expect(lastOf(formula)).toContain(
      `The answer is one value, and not one for each row, because of ${name}.`,
    );
  });
  test.each(['=ARRAYFORMULA(A2:A9*2)', '=ARRAYFORMULA(IF(A2:A9>1,1,0))'])(
    '%s gives one for each row',
    (formula) =>
      expect(lastOf(formula)).toContain(
        'for each row, and fills a cell for each answer.',
      ),
  );
  test.each([
    '=ARRAYFORMULA(SUMIFS(C2:C9,A2:A9,E2:E5))',
    '=ARRAYFORMULA(SUMIFS(C2:C9,A2:A9,{"a","b"}))',
    '=ARRAYFORMULA(INDEX(A2:A9*2,3))',
    '=ARRAYFORMULA(FILTER(A2:A9,B2:B9>0))',
  ])('%s is not promised an answer for each row', (formula) => {
    expect(lastOf(formula)).toBe(
      'works out the answer of step ' +
        /step (\d+)/.exec(lastOf(formula))[1] +
        ' for whole ranges. When that gives more than one answer, it fills a cell for each.',
    );
  });
});

describe('a cell as a condition keeps the 0 out', () => {
  const says = (text) =>
    explain(text, { program: 'excel' })
      .steps.map((step) => step.says)
      .join('\n');
  test.each([
    '=IF(B2,A2/B2,0)',
    '=IF(NOT(B2=0),A2/B2,0)',
    '=IF(NOT(B2),0,A2/B2)',
    '=IF(AND(B2,A2>1),A2/B2,0)',
  ])('%s', (formula) => {
    expect(says(formula)).toContain("B2 isn't 0 or empty here");
    expect(says(formula)).not.toContain('It gives #DIV/0! when');
  });
  test.each(['=IF(B2,0,A2/B2)', '=IF(NOT(B2),A2/B2,0)', '=IF(C2,A2/B2,0)'])(
    '%s does not',
    (formula) => {
      expect(says(formula)).toContain('It gives #DIV/0! when B2 is 0 or empty');
      expect(
        findTraps(formula, { program: 'excel' }).some(
          ({ id }) => id === 'zero',
        ),
      ).toBe(true);
    },
  );
});
