import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import {
  copiedNote,
  counts,
  findingsOf,
  nextStep,
  partOf,
  setReason,
  sheet,
} from './logic.js';
import { findTraps, movesIfCopied } from './traps.js';

// What the mutation tests found without a test on a computer with time to spare. On a
// busy one, tests that took too long hid it.

const EXCEL = { program: 'excel', version: '365', copied: 'no' };
const trapsOf = (formula, options) =>
  findTraps(formula, { ...EXCEL, ...options }).map(
    ({ id, part }) => `${id}: ${part}`,
  );
const only = (id, formula, options) =>
  trapsOf(formula, options)
    .filter((one) => one.startsWith(`${id}: `))
    .map((one) => one.slice(id.length + 2));

describe('R12: what can be zero, and what is tested', () => {
  test.each([
    ['=IF(B2>0,A2/B2,0)', []],
    ['=IF(B2>=0,A2/B2,0)', ['B2']],
    ['=IF(B2>=1,A2/B2,0)', []],
    ['=IF(B2<0,A2/B2,0)', []],
    ['=IF(B2<=0,0,A2/B2)', []],
    ['=IF(B2<=0,A2/B2,0)', ['B2']],
    ['=IF(B2<=-1,A2/B2,0)', []],
    ['=IF(0<B2,A2/B2,0)', []],
    ['=IF(0>B2,A2/B2,0)', []],
    ['=IF(0<=B2,A2/B2,0)', ['B2']],
    ['=IF(B2,A2/B2,0)', []],
    ['=IF(NOT(B2=0),A2/B2,0)', []],
    ['=IF(AND(B2>0,C2>0),A2/B2,0)', []],
    ['=IF(OR(B2>0,C2>0),A2/B2,0)', ['B2']],
    ['=IF(C2>0,A2/B2,0)', ['B2']],
    ['=A2/(B2*C2)', ['B2*C2']],
    ['=A2/(B2+C2)', ['B2+C2']],
    ['=A2/2', []],
    ['=A2*B2', []],
    ['=MOD(A2,B2)', ['B2']],
    ['=IFERROR(A2/B2,0)', []],
    ['=IFNA(A2/B2,0)', ['B2']],
  ])('%s', (formula, parts) => {
    expect(only('zero', formula)).toEqual(parts);
  });
});

describe('R12: an answer that is never reached', () => {
  test.each([
    ['=IF(A2>5,"a",IF(A2>9,"b","c"))', ['A2>9']],
    ['=IF(A2>9,"a",IF(A2>5,"b","c"))', []],
    ['=IF(A2>5,"a",IF(A2>5,"b","c"))', ['A2>5']],
    ['=IF(A2>5,"a",IF(A2>=5,"b","c"))', []],
    ['=IF(A2>=5,"a",IF(A2=5,"b","c"))', ['A2=5']],
    ['=IF(A2>5,"a",IF(A2=5,"b","c"))', []],
    ['=IF(A2>5,"a",IF(A2<=5,"b","c"))', []],
    ['=IF(A2<5,"a",IF(A2<3,"b","c"))', ['A2<3']],
    ['=IF(A2<5,"a",IF(A2<=5,"b","c"))', []],
    ['=IF(A2<=5,"a",IF(A2=5,"b","c"))', ['A2=5']],
    ['=IF(A2=5,"a",IF(A2=5,"b","c"))', ['A2=5']],
    ['=IF(A2=5,"a",IF(A2=6,"b","c"))', []],
    ['=IF(A2<>5,"a",IF(A2=5,"b","c"))', []],
    ['=IF(A2<>5,"a",IF(A2=6,"b","c"))', ['A2=6']],
    ['=IF(A2>5,IF(A2<3,"a","b"),"c")', ['A2<3']],
    ['=IF(A2>5,IF(A2<9,"a","b"),"c")', []],
    ['=IF(A2>5,IF(A2<=5,"a","b"),"c")', ['A2<=5']],
    ['=IF(A2>=5,IF(A2<=5,"a","b"),"c")', []],
    ['=IF(A2>5,"a",IF(B2>9,"b","c"))', []],
    ['=IFS(A2>5,"a",A2>9,"b",TRUE,"c")', ['A2>9']],
    ['=IFS(5<A2,"a",9<A2,"b")', ['9<A2']],
    ['=IFS(A2>9,"a",TRUE,"c",A2>5,"b")', ['A2>5']],
    ['=IFS(A2>5,"a",B2>9,"b")', []],
  ])('%s', (formula, parts) => {
    expect(only('never', formula)).toEqual(parts);
  });
});

describe('R12: a number that is written as text', () => {
  test.each([
    ['=IF(A2="100",1,2)', ['"100"']],
    ['=IF("100"=A2,1,2)', ['"100"']],
    ['=IF(A2="1.50",1,2)', ['"1.50"']],
    ['=IF(A2="-5",1,2)', ['"-5"']],
    ['=IF(A2="0",1,2)', ['"0"']],
    ['=IF(A2="007",1,2)', []],
    ['=IF(A2="5x",1,2)', []],
    ['=IF(A2="123456789012345",1,2)', ['"123456789012345"']],
    ['=IF(A2="1234567890123456",1,2)', []],
    ['=IF(TRIM(A2)="100",1,2)', []],
    ['=IF(LEFT(A2,2)="10",1,2)', []],
    ['=IF(A2&B2="100",1,2)', []],
    ['=IF(A2+B2="100",1,2)', ['"100"']],
    ['=IF(IFERROR(LEFT(A2,2),0)="10",1,2)', []],
    ['=IF(IFERROR(A2,LEFT(A2,2))="10",1,2)', ['"10"']],
    ['=IF(IF(LEFT(C2,1)="x",A2,B2)="10",1,2)', ['"10"']],
    ['=IF(IF(C2,LEFT(A2,2),B2)="10",1,2)', []],
    ['=LET(x,LEFT(A2,2),IF(x="10",1,2))', []],
    ['=LET(x,A2,IF(x="10",1,2))', ['"10"']],
    ['=IF(LET(x,1,LEFT(A2,x))="10",1,2)', []],
    ['=IF(LET(x,LEFT(A2,2),B2)="10",1,2)', ['"10"']],
    ['=IF(A2,"1","2")', ['"1"', '"2"']],
    ['=IFS(A2,"1",B2,"2")', ['"1"', '"2"']],
    ['=SWITCH(A2,"1","x","2","y")', ['"1"', '"2"']],
    ['=SWITCH(LEFT(A2),"1","x","2","y")', []],
    ['=SWITCH(A2,"x","1","y","2","3")', ['"1"', '"2"', '"3"']],
    ['=IFNA(A2,"0")', ['"0"']],
    ['=XLOOKUP(A2,B2:B9,C2:C9,"0")', ['"0"']],
    ['=SUM("5",A2)', []],
  ])('%s', (formula, parts) => {
    expect(only('quotes', formula)).toEqual(parts);
  });
});

describe('R12: near, signs, empty and all the time', () => {
  test.each([
    ['near', '=VLOOKUP(A2,B2:C9,2)', 1],
    ['near', '=VLOOKUP(A2,B2:C9,2,TRUE)', 1],
    ['near', '=VLOOKUP(A2,B2:C9,2,1)', 1],
    ['near', '=VLOOKUP(A2,B2:C9,2,FALSE)', 0],
    ['near', '=VLOOKUP(A2,B2:C9,2,0)', 0],
    ['near', '=VLOOKUP(A2,B2:C9,2,)', 0],
    ['near', '=VLOOKUP(A2,B2:C9,2,D1)', 0],
    ['near', '=MATCH(A2,B2:B9)', 1],
    ['near', '=MATCH(A2,B2:B9,-1)', 1],
    ['near', '=MATCH(A2,B2:B9,0)', 0],
    ['near', '=XLOOKUP(A2,A3:A9,B3:B9)', 0],
    ['near', '=XLOOKUP(A2,A3:A9,B3:B9,"",-1)', 1],
    ['near', '=XLOOKUP(A2,A3:A9,B3:B9,"",0,2)', 1],
    ['near', '=XLOOKUP(A2,A3:A9,B3:B9,"",0,-1)', 0],
    ['signs', '=COUNTIF(A2:A9,"a*")', 1],
    ['signs', '=COUNTIF(A2:A9,"a~*")', 0],
    ['signs', '=COUNTIF(A2:A9,"?")', 1],
    ['signs', '=COUNTIF(A2:A9,B2&"*")', 1],
    ['signs', '=COUNTIF("a*",B2)', 0],
    ['signs', '=COUNTIFS(A2:A9,"x",B2:B9,"y?")', 1],
    ['signs', '=SUMIFS(C2:C9,A2:A9,"x*",B2:B9,5)', 1],
    ['signs', '=SUMIFS(C2:C9,A2:A9,"x",B2:B9,"y*")', 1],
    ['signs', '=AVERAGEIF(A2:A9,"x*",B2:B9)', 1],
    ['signs', '=XLOOKUP("a*",A2:A9,B2:B9)', 0],
    ['signs', '=XLOOKUP("a*",A2:A9,B2:B9,"",2)', 1],
    ['signs', '=XMATCH("a*",A2:A9)', 0],
    ['signs', '=XMATCH("a*",A2:A9,2)', 1],
    ['signs', '=VLOOKUP("a*",A2:C9,2,FALSE)', 1],
    ['signs', '=VLOOKUP("a*",A2:C9,2)', 0],
    ['signs', '=MATCH("a*",B2:B9,0)', 1],
    ['signs', '=MATCH("a*",B2:B9,1)', 0],
    ['signs', '=SEARCH("a?",A2)', 1],
    ['signs', '=FIND("a?",A2)', 0],
    ['empty', '=IF(A2=0,1,2)', 1],
    ['empty', '=IF(0=A2,1,2)', 1],
    ['empty', '=IF(A2<=0,1,2)', 1],
    ['empty', '=IF(A2>0,1,2)', 0],
    ['empty', '=IF(0<A2,1,2)', 0],
    ['empty', '=IF(A2=5,1,2)', 0],
    ['empty', '=IF(A2="","",IF(A2=0,1,2))', 0],
    ['empty', '=IF(B2="","",IF(A2=0,1,2))', 1],
    ['empty', '=IF(LEN(A2)=0,"",IF(A2=0,1,2))', 0],
    ['empty', '=IF(AND(A2<>"",A2=0),1,2)', 0],
    ['always', '=NOW()', 1],
    ['always', '=RAND()+1', 1],
    ['always', '=OFFSET(A1,1,1)', 1],
    ['always', '=INDEX(A1:A9,1)', 0],
    ['column', '=VLOOKUP(A2,B2:D9,D1,FALSE)', 0],
    ['column', '=HLOOKUP(A2,B1:H3,2,FALSE)', 1],
    ['hides', '=IFERROR(A2/B2,0)', 0],
    ['hides', '=IFERROR(-A2,0)', 0],
    ['hides', '=IFERROR(A2/B2+1,0)', 1],
    ['hides', '=IFERROR(A2/B2%,0)', 1],
    ['hides', '=IFERROR(SUM(A2),0)', 1],
  ])('%s in %s: %i', (id, formula, count) => {
    expect(only(id, formula)).toHaveLength(count);
  });

  test('OFFSET recalculates all the time only in Excel', () => {
    const inSheets = { program: 'sheets' };
    expect(only('always', '=OFFSET(A1,1,1)', inSheets)).toEqual([]);
    expect(only('always', '=NOW()', inSheets)).toEqual(['NOW()']);
  });
});

describe('R12: a range that moves', () => {
  // down, to the right, and both.
  const moves = (range) =>
    ['down', 'right', 'both'].map(
      (copied) =>
        only('moves', `=VLOOKUP(1,${range},2,FALSE)`, { copied }).length,
    );
  test.each([
    ['B2:C9', [1, 1, 1]],
    ['$B$2:$C$9', [0, 0, 0]],
    ['B$2:C$9', [0, 1, 1]],
    ['$B2:$C9', [1, 0, 1]],
    ['B:C', [0, 1, 1]],
    ['$B:$C', [0, 0, 0]],
    ['2:9', [1, 0, 1]],
    ['$2:$9', [0, 0, 0]],
    ['Sales', [0, 0, 0]],
  ])('%s', (range, expected) => {
    expect(moves(range)).toEqual(expected);
  });

  test('one cell is no list, and SUM needs no list', () => {
    const down = { copied: 'down' };
    expect(only('moves', '=VLOOKUP(1,B2:B2,1,FALSE)', down)).toEqual([]);
    expect(only('moves', '=SUM(B2:B9)', down)).toEqual([]);
    expect(only('moves', '=RANK(B2,B2:B9)', down)).toEqual(['B2:B9']);
    expect(movesIfCopied('=RANK(B2,B2:B9)', EXCEL).part).toBe('B2:B9');
    expect(movesIfCopied('=SUM(B2:B9)', EXCEL)).toBeFalsy();
  });
});

describe('R13: reasons', () => {
  const itemOf = (formula, more) => ({
    ...createItem(sheet, 'a', ''),
    formula,
    copied: 'no',
    ...more,
  });
  const two = itemOf('=A2/B2+A3/B3');
  const reasons = ({ keeps }) => keeps.map(({ part, why }) => [part, why]);

  test('a reason is added, changed and taken away, and the others stay', () => {
    const [first, second] = findingsOf(two);
    const one = setReason(two, first, 'Never empty');
    const both = setReason(one, second, 'Checked');
    expect(reasons(both)).toEqual([
      ['B2', 'Never empty'],
      ['B3', 'Checked'],
    ]);
    const changed = setReason(both, second, 'Checked twice');
    expect(reasons(changed)).toEqual([
      ['B2', 'Never empty'],
      ['B3', 'Checked twice'],
    ]);
    expect(changed.keeps[1].id).toBe(both.keeps[1].id);
    expect(changed.formula).toBe(two.formula);
    const gone = setReason(changed, first, '');
    expect(reasons(gone)).toEqual([['B3', 'Checked twice']]);
    expect(gone.formula).toBe(two.formula);
  });

  test('the counts, and what a copy says that it leaves out', () => {
    const [first, second] = findingsOf(two);
    const labels = (item) =>
      counts(item).map(({ count, words }) => [count, words]);
    expect(labels(two).slice(1)).toEqual([
      [2, 'to look at'],
      [0, 'kept'],
    ]);
    expect(copiedNote(two)).toBe(
      "2 traps aren't in it, because they have no reason yet.",
    );
    const one = setReason(two, first, 'Never empty');
    expect(labels(one).slice(1)).toEqual([
      [1, 'to look at'],
      [1, 'kept'],
    ]);
    expect(copiedNote(one)).toBe(
      "1 trap isn't in it, because it has no reason yet.",
    );
    expect(copiedNote(setReason(one, second, 'Checked'))).toBe('');
    expect(copiedNote(itemOf('=NOPE(1)'))).toBe('');
  });

  test('the next step goes to the first trap without a reason', () => {
    expect(nextStep(two).goTo).toEqual({
      part: 'why-zero-4',
      marks: [{ from: 4, to: 6 }],
    });
    expect(nextStep(itemOf('=SUM(A1')).goTo).toEqual({
      part: 'formula',
      at: 4,
    });
  });

  test('a long part is its start and its end, and a short one stays', () => {
    const at = (length) => partOf({ part: 'x'.repeat(length) });
    expect(at(200)).toBe('x'.repeat(200));
    expect(at(201)).toHaveLength(200);
    const long = partOf({ part: `${'a'.repeat(300)}${'z'.repeat(75)}` });
    expect(long).toBe(`${'a'.repeat(120)} ... ${'z'.repeat(75)}`);
    // An emoji is never cut in two.
    const face = partOf({
      part: `${'a'.repeat(300)}\u{1F600}${'z'.repeat(74)}`,
    });
    expect(face.endsWith(` ... ${'z'.repeat(74)}`)).toBe(true);
  });
});
