// AC-27: what a privacy check could still find in the work, and a file made to hang the page.
import { expect, test } from 'vitest';
import { findIn } from './find.js';
import { nameOfFile, withoutFolders, withoutPath } from './folders.js';
import { sheet } from './logic.js';
import { bookFrom } from './testBook.js';

const SECRET = /Zorvane|Quilp|KEY9/i;
test.each([
  ['=INDIRECT("Staff\\Zorvane Quilp\\"&A1)', '=INDIRECT("…"&A1)'],
  ['="Staff\\Zorvane Quilp\\Salary.pdf"', '="…Salary.pdf"'],
  ['="Zorvane Quilp\\"&A1', '="…"&A1'],
  ['="\\Zorvane Quilp"', '="…"'],
  ['="/srv/Zorvane Quilp/Salary.pdf"', '="…Salary.pdf"'],
  ['="Staff/Zorvane Quilp/Salary.pdf"', '="…Salary.pdf"'],
  ['="Zorvane Quilp/Salary.pdf"', '="…Salary.pdf"'],
  ['="Zorvane Quilp/"&A1&".xlsx"', '="…"&A1&".xlsx"'],
  ['="C:"&"\\Users\\Zorvane Quilp\\"&A1', '="…"&"…"&A1'],
  ['="Zorvane Quilp"&"\\Salary.pdf"', '="…"&"…Salary.pdf"'],
  ['="Staff"&"\\"&"Zorvane Quilp"&"\\"&A1', '="…"&"…"&"…"&"…"&A1'],
  ['="C:\\Users\\zorvane.quilp"', '="…"'],
  ['="https://a.com/people/zorvane.quilp"', '="…"'],
  ['="portal.example.com/a?key=SECRETKEY9"', '="…"'],
  ['="portal.example.com/people/Zorvane"', '="…"'],
  ['="Zorvane Quilp"&"/Salary.pdf"', '="…"&"…Salary.pdf"'],
  ['="Zorvane Quilp"&"/"&A1&".pdf"', '="…"&"…"&A1&"…"'],
  [
    '=CONCATENATE("C:\\Users\\","Zorvane Quilp","\\Salary.pdf")',
    '=CONCATENATE("…","…","…Salary.pdf")',
  ],
  ['=CONCAT("https://a.com/?key=","SECRETKEY9")', '=CONCAT("…","…")'],
  ['="Quilp/"&A1', '="…"&A1'],
  ['="Quilp2/"&A1', '="…"&A1'],
  ['="Syd\\"&A1', '="…"&A1'],
  ['=A1&"accessToken=SECRETKEY9"', '=A1&"…"'],
  ['="clientSecret=SECRETKEY9"', '="…"'],
  ['="SharedAccessSignature=SECRETKEY9"', '="…"'],
  ['=A1&"?key=SECRETKEY9"', '=A1&"…"'],
  ['=A1&"&sig="&"SECRETKEY9"', '=A1&"…"&"…"'],
  ['="Server=db1;Pwd=SECRETKEY9"', '="…"'],
  ['="token=SECRETKEY9"', '="…"'],
  ['="Zorvane%20Quilp%2FSalary.pdf"', '="…Salary.pdf"'],
  ["='C:\\Users\\zorvane.quilp'!Rate", "='…'!Rate"],
])('AC-27: %s is kept as %s', (formula, kept) => {
  expect(withoutFolders(formula)).toBe(kept);
  expect(withoutFolders(kept)).toBe(kept);
  expect(kept).not.toMatch(SECRET);
});

test.each([
  '=TEXT(A1,"dd\\.mm\\.yyyy")',
  '=TEXT(A1,"yyyy\\-mm\\-dd hh:mm")',
  '=TEXT(A1,"#,##0\\ €")',
  '=TEXT(A1,"d/m/yyyy")',
  '=TEXT(A1,"yyyy\\-mm\\-dd\\Thh:mm:ss")',
  '=TEXT(A1,"[$-F800]dddd\\, mmmm dd")',
  '=TEXT(A1,"[Red]\\-0.00")',
  '=SUBSTITUTE(A1,"\\","/")',
  '=SUBSTITUTE(A1,"x","/")',
  '=DATEVALUE("1/"&A1)',
  '=IF(A1="n/a","",A1)',
  '=A1&"/"&B1',
  '=IF(A1="km/h",1,0)',
  '=COUNTIF(A:A,"3/4/2027")',
  '=A1&" a/b test"',
  '=IF(A1="Q&A",1,0)',
  '=SUMIF(A:A,">=5",B:B)',
  '="Really? Yes = 1"',
  '="Report.pdf"',
])('%s has no folder or key in it, so it stays', (formula) =>
  expect(withoutFolders(formula)).toBe(formula),
);

test('AC-27: a name with a dot at the end of an address is no file', () => {
  expect(nameOfFile('https://portal.example.com/people/zorvane.quilp')).toBe(
    'portal.example.com',
  );
  expect(nameOfFile('C:\\Users\\zorvane.quilp')).toBe('another file');
  expect(nameOfFile('C:\\Users\\Dana\\Rates.csv')).toBe('Rates.csv');
});
test.each(['A/', '1) \\', 'Dana\\', '0\\', 'km/h', '/a/b'])(
  'spaces around %s make no difference',
  (text) =>
    expect(withoutPath(` ${text} `).trim()).toBe(withoutPath(text).trim()),
);
test('AC-27: a value of a cell loses its folder too', () => {
  expect(withoutPath('Staff\\Zorvane Quilp')).toBe('…');
  expect(withoutPath('3/4/2027')).toBe('3/4/2027');
});

const FOLDER = '=TODAY()&"Staff\\Zorvane Quilp\\"&A1';
test('AC-27: no folder is in a finding of a file, or of an import', () => {
  const { findings } = findIn(bookFrom({ A: { A1: 1, B1: FOLDER } }));
  expect(findings.length).toBeGreaterThan(0);
  expect(JSON.stringify(findings)).not.toMatch(SECRET);
  const item = sheet.settle({
    file: '',
    partly: '',
    unread: '',
    values: '',
    findings: [{ kind: 'volatile', detail: `TODAY in ${FOLDER}`, value: '' }],
  });
  expect(JSON.stringify(item)).not.toMatch(SECRET);
});

test('a long formula takes no long time', () => {
  for (const text of [
    `"${'a'.repeat(32_000)}"`,
    "'".repeat(32_001),
    `"${'a/'.repeat(16_000)}"`,
    `"${'a\\'.repeat(16_000)}"`,
    `"${'a.'.repeat(16_000)}"`,
    Array(8000).fill('"a"').join('&'),
  ]) {
    const start = performance.now();
    findIn(bookFrom({ A: { A1: 1, B1: `=TODAY()&${text}` } }));
    expect(performance.now() - start, text.slice(0, 6)).toBeLessThan(3000);
  }
});
