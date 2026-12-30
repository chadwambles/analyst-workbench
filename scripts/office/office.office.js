import { expect, test } from 'vitest';
import { calculate, differences, isExcel } from './calculate.js';
import { makeWorkbook } from './workbook.js';

const DATA = {
  A1: 'pear',
  B1: 3,
  A2: 'fig',
  B2: 0.5,
  A3: '007',
  B3: true,
  A4: ' é "quoted" & <less>\nnext line',
  B4: { date: 46450 },
};
const f = (formula, more) => ({ formula, ...more });

test('a workbook of our own is calculated, on two sheets', () => {
  const values = calculate(
    makeWorkbook([
      { name: 'Data', cells: DATA },
      {
        name: "Bob's & co",
        cells: {
          A1: f('=SUM(Data!B1:B2)*2'),
          A2: f('=XLOOKUP("FIG",Data!A1:A3,Data!B1:B3)'),
          A3: f('=VLOOKUP("nut",Data!A1:B3,2,FALSE)'),
          A4: f('=1/0'),
          A5: f('=IFS(Data!B1>5,"big",TRUE,"IFS(small)")'),
          A6: f('=LET(x,Data!B1,x*x)', { names: ['x'] }),
          A7: f('=ISTEXT(Data!A3)'),
          A8: f('=Data!A4'),
          A9: f('=YEAR(Data!B4)'),
          A10: f('=IF(TRUE,"")'),
          C1: f('=SUM(FILTER(Data!B1:B2,Data!B1:B2>1))', { over: 'C1' }),
          C2: f('=NOSUCHFUNCTION(1)'),
          D1: f('=TRANSPOSE(Data!B1:B2)', { over: 'D1:E1' }),
        },
      },
    ]),
  );
  expect(
    differences(
      {
        A1: 7,
        A2: 0.5,
        A3: { error: '#N/A' },
        A4: { error: '#DIV/0!' },
        A5: 'IFS(small)',
        A6: 9,
        A7: true,
        // LibreOffice leaves the line break out when it saves an answer.
        A8: isExcel ? DATA.A4 : DATA.A4.replace('\n', ''),
        A9: 2027,
        A10: '',
        C1: 3,
        C2: { error: '#NAME?' },
        D1: 3,
        E1: 0.5,
      },
      values["Bob's & co"],
    ),
  ).toEqual([]);
  expect(differences({ A1: 'pear', B1: 3, B3: true }, values.Data)).toEqual([]);
});

// Step 70.3: a wrong formula, put in on purpose, has to be noticed.
test('a wrong answer, another kind of answer and a missing cell are noticed', () => {
  const { Sheet } = calculate(
    makeWorkbook([
      {
        name: 'Sheet',
        cells: { A1: 2, B1: f('=A1+2'), B2: f('=A1&""'), B3: f('=A1=2') },
      },
    ]),
  );
  expect(
    differences({ B1: 5, B2: 2, B3: 1, B4: 0, B5: { error: '#N/A' } }, Sheet),
  ).toEqual([
    'B1: expected 5, found 4',
    'B2: expected 2, found "2"',
    // LibreOffice can save TRUE as 1.
    ...(Sheet.B3 === 1 && !isExcel ? [] : ['B3: expected 1, found true']),
    'B4: expected 0, found null',
    'B5: expected {"error":"#N/A"}, found null',
  ]);
});

// B1:B3 is 3, 5 and 0.5. What a person sees who types it in a new Excel.
test('a formula that fills more or fewer cells than it was given is no answer', () => {
  const { Sheet } = calculate(
    makeWorkbook([
      {
        name: 'Sheet',
        cells: {
          B1: 3,
          B2: 5,
          B3: 0.5,
          C1: f('=FILTER(B1:B3,B1:B3>1)'),
          C2: f('=IF(B1:B3>1,"big","small")'),
          C3: f('=IF(B1:B3>1,"big","small")', { old: true }),
          D1: f('=FILTER(B1:B3,B1:B3>1)', { over: 'D1:D2' }),
          E1: f('=FILTER(B1:B3,B1:B3>1)', { over: 'E1:E3' }),
          F1: f('=IF(B1>1,"","small")'),
          F2: f('=1/0'),
        },
      },
    ]),
  );
  expect(Sheet.C1).toEqual({ fills: 2, first: 3 });
  expect(Sheet.C2).toEqual({ fills: 3, first: 'big' });
  expect(Sheet.C3).toBe('small');
  expect(differences({ D1: 3, D2: 5 }, Sheet)).toEqual([]);
  expect(Sheet.E1).toEqual({ fills: 2, first: 3 });
  expect(differences({ F1: '', F2: { error: '#DIV/0!' } }, Sheet)).toEqual([]);
});

test('a formula that is broken, or that finds nothing, is not some other error', () => {
  const { Sheet } = calculate(
    makeWorkbook([
      {
        name: 'Sheet',
        cells: { A1: 1, B1: f('=FILTER(A1:A1,A1:A1>5)'), B2: f('="a"+1') },
      },
    ]),
  );
  // LibreOffice has no #CALC!.
  expect(Sheet.B1).toEqual({ error: isExcel ? '#CALC!' : '#N/A' });
  expect(Sheet.B2).toEqual({ error: '#VALUE!' });
});

test.skipIf(isExcel)('LibreOffice is new enough for XLOOKUP and LET', () => {
  const { Sheet } = calculate(
    makeWorkbook([{ name: 'Sheet', cells: { A1: f('=XMATCH(2,{1,2,3})') } }]),
  );
  expect(Sheet.A1).toBe(2);
});
