import { expect, test } from 'vitest';
import { findIn } from './find.js';
import {
  nameOfFile,
  onlyName,
  withoutFolders,
  withoutPath,
} from './folders.js';
import { sheet } from './logic.js';
import { bookFrom } from './testBook.js';

test.each([
  ['file:///C:\\Users\\Qz\\Rates.xlsx', 'Rates.xlsx'],
  ['file:///C:/Users/Qz/My%20rates.xlsx', 'My rates.xlsx'],
  ['\\\\server\\Qz\\Rates.xlsx', 'Rates.xlsx'],
  ['Rates.xlsx', 'Rates.xlsx'],
  ['100%.xlsx', '100%.xlsx'],
  ['A#1.xlsx', 'A#1.xlsx'],
  ['https://example.com/Qz/Rates.xlsx?token=Qz/Qz', 'Rates.xlsx'],
  ['https://example.com/Rates.xlsx?sig=a%2FQz', 'Rates.xlsx'],
  ['https://example.com/Rates.xlsx#a/Qz', 'Rates.xlsx'],
  ['https://Qz:pw@example.com', 'example.com'],
  ['https://example.com/share/Qz', 'example.com'],
  ['https://example.com/Qz/', 'example.com'],
  ['/sites/a/Rates.xlsx?token=Qz', 'Rates.xlsx'],
  ['Rates.xlsx%3Ftoken=Qz', 'Rates.xlsx'],
  ['C:%255CUsers%255CQz%255CRates.xlsx', 'Rates.xlsx'],
  ['C:%5CUsers%5CQz%5C100%.xlsx', '100%.xlsx'],
  ['Macintosh HD:Users:Qz:Rates.xlsx', 'Rates.xlsx'],
  ['C:\\Users\\Qz', 'another file'],
  ['', 'another file'],
])('AC-27: of %s only %s is kept', (address, name) => {
  expect(nameOfFile(address)).toBe(name);
  expect(onlyName(onlyName(name))).toBe(name);
});

test.each([
  ["='C:\\Users\\Qz\\[Rates.xlsx]March'!A1*2", "='[Rates.xlsx]March'!A1*2"],
  ["='\\\\server\\Qz\\[Rates.xlsx]S'!A1", "='[Rates.xlsx]S'!A1"],
  ["='https://a.com/Qz/[Rates.xlsx]S'!A1", "='[Rates.xlsx]S'!A1"],
  ["='C:\\Qz\\Rates.xlsx'!Rate", "='Rates.xlsx'!Rate"],
  ["='HD:Qz:[Rates.xlsx]S'!A1", "='[Rates.xlsx]S'!A1"],
  [
    `=INDIRECT("'C:\\Users\\Qz\\[Rates.xlsx]S'!A1")`,
    `=INDIRECT("'…[Rates.xlsx]S'!A1")`,
  ],
  ['=HYPERLINK("https://a.com/a?token=Qz","Go")', '=HYPERLINK("…","Go")'],
  ['=CELL("filename",A1)&"C:\\Users\\Qz"', '=CELL("filename",A1)&"…"'],
  // The end is cut off.
  ['="C:\\Users\\Qz\\Rates', '="…'],
])('AC-27: no folder stays in %s', (formula, kept) => {
  expect(withoutFolders(formula)).toBe(kept);
  expect(withoutFolders(kept)).toBe(kept);
});
test.each([
  "=SUM('Jan:Mar'!B2)",
  "='O''Brien'!A1/3",
  '=IF(A1>0,"and/or","3:4")',
  '=A1/B1*"1/2"',
  '=TEXT(A1,"dd/mm/yyyy")',
  '#N/A in =VLOOKUP(A1,B:C,2,FALSE)',
  '="see: a, b"&A1',
])('%s stays as it is', (formula) =>
  expect(withoutFolders(formula)).toBe(formula),
);
test('AC-27: a kept value has no folder either', () =>
  expect(withoutPath('C:\\Users\\Qz\\[Rates.xlsx]March')).toBe(
    '…[Rates.xlsx]March',
  ));

test('AC-27: a folder in a formula is in no finding', () => {
  const { findings } = findIn(
    bookFrom({
      A: {
        A1: "='C:\\Users\\Qz\\Rates.xlsx'!Rate*1.07",
        A3: '=IF(B1*1.07>1,HYPERLINK("https://a.com/a?token=Qz"),1)',
        A5: `=INDIRECT("'C:\\Users\\Qz\\[Rates.xlsx]S'!A1")`,
      },
    }),
  );
  expect(findings.length).toBeGreaterThan(3);
  expect(JSON.stringify(findings)).not.toContain('Qz');
});

const imported = (parts, finding) =>
  sheet.settle({
    file: '',
    partly: '',
    unread: '',
    values: '',
    ...parts,
    findings: [{ kind: 'link', detail: '', value: '', ...finding }],
  });
test('AC-27: an import brings no folder in', () => {
  expect(
    imported(
      { file: 'C:\\Users\\Qz\\Budget.xlsx' },
      { detail: 'C:\\Users\\Qz\\Prices.xlsx in the name Rate' },
    ),
  ).toMatchObject({
    file: 'Budget.xlsx',
    findings: [{ detail: 'Prices.xlsx in the name Rate' }],
  });
  expect(imported({}, { detail: 'Prices' }).findings[0].detail).toBe('Prices');
});
test('AC-26: with values in a file, the page says that they are kept', () => {
  expect(imported({}, { value: '5120' }).values).toBe('yes');
  expect(imported({}, {}).values).toBe('');
});
