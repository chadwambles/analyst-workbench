// Makes an .xlsx file for the tests, without a package. Only what a test needs: sheets
// with numbers, texts, yes or no, dates and formulas.
import { toZip } from '../../src/lib/zip.js';

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const PART = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

const escape = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\r', '&#13;');

// What a file writes in front of the functions that came after Excel 2007. Without it,
// a program shows #NAME?.
const IN_FRONT = {
  '_xlfn._xlws.': ['FILTER', 'SORT'],
  '_xlfn.': [
    'AGGREGATE',
    'CONCAT',
    'DAYS',
    'IFNA',
    'IFS',
    'ISOWEEKNUM',
    'LAMBDA',
    'LET',
    'MAXIFS',
    'MINIFS',
    'NUMBERVALUE',
    'PERCENTILE.INC',
    'RANK.EQ',
    'REGEXEXTRACT',
    'REGEXTEST',
    'REGEXREPLACE',
    'REGEXTEST',
    'SEQUENCE',
    'SORTBY',
    'STDEV.S',
    'SWITCH',
    'TEXTAFTER',
    'TEXTBEFORE',
    'TEXTJOIN',
    'TEXTSPLIT',
    'UNICHAR',
    'UNIQUE',
    'XLOOKUP',
    'XMATCH',
    'XOR',
  ],
};
// Texts and names between quotes stay as they are.
const outsideQuotes = (formula, change) =>
  formula
    .split(/("(?:[^"]|"")*"|'(?:[^']|'')*')/)
    .map((part, index) => (index % 2 ? part : change(part)))
    .join('');

// A formula as people type it, as it is in a file. names: those that LET or LAMBDA make.
export function forFile(formula, names = []) {
  return outsideQuotes(formula.replace(/^=/, ''), (part) => {
    let text = part;
    for (const [front, all] of Object.entries(IN_FRONT)) {
      for (const name of all) {
        text = text.replace(
          new RegExp(`(?<![\\w.])${name.replace('.', '\\.')}(?=\\()`, 'gi'),
          front + name,
        );
      }
    }
    for (const name of names) {
      text = text.replace(
        new RegExp(`(?<![\\w.$!])${name}(?![\\w.(!])`, 'g'),
        `_xlpm.${name}`,
      );
    }
    return text;
  });
}

export const numberOf = (letters) =>
  [...letters].reduce((sum, one) => sum * 26 + one.charCodeAt(0) - 64, 0);
const lettersOf = (number) =>
  number === 0
    ? ''
    : lettersOf(Math.floor((number - 1) / 26)) +
      String.fromCharCode(65 + ((number - 1) % 26));
const placeOf = (place) => {
  const [, letters, row] = place.match(/^([A-Z]+)(\d+)$/);
  return [numberOf(letters), Number(row)];
};

// How many cells a formula would fill is worked out so many columns to the right of it.
// calculate.js reads it there.
export const ASIDE = 1000;
export const asideOf = (place) => {
  const [column, row] = placeOf(place);
  return `${lettersOf(column + ASIDE)}${row}`;
};

const refuse = (place, value) => {
  throw new Error(`${place} can't hold ${JSON.stringify(value) ?? value}`);
};
const formulaXml = (place, text, over) =>
  `<c r="${place}"><f${over ? ` t="array" ref="${over}"` : ''}>${escape(text)}</f></c>`;

// What a cell can be: null, a number, a text, true or false, or an object with "date", a
// day as Excel counts them, or with "formula". A formula is calculated as people type it
// in a new Excel, so A1:A3*2 gives three answers. "over" is the range that it should fill,
// when that is more than its own cell. "names" are those that LET or LAMBDA make. "old"
// is for a formula as Excel 2019 has it, which takes the cell of its own row.
function cellXml(place, cell) {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'number') {
    if (!Number.isFinite(cell)) refuse(place, String(cell));
    return `<c r="${place}"><v>${cell}</v></c>`;
  }
  if (typeof cell === 'boolean')
    return `<c r="${place}" t="b"><v>${Number(cell)}</v></c>`;
  if (typeof cell === 'string') {
    // eslint-disable-next-line no-control-regex
    if (/[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/.test(cell))
      refuse(place, cell);
    return `<c r="${place}" t="inlineStr"><is><t xml:space="preserve">${escape(cell)}</t></is></c>`;
  }
  if (Number.isFinite(cell.date))
    return `<c r="${place}" s="1"><v>${cell.date}</v></c>`;
  if (typeof cell.formula !== 'string') refuse(place, cell);
  const text = forFile(cell.formula, cell.names);
  return cell.old
    ? formulaXml(place, text)
    : formulaXml(place, text, cell.over ?? place);
}

// A second formula beside each one, with the number of cells it would fill.
const withSizes = (cells) => ({
  ...cells,
  ...Object.fromEntries(
    Object.entries(cells)
      .filter(([, cell]) => cell?.formula && !cell.old)
      .map(([place, { formula, names }]) => [
        asideOf(place),
        {
          formula: `=SUM(IF(ISERROR(${formula.replace(/^=/, '')}),1,1))`,
          names,
        },
      ]),
  ),
});

function sheetXml(cells) {
  const rows = new Map();
  for (const [place, cell] of Object.entries(withSizes(cells))) {
    const [column, row] = placeOf(place);
    if (!rows.has(row)) rows.set(row, []);
    rows.get(row).push([column, cellXml(place, cell)]);
  }
  const inOrder = (all) => [...all].sort(([one], [two]) => one - two);
  const body = inOrder(rows)
    .map(([row, own]) => {
      const inside = inOrder(own).map(([, xml]) => xml);
      return `<row r="${row}">${inside.join('')}</row>`;
    })
    .join('');
  return `${HEAD}<worksheet xmlns="${MAIN}"><sheetData>${body}</sheetData></worksheet>`;
}

// sheets: [{ name, cells: { A1: 5, B1: { formula: '=A1*2' } } }]. Gives the bytes.
export function makeWorkbook(sheets) {
  const all = sheets.map((sheet, index) => ({ ...sheet, nr: index + 1 }));
  const relation = (id, type, target) =>
    `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`;
  const relations = (inside) =>
    `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${inside}</Relationships>`;
  const part = (name, type) =>
    `<Override PartName="/${name}" ContentType="${PART}.${type}+xml"/>`;
  return toZip([
    {
      path: '[Content_Types].xml',
      text: `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part('xl/workbook.xml', 'sheet.main')}${part('xl/styles.xml', 'styles')}${all.map(({ nr }) => part(`xl/worksheets/sheet${nr}.xml`, 'worksheet')).join('')}</Types>`,
    },
    {
      path: '_rels/.rels',
      text: relations(relation('rId1', 'officeDocument', 'xl/workbook.xml')),
    },
    {
      path: 'xl/workbook.xml',
      text: `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${all.map(({ name, nr }) => `<sheet name="${escape(name)}" sheetId="${nr}" r:id="rId${nr}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    },
    {
      path: 'xl/_rels/workbook.xml.rels',
      text: relations(
        all
          .map(({ nr }) =>
            relation(`rId${nr}`, 'worksheet', `worksheets/sheet${nr}.xml`),
          )
          .join('') + relation(`rId${all.length + 1}`, 'styles', 'styles.xml'),
      ),
    },
    {
      path: 'xl/styles.xml',
      text: `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="1"><font/></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    },
    ...all.map(({ nr, cells }) => ({
      path: `xl/worksheets/sheet${nr}.xml`,
      text: sheetXml(cells),
    })),
  ]);
}
