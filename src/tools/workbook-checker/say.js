// The words for what was found. R3, R10 and R14 in specs/workbook-checker.md.
import { formulaIn } from './detail.js';

export const listed = (words) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
const plural = (count, one, more = `${one}s`) =>
  `${count} ${count === 1 ? one : more}`;
const capital = (words) => words.charAt(0).toUpperCase() + words.slice(1);
// "#N/A in =A2*2" gives ["#N/A", "=A2*2"].
const inTwo = (detail, words) => {
  const at = detail.indexOf(words);
  return at === -1
    ? [detail, '']
    : [detail.slice(0, at), detail.slice(at + words.length)];
};
const lineWord = ({ place }) => /^\w+/.exec(place)?.[0].toLowerCase() ?? 'rows';

const SAY = {
  typed: ({ count }) =>
    Number(count) > 1
      ? `${count} numbers were typed over formulas`
      : 'a number was typed over a formula',
  differs: () => 'the formula differs from its neighbors',
  total({ detail }) {
    const [, missed] = inTwo(detail, ', without ');
    return `the total leaves out ${missed || 'rows'}`;
  },
  error({ detail }) {
    const [error] = inTwo(detail, ' in =');
    if (error === '#REF!' && detail.slice(error.length).includes('#REF!'))
      return 'the formula points to a cell that was deleted, #REF!';
    return error ? `there is an error, ${error}` : 'there is an error';
  },
  text: ({ count }) =>
    Number(count) > 1
      ? `${count} numbers are stored as text`
      : 'a number is stored as text',
  fixed({ detail }) {
    const [numbers] = inTwo(detail, ' in =');
    const verb = / and /.test(numbers) ? 'are' : 'is';
    return `${numbers || 'a number'} ${verb} typed in the formula`;
  },
  link({ detail }) {
    const [file, name] = inTwo(detail, ' in the name ');
    // [1] is what is left when the file itself isn't named.
    const other = /^\d*$/.test(file) ? 'another file' : file;
    return name
      ? `the name ${name} points to ${other}`
      : `there is a link to ${other}`;
  },
  sheet: ({ detail }) =>
    /very/i.test(detail) ? 'the sheet is very hidden' : 'the sheet is hidden',
  rows(finding) {
    const word = lineWord(finding);
    const verb = word.endsWith('s') ? 'are' : 'is';
    const them = word.endsWith('s') ? 'them' : 'it';
    const how = finding.detail.includes('filter')
      ? ', probably by the filter'
      : '';
    return `the ${word} ${verb} hidden${how}, with something in ${them}`;
  },
  volatile({ detail }) {
    const [names] = inTwo(detail, ' in =');
    return `${names || 'the formula'} ${/ and /.test(names) ? 'recalculate' : 'recalculates'} all the time`;
  },
  macros: ({ detail }) =>
    detail.includes('4.0')
      ? 'the sheet has macros of Excel 4.0'
      : 'the file has macros',
  manual: () => "the file doesn't calculate by itself",
};
export const sayFinding = (finding) => SAY[finding.kind](finding);

// "Prices, D14: a number was typed over a formula."
const whereOf = ({ sheet, place }) => [sheet, place].filter(Boolean).join(', ');
export function sayWhole(finding) {
  const where = whereOf(finding);
  const words = `${sayFinding(finding)}.`;
  return where ? `${where}: ${words}` : capital(words);
}
export function askWhy(finding) {
  if (finding.kind === 'sheet') {
    const hidden = /very/i.test(finding.detail) ? 'very hidden' : 'hidden';
    return `Why is the ${hidden} sheet "${finding.sheet}" fine?`;
  }
  const where = whereOf(finding);
  const words = `why is it fine that ${sayFinding(finding)}?`;
  return where ? `${where}: ${words}` : capital(words);
}

// ---- What to do ----

const isPlainName = (name) =>
  /^[\p{L}_][\p{L}_.]*$/u.test(name) && !/^(r|c|rc)$/i.test(name);
const sheetName = (name) =>
  isPlainName(name) ? name : `'${name.replaceAll("'", "''")}'`;
// "Prices!D14:D20", or "Prices!5:9" for rows.
function goPlace({ sheet, place }) {
  const [, from, to = ''] =
    /^(?:Rows?|Columns?) (\w+)(?: to (\w+))?$/.exec(place) ?? [];
  const range = from ? `${from}:${to || from}` : place.replace(' to ', ':');
  return `${sheetName(sheet)}!${range}`;
}

const SHOW_SHEET =
  'right-click the name of any sheet at the bottom, choose Unhide, and pick this one';
const SHOW_VERY_HIDDEN =
  'press Alt+F11, choose the sheet in the list on the left, press F4, and set Visible to xlSheetVisible';

const THEN = {
  typed: () =>
    'Copy the formula from a cell around it, or ask why somebody typed a number.',
  differs: () => 'Compare it with the formula next to it.',
  total: () => 'Make the range longer, or ask why the total leaves this out.',
  error: ({ detail }) =>
    / in =.*#REF!/.test(detail)
      ? 'It points to a cell that was deleted. Write the formula again, or ask what it was.'
      : 'Look for the cell where the error starts.',
  text: () =>
    'Choose Convert to Number at the sign beside the cell. Leave it when it is a code.',
  fixed: () =>
    'Put the number in a cell of its own with a name next to it, and use that cell.',
  link: () =>
    'Ask if that file is still used. Data, Workbook Links shows the files. In older versions it is Data, Edit Links.',
  volatile: ({ detail }) =>
    /\b(TODAY|NOW|RAND|RANDBETWEEN|RANDARRAY)\b/.test(inTwo(detail, ' in =')[0])
      ? 'Ask if the answer should change from day to day.'
      : 'It makes a large file slow. Ask if it can be done another way, such as with INDEX.',
  rows: ({ detail, place }) =>
    detail.includes('filter')
      ? 'Choose Data, Clear to show everything.'
      : `Choose Home, Format, Hide & Unhide, Unhide ${/^C/.test(place) ? 'Columns' : 'Rows'}.`,
};
// isHiddenSheet: false, true, or "veryHidden".
export function whatToDo(finding, { isHiddenSheet = false } = {}) {
  const { kind, detail, place, sheet } = finding;
  if (kind === 'sheet')
    return /very/i.test(detail)
      ? `The menu of Excel doesn't show this sheet. In Excel, ${SHOW_VERY_HIDDEN}.`
      : `In Excel, ${SHOW_SHEET}.`;
  if (kind === 'macros')
    return 'Ask who made them and what they do, before you let them run.';
  if (kind === 'manual')
    return 'In Excel, press F9 to calculate. Formulas, Calculation Options, Automatic turns it on.';
  if (!place || !sheet)
    return kind === 'link' && detail.includes(' in the name ')
      ? 'In Excel, choose Formulas, Name Manager, and look at that name.'
      : 'It can be in a name, a chart or a shape. In Excel, look in Formulas, Name Manager first.';
  const go = `press Ctrl+G and type ${goPlace(finding)}.`;
  const then = THEN[kind](finding);
  if (!isHiddenSheet) return `In Excel, ${go} ${then}`;
  const show = isHiddenSheet === 'veryHidden' ? SHOW_VERY_HIDDEN : SHOW_SHEET;
  return `First show the sheet: in Excel, ${show}. Then, in Excel, ${go} ${then}`;
}

// ---- The list for the owner ----

const isToFix = ({ answer, gone }) => answer === 'fix' && gone !== 'gone';
const MORE = {
  typed: ({ detail, count }) =>
    detail &&
    `Going by the cells around it, ${Number(count) > 1 ? 'the first' : 'it'} should be ${detail}.`,
  differs: ({ detail }) => detail && `It is ${detail}.`,
  error: ({ detail }) => detail.includes(' in =') && `It is ${detail}.`,
  fixed: ({ detail }) => detail && `It is ${detail}.`,
  volatile: ({ detail }) => detail && `It is ${detail}.`,
};
export const moreOf = (finding) => MORE[finding.kind]?.(finding) || '';
export function listForOwner({ file, title, findings }) {
  const own = findings.filter(isToFix);
  if (own.length === 0) return '';
  const sheets = [...new Set(own.map(({ sheet }) => sheet))];
  const parts = sheets.map((sheet) => {
    const lines = own
      .filter((one) => one.sheet === sheet)
      .map((one) => {
        const words = `${sayFinding(one)}.`;
        const more = moreOf(one);
        return `- ${one.place ? `${one.place}: ${words}` : capital(words)}${more ? ` ${more}` : ''}`;
      });
    // In a sheet that would be read as a formula.
    const name = /^[=+@＝-]/.test(sheet) ? sheetName(sheet) : sheet;
    return `${name || 'The file'}\n${lines.join('\n')}`;
  });
  const things = plural(own.length, 'thing');
  return `Hello, I looked at ${file.trim() || title} and found ${things} to fix:\n\n${parts.join('\n\n')}\n`;
}
export { capital, isToFix, plural };

// ---- On the screen ----

export const titleOf = ({ sheet, place }) =>
  [sheet, place.replace(/^(Rows?|Columns?)\b/, (word) => word.toLowerCase())]
    .filter(Boolean)
    .join(', ') || 'The whole file';
// What "Copy the cell" copies, or ''.
export const addressOf = ({ sheet, place, kind }) =>
  place && sheet && kind !== 'rows'
    ? `${sheetName(sheet)}!${place.split(' ')[0]}`
    : '';
// What tells it from the others of its kind.
export function noteOf({ kind, detail, count }) {
  if (['error', 'fixed', 'volatile'].includes(kind))
    return inTwo(detail, ' in =')[0];
  if (['link', 'sheet', 'rows', 'macros'].includes(kind)) return detail;
  if (kind === 'total') {
    const [, missed] = inTwo(detail, ', without ');
    return missed && `without ${missed}`;
  }
  return Number(count) > 1 ? `${count} cells` : '';
}
// [{ heading, formula, isCut }].
export function formulasOf(finding) {
  const { kind, detail } = finding;
  const own = formulaIn(finding);
  const of = (heading, formula) =>
    formula.startsWith('=')
      ? [{ heading, formula, isCut: formula.endsWith('…') }]
      : [];
  if (kind === 'typed')
    return of('Going by the cells around it, it should be', own);
  if (kind === 'total') return of('The total', own);
  if (kind === 'differs')
    return [
      ...of('The formula in this cell', own),
      ...of(
        'The formula in the cells around it',
        inTwo(detail, ', in place of ')[1],
      ),
    ];
  return of('The formula', own);
}

export function counted(text, word) {
  const count = Number(text);
  return /^\d+$/.test(text.trim())
    ? `${count.toLocaleString('en-US')} ${word}${count === 1 ? '' : 's'}`
    : `${text} ${word}s`;
}
export const HAS_NO_ANSWER = (count) =>
  `${counted(String(count), 'formula')} ${count === 1 ? 'has' : 'have'} no answer in the file. Open it in Excel, save it, and open it here again.`;
const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );
// 2027-03-04 as March 4, 2027. An import can have something else there.
export function sayDate(text) {
  const [, year, month, day] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text) ?? [];
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${Number(day)}, ${year}` : text;
}
export const LOST =
  'It was not found again in the newer version, and nobody can be sure that it was fixed.';
