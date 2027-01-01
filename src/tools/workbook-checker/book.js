// Opens an Excel file: what it is, its sheets, and what is in each cell. R7, R8 and R9 in
// specs/workbook-checker.md. Nothing in it is run, followed or calculated.
import {
  cellAt,
  makeCell,
  placeOf,
  readPlace,
  readRange,
  Sheet,
} from './cells.js';
import { nameOfFile } from './folders.js';
import { FileProblem, partsIn, unpacker } from './unzip.js';
import { plainText, textOf, Xml } from './xml.js';

export { cellAt };

const MB = 1024 * 1024;
export const LIMITS = {
  file: 10 * MB,
  unpacked: 50 * MB,
  cells: 500000,
  sheets: 200,
  // Excel takes 8,192 letters, and a file can hold a few more for the same formula.
  formula: 16384,
  // Of all formulas together. One shared formula can be in every cell.
  letters: 60_000_000,
};

export const PROBLEMS = {
  file: 'This file is over 10 MB. Nothing was read.',
  large: 'This file unpacks to more than 50 MB. Nothing was read.',
  old: 'This is an old Excel file. Open it in Excel, choose Save As, Excel Workbook (.xlsx), and open that one.',
  binary:
    'This is a binary Excel file. Choose Save As, Excel Workbook (.xlsx) in Excel, and open that one.',
  password:
    'This file has a password. Save a copy without it: File, Info, Protect Workbook, Encrypt with Password, and empty the field.',
  rights:
    "This file is protected by your organization, so it can't be read here.",
  oldOrPassword:
    'This is an old Excel file, or it has a password. Open it in Excel, take the password off if there is one, choose Save As, Excel Workbook (.xlsx), and open that one.',
  other: 'This is not an Excel file.',
  csv: 'This is not an Excel file. The CSV inspector reads that.',
  damaged: "This file can't be read. Open it in Excel and save it again.",
  browser: "Your browser can't unpack this file. A newer version can.",
};

// ---- What the file is ----

const startsWith = (bytes, ...signs) =>
  signs.every((sign, at) => bytes[at] === sign);
// A name in an old file has two bytes for each letter.
function hasName(bytes, name) {
  const signs = [...name].flatMap((letter) => [letter.charCodeAt(0), 0]);
  let at = bytes.indexOf(signs[0]);
  while (at !== -1) {
    if (signs.every((sign, index) => bytes[at + index] === sign)) return true;
    at = bytes.indexOf(signs[0], at + 1);
  }
  return false;
}
function problemOf(bytes, name) {
  if (bytes.length > LIMITS.file) return 'file';
  if (startsWith(bytes, 0xd0, 0xcf, 0x11, 0xe0)) {
    if (hasName(bytes, 'DRMEncrypted')) return 'rights';
    if (hasName(bytes, 'EncryptedPackage')) return 'password';
    if (hasName(bytes, 'Workbook') || hasName(bytes, 'Book')) return 'old';
    return 'oldOrPassword';
  }
  if (startsWith(bytes, 0x50, 0x4b)) return null;
  const isText = bytes.length > 0 && !bytes.subarray(0, 1000).includes(0);
  return /\.(csv|tsv|txt)$/i.test(name) && isText ? 'csv' : 'other';
}

// ---- The parts and what leads to them ----

// "../tables/table1.xml", seen from the folder of the part that names it. Not out of the file.
function pathOf(from, target) {
  const start = target.startsWith('/') ? [] : from.split('/').slice(0, -1);
  const path = [...start];
  for (const step of target.split('/')) {
    if (step === '..') path.pop();
    else if (step !== '.' && step !== '') path.push(step);
  }
  return path.join('/');
}
const kindOf = (type = '') => type.slice(type.lastIndexOf('/') + 1);

const TURN = 30;
class Opened {
  #parts;
  #unpack;
  #isWanted;
  #end = 0;
  constructor(bytes, parts, isWanted) {
    // The names of parts don't look at capital letters.
    this.#parts = new Map(
      [...parts].map(([name, part]) => [name.toLowerCase(), part]),
    );
    this.#unpack = unpacker(bytes, { most: LIMITS.unpacked });
    this.#isWanted = isWanted;
  }
  has(name) {
    return this.#parts.has(name.toLowerCase());
  }
  get names() {
    return [...this.#parts.keys()];
  }
  async read(name) {
    const part = this.#parts.get(name.toLowerCase());
    if (!part) throw new FileProblem('damaged');
    const text = textOf(await this.#unpack.read(part));
    await this.turn();
    return new Xml(text);
  }
  // What the part leads to: { [id]: { kind, target, path } }.
  async linksOf(name) {
    const at = name.lastIndexOf('/') + 1;
    const own = `${name.slice(0, at)}_rels/${name.slice(at)}.rels`;
    const links = new Map();
    if (!this.has(own)) return links;
    const xml = await this.read(own);
    while (xml.next()) {
      if (xml.type !== 'open' || xml.name !== 'Relationship') continue;
      const target = xml.attribute('Target') ?? '';
      const isOutside = xml.attribute('TargetMode') === 'External';
      links.set(xml.attribute('Id'), {
        kind: kindOf(xml.attribute('Type')),
        target,
        path: isOutside ? '' : pathOf(name, target),
      });
    }
    return links;
  }
  // Gives the page a turn when it has been a while.
  async turn(count, onTurn) {
    if (performance.now() < this.#end) return;
    await new Promise((resolve) => setTimeout(resolve));
    if (!this.#isWanted()) throw new FileProblem('stopped');
    if (count !== undefined) onTurn?.(count);
    this.#end = performance.now() + TURN;
  }
}

// ---- Formulas as Excel shows them ----

const inQuotes = (name) => name.replaceAll("'", "''");
const QUOTED = /("(?:[^"]|"")*")/;
// Excel saves a name of the workbook itself as [0]!Rate.
const OWN_NAME = /(?<![\w.\]])\[0\]!/g;
const FROM_FILE =
  /'\[(\d+)\]((?:[^']|'')*)'!|\[(\d+)\]([^\s!'"()+*/,;=<>&^[\]{}-]*)!/g;
function shown(formula, links) {
  if (formula.length > LIMITS.formula) throw new FileProblem('damaged');
  return formula
    .split(QUOTED)
    .map((part, index) => {
      if (index % 2) return part;
      let own = part;
      if (own.includes('_xl'))
        own = own
          .replace(/_xlfn\.ANCHORARRAY\(([^()]*)\)/g, '$1#')
          .replace(/_xlfn\.SINGLE\(([^()]*)\)/g, '@$1')
          .replace(/_xl(?:fn|ws|pm)\./g, '');
      if (own.includes('['))
        own = own
          .replace(OWN_NAME, '')
          .replace(FROM_FILE, (all, one, quoted, two, plain) => {
            const file = links[Number(one ?? two) - 1];
            if (!file) return all;
            const sheet = quoted ?? plain;
            // A name of the other file, such as Prices.xlsx!Rate.
            const words = sheet
              ? `[${inQuotes(file)}]${sheet}`
              : inQuotes(file);
            return quoted !== undefined || /[^\w.[\]]/.test(words)
              ? `'${words}'!`
              : `${words}!`;
          });
      return own;
    })
    .join('');
}

// ---- The workbook ----

async function readWorkbook(file, path) {
  const xml = await file.read(path);
  const found = { sheets: [], names: [], outside: [], isManual: false };
  while (xml.next()) {
    if (xml.type !== 'open') continue;
    if (xml.name === 'sheet') {
      const state = xml.attribute('state');
      found.sheets.push({
        // Excel allows no line break there, and other programs do.
        name: (xml.attribute('name') ?? '').replace(/\s+/g, ' '),
        id: xml.attribute('id'),
        state: ['hidden', 'veryHidden'].includes(state) ? state : 'visible',
      });
    } else if (xml.name === 'definedName') {
      const name = xml.attribute('name') ?? '';
      found.names.push({ name, formula: `=${xml.inside().trim()}` });
    } else if (xml.name === 'externalReference')
      found.outside.push(xml.attribute('id'));
    else if (xml.name === 'calcPr')
      found.isManual = xml.attribute('calcMode') === 'manual';
  }
  return found;
}

// The names of the other files, in the order that [1] and [2] in a formula count.
async function readOutside(file, ids, links) {
  const names = [];
  for (const id of ids) {
    const { path = '' } = links.get(id) ?? {};
    let name = '';
    if (path && file.has(path)) {
      const own = await file.linksOf(path);
      const [first] = own.values();
      name = first ? nameOfFile(first.target) : '';
      if (!name) {
        const xml = await file.read(path);
        while (!name && xml.next())
          if (xml.type === 'open' && xml.name === 'ddeLink')
            name = nameOfFile(xml.attribute('ddeTopic') ?? '');
      }
    }
    names.push(name);
  }
  return names;
}

// For each style of a cell, whether it shows a number as a date or a time.
const DATE_STYLES = [
  [14, 22],
  [27, 36],
  [45, 47],
  [50, 58],
];
const isDateFormat = (format) =>
  /[dmyhs]/i.test(
    format
      .split(';')[0]
      .replace(/"[^"]*"|\\.|_.|\*.|\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, ''),
  ) && !/general/i.test(format);
async function readDateStyles(file, path) {
  const styles = [];
  if (!path || !file.has(path)) return styles;
  const xml = await file.read(path);
  const own = new Map();
  let isInCells = false;
  while (xml.next()) {
    if (xml.name === 'cellXfs') isInCells = xml.type === 'open';
    if (xml.type !== 'open') continue;
    if (xml.name === 'numFmt')
      own.set(
        Number(xml.attribute('numFmtId')),
        isDateFormat(xml.attribute('formatCode') ?? ''),
      );
    else if (xml.name === 'xf' && isInCells) {
      const id = Number(xml.attribute('numFmtId') ?? 0);
      styles.push(
        own.get(id) ?? DATE_STYLES.some(([from, to]) => id >= from && id <= to),
      );
    }
  }
  return styles;
}

async function readTexts(file, path) {
  const texts = [];
  if (!path || !file.has(path)) return texts;
  const xml = await file.read(path);
  while (xml.next()) {
    if (xml.type !== 'open' || xml.name !== 'si') continue;
    // The way to say a Japanese name is in rPh, and isn't in the cell.
    texts.push(plainText(xml.inside('rPh')));
    if (texts.length % 1000 === 0) await file.turn();
  }
  return texts;
}

// The errors that are saved as #VALUE! with a mark. The numbers are those that Excel saved
// for #SPILL! and #CALC!. The others follow from ERROR.TYPE.
const ERRORS = {
  8: '#SPILL!',
  9: '#CONNECT!',
  10: '#BLOCKED!',
  11: '#UNKNOWN!',
  12: '#FIELD!',
  13: '#CALC!',
};
// Another word in the place of an error could be anything, such as a name.
const KNOWN = new Set([
  ...Object.values(ERRORS),
  '#NULL!',
  '#DIV/0!',
  '#VALUE!',
  '#REF!',
  '#NAME?',
  '#NUM!',
  '#N/A',
  '#GETTING_DATA',
  '#BUSY!',
  '#EXTERNAL!',
  '#PYTHON!',
  '#TIMEOUT!',
]);
// For the mark of a cell, counted from 1: { error }, or { isPicture }, or nothing.
async function readMarks(file, links) {
  const of = (kind) => [...links.values()].find((link) => link.kind === kind);
  const [sheetData, values, structures] = [
    'sheetMetadata',
    'rdRichValue',
    'rdRichValueStructure',
  ].map((kind) => of(kind)?.path);
  if (![sheetData, values, structures].every((path) => path && file.has(path)))
    return [];

  const kinds = [];
  const shapes = await file.read(structures);
  while (shapes.next()) {
    if (shapes.type !== 'open') continue;
    if (shapes.name === 's')
      kinds.push({ kind: shapes.attribute('t'), at: [] });
    if (shapes.name === 'k') kinds.at(-1).at.push(shapes.attribute('n'));
  }
  const records = [];
  const own = await file.read(values);
  while (own.next()) {
    if (own.type !== 'open') continue;
    if (own.name === 'rv')
      records.push({ shape: kinds[Number(own.attribute('s'))], values: [] });
    if (own.name === 'v') records.at(-1).values.push(own.inside());
  }
  const what = ({ shape, values: all } = {}) => {
    if (shape?.kind === '_error')
      return { error: ERRORS[all[shape.at.indexOf('errorType')]] };
    return shape?.kind === '_localImage' || shape?.kind === '_webimage'
      ? { isPicture: true }
      : undefined;
  };

  const types = [];
  const rich = [];
  const marks = [];
  const xml = await file.read(sheetData);
  let place = '';
  while (xml.next()) {
    if (xml.type === 'close') {
      if (xml.name === place) place = '';
      continue;
    }
    if (xml.type !== 'open') continue;
    if (xml.name === 'metadataType') types.push(xml.attribute('name'));
    else if (xml.name === 'futureMetadata')
      place = xml.attribute('name') === 'XLRICHVALUE' ? xml.name : '';
    else if (xml.name === 'valueMetadata') place = xml.name;
    else if (xml.name === 'rvb' && place === 'futureMetadata')
      rich.push(Number(xml.attribute('i')));
    else if (xml.name === 'rc' && place === 'valueMetadata')
      marks.push({
        type: types[Number(xml.attribute('t')) - 1],
        at: Number(xml.attribute('v')),
      });
  }
  return marks.map(({ type, at }) =>
    type === 'XLRICHVALUE' ? what(records[rich[at]]) : undefined,
  );
}

// ---- A sheet ----

// 2027-03-04 as the number that a sheet has for it.
const FIRST_DAY = Date.UTC(1899, 11, 30);
const dayOf = (text) => {
  const time = Date.parse(/Z$|T/.test(text) ? text : `${text}T00:00:00`);
  return Number.isNaN(time)
    ? text
    : (Date.parse(`${text.slice(0, 10)}T00:00:00Z`) - FIRST_DAY) / 86400000;
};
function valueOf(kind, text, texts) {
  if (kind === 's') return { value: texts[Number(text)] ?? '' };
  if (kind === 'str' || kind === 'inlineStr') return { value: plainText(text) };
  if (kind === 'b') return { value: text === '1' || text === 'true' };
  if (kind === 'e') return { error: KNOWN.has(text) ? text : '#UNKNOWN!' };
  if (kind === 'd') return { value: dayOf(text) };
  return { value: Number(text) };
}

// Neighbors as one: [[5, 9], [12, 12]].
function inRuns(numbers) {
  const runs = [];
  for (const number of numbers) {
    if (runs.at(-1)?.[1] === number - 1) runs.at(-1)[1] = number;
    else runs.push([number, number]);
  }
  return runs;
}

async function readFilter(file, path, sheet) {
  const xml = await file.read(path);
  let range = '';
  // Without the row with totals.
  let filtered = '';
  let headings = 1;
  let totals = 0;
  while (xml.next()) {
    if (xml.type !== 'open') continue;
    if (xml.name === 'table') {
      range = xml.attribute('ref') ?? '';
      headings = Number(xml.attribute('headerRowCount') ?? 1);
      totals = Number(xml.attribute('totalsRowCount') ?? 0);
    }
    if (xml.name === 'autoFilter') filtered = xml.attribute('ref') ?? '';
    if (xml.name === 'filterColumn') {
      sheet.filters.push(filtered || range);
      break;
    }
  }
  const area = readRange(range);
  if (!area) return;
  for (let column = area.left; column <= area.right; column += 1) {
    if (headings) sheet.headings.add(placeOf(area.top, column));
    if (totals) sheet.totals.add(placeOf(area.bottom, column));
  }
}

const LAST_ROW = 1048576;
const LAST_COLUMN = 16384;
async function readSheet(file, path, sheet, about) {
  const { texts, marks, dates, outside, counted, onTurn } = about;
  const xml = await file.read(path);
  const shared = new Map();
  const hiddenRows = [];
  const hiddenColumns = [];
  const filled = new Set();
  let row = 0;
  let column = 0;
  let isHidden = false;
  let filter = '';
  let steps = 0;
  let isSheet = false;

  function readCell() {
    const at = readPlace(xml.attribute('r') ?? '');
    row = at?.row ?? row;
    column = at?.column ?? column + 1;
    if (!(row >= 1 && row <= LAST_ROW && column <= LAST_COLUMN))
      throw new FileProblem('damaged');
    const kind = xml.attribute('t') ?? 'n';
    const mark = marks[Number(xml.attribute('vm')) - 1];
    const cell = { row, column, isDate: dates[xml.attribute('s') ?? 0] };
    let saved;
    let hasFormula = false;
    while (xml.next() && !(xml.type === 'close' && xml.name === 'c')) {
      if (xml.type !== 'open') continue;
      if (xml.name === 'v') saved = xml.inside();
      else if (xml.name === 'is') saved = xml.inside('rPh');
      else if (xml.name === 'f') {
        hasFormula = true;
        const type = xml.attribute('t');
        const range = xml.attribute('ref');
        const id = xml.attribute('si');
        const text = plainText(xml.inside()).trim();
        if (text) cell.formula = `=${shown(text, outside)}`;
        if (type === 'shared' && text)
          shared.set(id, makeCell({ row, column, formula: cell.formula }));
        else if (type === 'shared') cell.shared = shared.get(id);
        else if (['array', 'dataTable'].includes(type) && range)
          sheet.arrays.push(range);
      }
    }
    if (hasFormula) counted.formulas += 1;
    if (hasFormula && saved === undefined) counted.unsaved += 1;
    if (saved === undefined && !hasFormula) return;
    counted.letters += (cell.shared ?? cell).formula?.length ?? 0;
    if (
      counted.isCut ||
      counted.cells >= LIMITS.cells ||
      counted.letters > LIMITS.letters
    ) {
      counted.isCut = true;
      return;
    }
    if (saved !== undefined) Object.assign(cell, valueOf(kind, saved, texts));
    if (mark?.isPicture) {
      cell.error = '';
      cell.value = undefined;
    } else if (mark?.error) cell.error = mark.error;
    sheet.add(makeCell(cell));
    counted.cells += 1;
    filled.add(column);
    if (isHidden && hiddenRows.at(-1) !== row) hiddenRows.push(row);
  }

  while (xml.next()) {
    steps += 1;
    if (steps % 500 === 0) await file.turn(counted.cells, onTurn);
    if (xml.type !== 'open') continue;
    if (xml.name === 'worksheet') isSheet = true;
    else if (xml.name === 'row') {
      row = Number(xml.attribute('r') ?? row + 1);
      column = 0;
      isHidden = xml.isOn('hidden');
    } else if (xml.name === 'c') {
      readCell();
      if (counted.isCut) break;
    } else if (xml.name === 'col' && xml.isOn('hidden'))
      hiddenColumns.push([
        Number(xml.attribute('min')),
        Number(xml.attribute('max')),
      ]);
    else if (xml.name === 'autoFilter') filter = xml.attribute('ref') ?? '';
    else if (xml.name === 'filterColumn' && !sheet.filters.includes(filter))
      sheet.filters.push(filter);
  }
  if (!isSheet) throw new FileProblem('damaged');
  sheet.hiddenRows = inRuns(hiddenRows);
  sheet.hiddenColumns = inRuns(
    [...filled]
      .toSorted((one, two) => one - two)
      .filter((own) => hiddenColumns.some(([a, b]) => own >= a && own <= b)),
  );
}

// ---- All of it ----

async function readBook(file, onTurn) {
  const start = [...(await file.linksOf('')).values()].find(
    ({ kind }) => kind === 'officeDocument',
  );
  const path = start?.path ?? 'xl/workbook.xml';
  if (/\.bin$/i.test(path) || file.has('xl/workbook.bin'))
    throw new FileProblem('binary');
  if (!/workbook[^/]*\.xml$/i.test(path) && !path.startsWith('xl/'))
    throw new FileProblem('other');
  if (!file.has(path))
    throw new FileProblem(
      file.names.some((name) => name.startsWith('xl/')) ? 'damaged' : 'other',
    );

  const links = await file.linksOf(path);
  const about = await readWorkbook(file, path);
  if (about.sheets.length === 0) throw new FileProblem('damaged');
  const outside = await readOutside(file, about.outside, links);
  const pathTo = (wanted) =>
    [...links.values()].find(({ kind }) => kind === wanted)?.path;
  const texts = await readTexts(file, pathTo('sharedStrings'));
  const dates = await readDateStyles(file, pathTo('styles'));
  const marks = await readMarks(file, links);
  const counted = {
    cells: 0,
    formulas: 0,
    letters: 0,
    unsaved: 0,
    isCut: false,
  };
  const shared = { texts, marks, dates, outside, counted, onTurn };

  const sheets = [];
  let partly = null;
  for (const [index, { name, id, state }] of about.sheets.entries()) {
    const link = links.get(id);
    if (!link) throw new FileProblem('damaged');
    const sheet = new Sheet(name, { state });
    sheet.isMacro = /^xl(Intl)?Macrosheet$/i.test(link.kind);
    sheets.push(sheet);
    if (link.kind === 'worksheet') {
      await readSheet(file, link.path, sheet, shared);
      for (const own of (await file.linksOf(link.path)).values())
        if (own.kind === 'table' && file.has(own.path))
          await readFilter(file, own.path, sheet);
    }
    const isLast = index === about.sheets.length - 1;
    if (
      counted.isCut ||
      (!isLast &&
        (counted.cells >= LIMITS.cells || index === LIMITS.sheets - 1))
    ) {
      partly = {
        cells: counted.cells,
        sheet: name,
        isCut: counted.isCut,
      };
      break;
    }
  }
  return {
    sheets,
    names: about.names.map(({ name, formula }) => ({
      name,
      formula: shown(formula, outside),
    })),
    links: outside.filter(Boolean),
    hasMacros:
      [...links.values()].some(({ kind }) => kind === 'vbaProject') ||
      file.names.some((name) => /(^|\/)vbaproject\.bin$/.test(name)),
    isManual: about.isManual,
    formulas: counted.formulas,
    unsaved: counted.unsaved,
    partly,
    // How many sheets were never read.
    left: about.sheets.length - sheets.length,
  };
}

// { book } or { problem } in words. null when isWanted() says to stop. onTurn(count): gets
// how many cells were read.
export async function openWorkbook(
  bytes,
  { name = '', isWanted = () => true, onTurn } = {},
) {
  const problem = problemOf(bytes, name);
  if (problem) return { problem: PROBLEMS[problem] };
  const { parts } = partsIn(bytes);
  if (!parts) return { problem: PROBLEMS.damaged };
  if (![...parts.keys()].some((own) => /^xl\/|\.rels$/i.test(own)))
    return { problem: PROBLEMS.other };
  try {
    return { book: await readBook(new Opened(bytes, parts, isWanted), onTurn) };
  } catch (error) {
    if (error.problem === 'stopped') return null;
    return { problem: PROBLEMS[error.problem] ?? PROBLEMS.damaged };
  }
}
