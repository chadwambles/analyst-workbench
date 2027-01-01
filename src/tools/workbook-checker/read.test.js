import { Buffer } from 'node:buffer';
import process from 'node:process';
import { crc32, deflateRawSync } from 'node:zlib';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { makeWorkbook } from '../../../scripts/office/workbook.js';
import { createItem } from '../../lib/sheet/work.js';
import { cellAt, LIMITS, openWorkbook } from './book.js';
import { findIn } from './find.js';
import { sheet as shape } from './logic.js';
import { partsIn, unpacker } from './unzip.js';
import { withFile } from './versions.js';

afterEach(() => vi.unstubAllGlobals());

const MB = 1024 * 1024;
const bytesOf = (text) => new TextEncoder().encode(text);

// A zip as Excel makes it. parts: { [name]: text or bytes }.
// says: { [name]: size }, what the list tells about a part when that isn't true.
// plain: [name], parts that aren't packed. broken: [name], parts that can't be unpacked.
// isStreamed: the sizes come after each part, and the part itself starts with zeros.
function zipOf(parts, options = {}) {
  const { says = {}, plain = [], broken = [], isStreamed = false } = options;
  const contents = [];
  const list = [];
  let at = 0;
  for (const [name, what] of Object.entries(parts)) {
    const bytes = Buffer.from(typeof what === 'string' ? bytesOf(what) : what);
    const path = Buffer.from(name);
    const isPlain = plain.includes(name);
    let packed = isPlain ? bytes : deflateRawSync(bytes);
    if (broken.includes(name)) packed = Buffer.alloc(packed.length, 0xff);
    const sizes = Buffer.alloc(12);
    sizes.writeUInt32LE(crc32(bytes), 0);
    sizes.writeUInt32LE(packed.length, 4);
    sizes.writeUInt32LE(says[name] ?? bytes.length, 8);
    const about = Buffer.alloc(10);
    about.writeUInt16LE(20, 0);
    about.writeUInt16LE(isStreamed ? 0x0808 : 0x0800, 2);
    about.writeUInt16LE(isPlain ? 0 : 8, 4);
    const nameSize = Buffer.alloc(4);
    nameSize.writeUInt16LE(path.length, 0);
    const local = Buffer.concat([
      Buffer.from('PK\x03\x04', 'latin1'),
      about,
      isStreamed ? Buffer.alloc(12) : sizes,
      nameSize,
      path,
      packed,
      isStreamed
        ? Buffer.concat([Buffer.from('PK\x07\x08', 'latin1'), sizes])
        : Buffer.alloc(0),
    ]);
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE(at, 10);
    list.push(
      Buffer.from('PK\x01\x02', 'latin1'),
      Buffer.from([20, 0]),
      about,
      sizes,
      nameSize,
      rest,
      path,
    );
    contents.push(local);
    at += local.length;
  }
  const directory = Buffer.concat(list);
  const end = Buffer.alloc(18);
  const count = Object.keys(parts).length;
  end.writeUInt16LE(count, 4);
  end.writeUInt16LE(count, 6);
  end.writeUInt32LE(directory.length, 8);
  end.writeUInt32LE(at, 12);
  return new Uint8Array(
    Buffer.concat([
      ...contents,
      directory,
      Buffer.from('PK\x05\x06', 'latin1'),
      end,
    ]),
  );
}

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const MICROSOFT = 'http://schemas.microsoft.com/office';
const RICH = `${MICROSOFT}/spreadsheetml/2017/richdata`;
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

// all: [[id, type, target, isOutside]]. A type is short, or a whole address.
const relations = (all) =>
  `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${all
    .map(
      ([id, type, target, isOutside]) =>
        `<Relationship Id="${id}" Type="${type.includes(':') ? type : `${REL}/${type}`}" Target="${target}"${isOutside ? ' TargetMode="External"' : ''}/>`,
    )
    .join('')}</Relationships>`;

const sheetXml = ({ before = '', rows = '', after = '' }) =>
  `${HEAD}<worksheet xmlns="${MAIN}" xmlns:r="${REL}">${before}<sheetData>${rows}</sheetData>${after}</worksheet>`;

// The parts of an .xlsx. sheets: [{ name, state, before, rows, after, relations }], where
// the name is as it is in XML. links: the addresses of other files. more: other parts.
function partsOf(sheets, about = {}) {
  const { texts, links = [], names = '', calc = '', more = {} } = about;
  const { extra = [] } = about;
  const files = sheets.map((one, index) => ({
    ...one,
    nr: index + 1,
    path: `xl/worksheets/sheet${index + 1}.xml`,
  }));
  return {
    '[Content_Types].xml': `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/>${files.map(({ path }) => `<Override PartName="/${path}" ContentType="${TYPE}.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': relations([['rId1', 'officeDocument', 'xl/workbook.xml']]),
    'xl/workbook.xml': `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${files.map(({ name, state, nr }) => `<sheet name="${name}" sheetId="${nr}"${state ? ` state="${state}"` : ''} r:id="rId${nr}"/>`).join('')}</sheets>${links.length ? `<externalReferences>${links.map((_, index) => `<externalReference r:id="link${index + 1}"/>`).join('')}</externalReferences>` : ''}${names ? `<definedNames>${names}</definedNames>` : ''}${calc}</workbook>`,
    'xl/_rels/workbook.xml.rels': relations([
      ...files.map(({ nr }) => [
        `rId${nr}`,
        'worksheet',
        `worksheets/sheet${nr}.xml`,
      ]),
      ...links.map((_, index) => [
        `link${index + 1}`,
        'externalLink',
        `externalLinks/externalLink${index + 1}.xml`,
      ]),
      ...(texts ? [['texts', 'sharedStrings', 'sharedStrings.xml']] : []),
      ...extra,
    ]),
    ...(texts && {
      'xl/sharedStrings.xml': `${HEAD}<sst xmlns="${MAIN}">${texts}</sst>`,
    }),
    ...Object.fromEntries(files.map((one) => [one.path, sheetXml(one)])),
    ...Object.fromEntries(
      files
        .filter((one) => one.relations)
        .map((one) => [
          `xl/worksheets/_rels/sheet${one.nr}.xml.rels`,
          relations(one.relations),
        ]),
    ),
    ...Object.fromEntries(
      links.flatMap((target, index) => [
        [
          `xl/externalLinks/externalLink${index + 1}.xml`,
          `${HEAD}<externalLink xmlns="${MAIN}"><externalBook xmlns:r="${REL}" r:id="rId1"/></externalLink>`,
        ],
        [
          `xl/externalLinks/_rels/externalLink${index + 1}.xml.rels`,
          relations([['rId1', 'externalLinkPath', target, true]]),
        ],
      ]),
    ),
    ...more,
  };
}

const openBytes = (bytes, name = 'Budget.xlsx', isWanted = () => true) =>
  openWorkbook(bytes, { name, isWanted, onTurn: async () => {} });
async function open(parts, options, name) {
  const { problem, book } = await openBytes(zipOf(parts, options), name);
  expect(problem).toBeUndefined();
  return book;
}
const openSheet = (sheet, about) =>
  open(partsOf([{ name: 'Prices', ...sheet }], about));
const openRows = (rows, about) => openSheet({ rows }, about);
const formulaAt = (book, place) => cellAt(book.sheets[0], place)?.formula;
const valueAt = (book, place) => cellAt(book.sheets[0], place)?.value;

const found = (book, kind) =>
  findIn(book)
    .findings.filter((one) => one.kind === kind)
    .map(({ sheet, place, detail }) => [sheet, place, detail]);

const number = (place, value) => `<c r="${place}"><v>${value}</v></c>`;
const formula = (place, text) => `<c r="${place}"><f>${text}</f><v>1</v></c>`;
const oneRow = (nr, cells, more = '') => `<row r="${nr}"${more}>${cells}</row>`;

const DAMAGED = "This file can't be read. Open it in Excel and save it again.";
const TOO_LARGE = 'This file unpacks to more than 50 MB. Nothing was read.';
const TOO_OLD = "Your browser can't unpack this file. A newer version can.";

describe('partsIn and unpacker', () => {
  const PARTS = { 'a.xml': '<a/>', 'b/é.xml': 'é'.repeat(1000) };
  const readFrom = (bytes, most) => {
    const { parts } = partsIn(bytes);
    const { read } = unpacker(bytes, { most });
    return (name) => read(parts.get(name));
  };
  const problemOf = (reading) =>
    reading.then(
      () => 'none',
      ({ problem }) => problem,
    );

  test.each([
    ['packed', {}],
    ['not packed', { plain: Object.keys(PARTS) }],
    ['with the sizes after each part', { isStreamed: true }],
  ])('the parts of a zip are read, %s', async (_, options) => {
    const bytes = zipOf(PARTS, options);
    expect([...partsIn(bytes).parts.keys()]).toEqual(['a.xml', 'b/é.xml']);
    const read = readFrom(bytes, MB);
    expect(new TextDecoder().decode(await read('a.xml'))).toBe('<a/>');
    expect(new TextDecoder().decode(await read('b/é.xml'))).toBe(
      'é'.repeat(1000),
    );
  });

  test.each([
    ['nothing', new Uint8Array(0)],
    ['text', bytesOf('Name,Price')],
    ['zeros', new Uint8Array(1000)],
    ['a zip that is cut off', zipOf(PARTS).slice(0, -40)],
  ])('%s is damaged', (_, bytes) => {
    expect(partsIn(bytes)).toEqual({ problem: 'damaged' });
  });

  test('AC-8: exactly the limit passes, and one byte more is too large', async () => {
    const bytes = zipOf({ a: 'x'.repeat(1000) });
    expect(await problemOf(readFrom(bytes, 1000)('a'))).toBe('none');
    expect(await problemOf(readFrom(bytes, 999)('a'))).toBe('large');
  });

  test('AC-8: the parts count together', async () => {
    const bytes = zipOf({ a: 'x'.repeat(600), b: 'y'.repeat(600) });
    const read = readFrom(bytes, 1000);
    expect(await problemOf(read('a'))).toBe('none');
    expect(await problemOf(read('b'))).toBe('large');
  });

  test('AC-8: a list that says that a part is small is not believed', async () => {
    const bytes = zipOf({ a: 'x'.repeat(5 * MB) }, { says: { a: 10 } });
    expect(await problemOf(readFrom(bytes, MB)('a'))).toBe('large');
  });

  test('a part that is broken is damaged', async () => {
    const bytes = zipOf({ a: 'x'.repeat(1000) }, { broken: ['a'] });
    expect(await problemOf(readFrom(bytes, MB)('a'))).toBe('damaged');
  });

  test('R8: a browser without DecompressionStream says so', async () => {
    const bytes = zipOf(PARTS);
    vi.stubGlobal('DecompressionStream', undefined);
    expect(await problemOf(readFrom(bytes, MB)('a.xml'))).toBe('browser');
  });

  test('R8: a browser that has it without this way of packing says so', async () => {
    const bytes = zipOf(PARTS);
    vi.stubGlobal(
      'DecompressionStream',
      class {
        constructor(format) {
          throw new TypeError(`Unsupported format: ${format}`);
        }
      },
    );
    expect(await problemOf(readFrom(bytes, MB)('a.xml'))).toBe('browser');
  });
});

// An old container, as an .xls and a file with a password are. tree: { [name]: null, or
// what is in it }. Every stream in it is empty.
function containerOf(tree) {
  const NONE = 0xffffffff;
  const END = 0xfffffffe;
  const entries = [];
  // Puts what is in a folder in the list, each as the next of the one before.
  const add = (inside) => {
    const own = Object.entries(inside).map(([name, children]) => {
      const entry = { name, children, right: NONE, child: NONE };
      entry.nr = entries.push(entry) - 1;
      return entry;
    });
    own.forEach((entry, index) => {
      entry.right = own[index + 1]?.nr ?? NONE;
      if (entry.children) entry.child = add(entry.children);
    });
    return own[0]?.nr ?? NONE;
  };
  add({ 'Root Entry': tree });
  const sectors = Math.ceil(entries.length / 4);

  const head = Buffer.alloc(512, 0xff);
  head.fill(0, 0, 76);
  Buffer.from('d0cf11e0a1b11ae1', 'hex').copy(head);
  head.writeUInt16LE(0x3e, 24);
  head.writeUInt16LE(3, 26);
  head.writeUInt16LE(0xfffe, 28);
  head.writeUInt16LE(9, 30);
  head.writeUInt16LE(6, 32);
  head.writeUInt32LE(1, 44);
  head.writeUInt32LE(1, 48);
  head.writeUInt32LE(4096, 56);
  head.writeUInt32LE(END, 60);
  head.writeUInt32LE(END, 68);
  head.writeUInt32LE(0, 76);

  const table = Buffer.alloc(512, 0xff);
  table.writeUInt32LE(0xfffffffd, 0);
  for (let nr = 1; nr <= sectors; nr += 1)
    table.writeUInt32LE(nr === sectors ? END : nr + 1, nr * 4);

  const directory = Buffer.alloc(sectors * 512);
  entries.forEach(({ name, children, right, child }, index) => {
    const at = index * 128;
    directory.write(name, at, 'utf16le');
    directory.writeUInt16LE((name.length + 1) * 2, at + 64);
    directory[at + 66] = index === 0 ? 5 : children ? 1 : 2;
    directory[at + 67] = 1;
    directory.writeUInt32LE(NONE, at + 68);
    directory.writeUInt32LE(right, at + 72);
    directory.writeUInt32LE(child, at + 76);
    directory.writeUInt32LE(END, at + 116);
  });
  return new Uint8Array(Buffer.concat([head, table, directory]));
}

const lockedBy = (way) =>
  containerOf({
    EncryptedPackage: null,
    EncryptionInfo: null,
    '\x06DataSpaces': {
      Version: null,
      DataSpaceMap: null,
      DataSpaceInfo: { [way]: null },
    },
  });

describe('AC-7: files that are refused, with the words of R7', () => {
  const GOOD = partsOf([{ name: 'Prices', rows: oneRow(1, number('A1', 5)) }]);
  const without = (name) =>
    Object.fromEntries(Object.entries(GOOD).filter(([one]) => one !== name));

  const BINARY_FILE = zipOf({
    '[Content_Types].xml': `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="bin" ContentType="application/vnd.ms-excel.sheet.binary.macroEnabled.main"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/></Types>`,
    '_rels/.rels': relations([['rId1', 'officeDocument', 'xl/workbook.bin']]),
    'xl/workbook.bin': new Uint8Array([131, 1, 0]),
    'xl/_rels/workbook.bin.rels': relations([
      ['rId1', 'worksheet', 'worksheets/sheet1.bin'],
    ]),
    'xl/worksheets/sheet1.bin': new Uint8Array([129, 1, 0]),
  });

  const OLD =
    'This is an old Excel file. Open it in Excel, choose Save As, Excel Workbook (.xlsx), and open that one.';
  const BINARY =
    'This is a binary Excel file. Choose Save As, Excel Workbook (.xlsx) in Excel, and open that one.';
  const PASSWORD =
    'This file has a password. Save a copy without it: File, Info, Protect Workbook, Encrypt with Password, and empty the field.';
  const ORGANIZATION =
    "This file is protected by your organization, so it can't be read here.";

  test('the limits are those of the spec', () => {
    expect(LIMITS).toMatchObject({ cells: 500_000, sheets: 200 });
  });

  test('a file over 10 MB, and not one of exactly 10 MB', async () => {
    const message = 'This file is over 10 MB. Nothing was read.';
    const { problem } = await openBytes(new Uint8Array(LIMITS.file + 1));
    expect(problem).toBe(message);
    const exact = await openBytes(new Uint8Array(LIMITS.file));
    expect(exact.problem).not.toBe(message);
  });

  test.each([
    ['an old .xls', containerOf({ Workbook: null }), 'Budget.xls', OLD],
    ['an .xls called .xlsx', containerOf({ Workbook: null }), undefined, OLD],
    ['an .xls of Excel 95', containerOf({ Book: null }), 'Budget.xls', OLD],
    ['an .xlsb', BINARY_FILE, 'Budget.xlsb', BINARY],
    ['an .xlsb called .xlsx', BINARY_FILE, undefined, BINARY],
    [
      'a file with a password',
      lockedBy('StrongEncryptionDataSpace'),
      undefined,
      PASSWORD,
    ],
    [
      'a file that an organization protects',
      lockedBy('DRMEncryptedDataSpace'),
      undefined,
      ORGANIZATION,
    ],
    [
      'an .ods',
      zipOf(
        {
          mimetype: 'application/vnd.oasis.opendocument.spreadsheet',
          'content.xml': '<a/>',
        },
        { plain: ['mimetype'] },
      ),
      'Budget.ods',
      'This is not an Excel file.',
    ],
    ['a file that is cut off', zipOf(GOOD).slice(0, -40), undefined, DAMAGED],
    ['half a file', zipOf(GOOD).slice(0, 900), undefined, DAMAGED],
    [
      'a file without its workbook',
      zipOf(without('xl/workbook.xml')),
      undefined,
      DAMAGED,
    ],
    [
      'a file without one of its sheets',
      zipOf(without('xl/worksheets/sheet1.xml')),
      undefined,
      DAMAGED,
    ],
    [
      'a sheet that is packed wrongly',
      zipOf(GOOD, { broken: ['xl/worksheets/sheet1.xml'] }),
      undefined,
      DAMAGED,
    ],
    [
      'a workbook that stops in the middle',
      zipOf({
        ...GOOD,
        'xl/workbook.xml': GOOD['xl/workbook.xml'].slice(0, -20),
      }),
      undefined,
      DAMAGED,
    ],
  ])('%s', async (_, bytes, name, message) => {
    expect(await openBytes(bytes, name)).toEqual({ problem: message });
  });

  test('a CSV, with the tool that reads it', async () => {
    const { problem, book } = await openBytes(
      bytesOf('Name,Price\nPen,5\n'),
      'prices.csv',
    );
    expect(book).toBeUndefined();
    expect(problem).toContain('This is not an Excel file.');
    expect(problem).toContain('The CSV inspector reads that.');
  });

  test.each([
    ['as the list says', {}],
    [
      'also when the list says that it is small',
      { says: { 'xl/worksheets/sheet1.xml': 1000 } },
    ],
  ])(
    'AC-8: a small file that unpacks to more than 50 MB, %s',
    async (_, options) => {
      const [start, end] =
        GOOD['xl/worksheets/sheet1.xml'].split('<sheetData>');
      const bytes = zipOf(
        {
          ...GOOD,
          'xl/worksheets/sheet1.xml': Buffer.concat([
            Buffer.from(`${start}<sheetData>`),
            Buffer.alloc(LIMITS.unpacked, 0x20),
            Buffer.from(end),
          ]),
        },
        options,
      );
      expect(bytes.length).toBeLessThan(MB);
      expect(await openBytes(bytes)).toEqual({ problem: TOO_LARGE });
    },
    60_000,
  );

  test('R8: a browser that is too old', async () => {
    vi.stubGlobal('DecompressionStream', undefined);
    expect(await openBytes(zipOf(GOOD))).toEqual({ problem: TOO_OLD });
  });

  test('what the file is counts, not its name', async () => {
    for (const name of ['Budget.xlsm', 'Budget.xls', 'prices.csv', 'Budget'])
      expect(valueAt(await open(GOOD, {}, name), 'A1')).toBe(5);
  });

  test('AC-10: a file that is no longer wanted gives nothing', async () => {
    expect(await openBytes(zipOf(GOOD), undefined, () => false)).toBeNull();
  });
});

describe('AC-6: what is in a cell', () => {
  test('numbers, texts, yes or no and errors', async () => {
    const book = await openRows(
      oneRow(
        1,
        `${number('A1', 5)}${number('B1', -0.5)}${number('C1', '1E3')}
        <c r="D1" t="s"><v>1</v></c>
        <c r="E1" t="inlineStr"><is><t>Pen</t></is></c>
        <c r="F1" t="str"><f>A1&amp;"x"</f><v>5x</v></c>
        <c r="G1" t="b"><v>1</v></c>
        <c r="H1" t="e"><f>A1/0</f><v>#DIV/0!</v></c>
        <c r="I1" t="s"><v>0</v></c>`,
      ),
      { texts: '<si><t>12</t></si><si><t>Été 🧾</t></si>' },
    );
    const values = ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'I1'].map(
      (place) => valueAt(book, place),
    );
    // 1E3 is 1000. The text "12" stays a text.
    expect(values).toEqual([5, -0.5, 1000, 'Été 🧾', 'Pen', '5x', true, '12']);
    expect(formulaAt(book, 'F1')).toBe('=A1&"x"');
    expect(cellAt(book.sheets[0], 'H1')).toMatchObject({
      formula: '=A1/0',
      error: '#DIV/0!',
    });
    expect(cellAt(book.sheets[0], 'Z9')).toBeUndefined();
  });

  test.each([
    [
      'a text in pieces',
      '<si><r><t>Pri</t></r><r><rPr><b/></rPr><t xml:space="preserve">ce </t></r><r><t>list</t></r></si>',
      'Price list',
    ],
    [
      'how a text is pronounced',
      '<si><t>東京</t><rPh sb="0" eb="2"><t>トウキョウ</t></rPh><phoneticPr fontId="1"/></si>',
      '東京',
    ],
    [
      'signs that XML writes in another way',
      '<si><t>A &lt; B &amp; &quot;C&quot; &#233; &#x1F600;</t></si>',
      'A < B & "C" é 😀',
    ],
    [
      'a sign that is written out twice',
      '<si><t>&amp;lt;b&amp;gt;</t></si>',
      '&lt;b&gt;',
    ],
    [
      'a mark that the text itself has',
      '<si><t>_x005F_x000D_</t></si>',
      '_x000D_',
    ],
    [
      'AC-21: a text that looks like a part of a page',
      '<si><t>&lt;img src=x onerror=alert(1)&gt;</t></si>',
      '<img src=x onerror=alert(1)>',
    ],
    [
      'a text about a DOCTYPE',
      '<si><t>&lt;!DOCTYPE html&gt;</t></si>',
      '<!DOCTYPE html>',
    ],
  ])('%s', async (_, texts, expected) => {
    const rows = oneRow(1, '<c r="A1" t="s"><v>0</v></c>');
    expect(valueAt(await openRows(rows, { texts }), 'A1')).toBe(expected);
  });

  test('a line break that is saved as _x000D_ is white space', async () => {
    const texts = '<si><t>Price_x000D_\nlist</t></si>';
    const rows = oneRow(1, '<c r="A1" t="s"><v>0</v></c>');
    expect(valueAt(await openRows(rows, { texts }), 'A1')).toMatch(
      /^Price\s+list$/,
    );
  });

  test('R8: a cell without an address comes after the one before it', async () => {
    const book = await openRows(
      `<row r="2"><c><v>1</v></c><c><v>2</v></c><c r="E2"><v>3</v></c><c><v>4</v></c></row>
      <row><c><v>5</v></c></row>`,
    );
    expect(
      ['A2', 'B2', 'C2', 'E2', 'F2', 'A3'].map((place) => valueAt(book, place)),
    ).toEqual([1, 2, undefined, 3, 4, 5]);
  });

  test('R8: a formula without a saved answer is read, and counted', async () => {
    const book = await openRows(
      oneRow(1, `<c r="A1"><f>B1*2</f></c>${formula('C1', 'D1*2')}`),
    );
    expect(formulaAt(book, 'A1')).toBe('=B1*2');
    expect(book).toMatchObject({ formulas: 2, unsaved: 1 });
  });

  test('a file of another program, without packing', async () => {
    const { book } = await openBytes(
      makeWorkbook([
        {
          name: 'Prices',
          cells: { A1: 5, B1: 'Pen', C1: { formula: '=A1*2', old: true } },
        },
      ]),
    );
    expect(valueAt(book, 'A1')).toBe(5);
    expect(valueAt(book, 'B1')).toBe('Pen');
    expect(formulaAt(book, 'C1')).toBe('=A1*2');
    expect(book).toMatchObject({ formulas: 1, unsaved: 1, partly: null });
  });

  test('a zip with the sizes after each part', async () => {
    const parts = partsOf([
      { name: 'Prices', rows: oneRow(1, number('A1', 5)) },
    ]);
    expect(valueAt(await open(parts, { isStreamed: true }), 'A1')).toBe(5);
  });

  test('the names and the states of the sheets, in order', async () => {
    const book = await open(
      partsOf([
        { name: 'Prices' },
        { name: 'Dana&apos;s &amp; Co', state: 'hidden' },
        { name: 'Old', state: 'veryHidden' },
        { name: '&lt;img src=x&gt;', state: 'visible' },
      ]),
    );
    expect(book.sheets.map(({ name, state }) => [name, state])).toEqual([
      ['Prices', 'visible'],
      ["Dana's & Co", 'hidden'],
      ['Old', 'veryHidden'],
      ['<img src=x>', 'visible'],
    ]);
  });

  test('a sheet is found by its link, not by its number', async () => {
    const parts = partsOf([
      { name: 'First', rows: oneRow(1, number('A1', 1)) },
      { name: 'Second', rows: oneRow(1, number('A1', 2)) },
    ]);
    parts['xl/_rels/workbook.xml.rels'] = relations([
      ['rId1', 'worksheet', 'worksheets/sheet2.xml'],
      ['rId2', 'worksheet', '/xl/worksheets/sheet1.xml'],
    ]);
    const book = await open(parts);
    expect(book.sheets.map((one) => cellAt(one, 'A1').value)).toEqual([2, 1]);
  });
});

describe('R8: both forms of the format', () => {
  const FILE = partsOf(
    [
      {
        name: 'Prices',
        rows: oneRow(
          2,
          `<c r="A2" t="s"><v>0</v></c>${formula('D2', 'B2*C2')}`,
        ),
      },
      { name: 'Old', state: 'hidden' },
    ],
    { texts: '<si><t>Pen</t></si>' },
  );
  const changed = (change) =>
    Object.fromEntries(
      Object.entries(FILE).map(([name, xml]) => [name, change(xml, name)]),
    );
  const STRICT = changed((xml) =>
    xml
      .replaceAll(MAIN, 'http://purl.oclc.org/ooxml/spreadsheetml/main')
      .replaceAll(
        REL,
        'http://purl.oclc.org/ooxml/officeDocument/relationships',
      ),
  );
  // Such as <x:row> in place of <row>.
  const PREFIXED = changed((xml, name) =>
    /workbook\.xml$|sheet1\.xml$|sharedStrings/.test(name)
      ? xml
          .replace(/<(\/?)([a-z])/gi, '<$1x:$2')
          .replace('xmlns="', 'xmlns:x="')
      : xml,
  );

  test.each([
    ['the usual one', FILE],
    ['the strict one', STRICT],
    ['one with a prefix for every name', PREFIXED],
  ])('%s', async (_, parts) => {
    const book = await open(parts);
    expect(book.sheets.map(({ name, state }) => [name, state])).toEqual([
      ['Prices', 'visible'],
      ['Old', 'hidden'],
    ]);
    expect(valueAt(book, 'A2')).toBe('Pen');
    expect(formulaAt(book, 'D2')).toBe('=B2*C2');
    expect(book.formulas).toBe(1);
  });
});

describe('R8: formulas', () => {
  const shared = (place, nr, text, over) =>
    `<c r="${place}"><f t="shared"${over ? ` ref="${over}"` : ''} si="${nr}">${text ?? ''}</f><v>1</v></c>`;

  test('AC-13: only the first cell has the formula, and a number is typed over one', async () => {
    const book = await openRows(
      [
        oneRow(2, shared('D2', 0, 'B2*C2*$G$1', 'D2:D6')),
        oneRow(3, shared('D3', 0)),
        oneRow(4, number('D4', 5)),
        oneRow(5, '<c r="D5"><f t="shared" si="0"/><v>1</v></c>'),
        oneRow(6, shared('D6', 0)),
      ].join(''),
    );
    expect(
      ['D2', 'D3', 'D4', 'D5', 'D6'].map((p) => formulaAt(book, p)),
    ).toEqual([
      '=B2*C2*$G$1',
      '=B3*C3*$G$1',
      undefined,
      '=B5*C5*$G$1',
      '=B6*C6*$G$1',
    ]);
    expect(book.formulas).toBe(4);
    expect(found(book, 'typed')).toEqual([['Prices', 'D4', '=B4*C4*$G$1']]);
  });

  test('a shared formula to the right, with a $ in every place', async () => {
    const book = await openRows(
      oneRow(
        5,
        shared('B5', 3, 'B$3-$A4+$A$1+B4', 'B5:D5') +
          shared('C5', 3) +
          shared('D5', 3),
      ),
    );
    expect(formulaAt(book, 'C5')).toBe('=C$3-$A4+$A$1+C4');
    expect(formulaAt(book, 'D5')).toBe('=D$3-$A4+$A$1+D4');
  });

  test('two shared formulas, one on each of two sheets with the same number', async () => {
    const rows = (text) =>
      oneRow(1, shared('B1', 0, text, 'B1:B2')) + oneRow(2, shared('B2', 0));
    const book = await open(
      partsOf([
        { name: 'One', rows: rows('A1*2') },
        { name: 'Two', rows: rows('A1/2') },
      ]),
    );
    expect(book.sheets.map((one) => cellAt(one, 'B2').formula)).toEqual([
      '=A2*2',
      '=A2/2',
    ]);
  });

  test('a formula in the range of a shared one that is not shared stays as it is', async () => {
    const book = await openRows(
      oneRow(1, shared('B1', 0, 'A1*2', 'B1:B3')) +
        oneRow(2, formula('B2', 'A9*3')) +
        oneRow(3, shared('B3', 0)),
    );
    expect(formulaAt(book, 'B2')).toBe('=A9*3');
    expect(formulaAt(book, 'B3')).toBe('=A3*2');
  });

  test.each([
    ['an array formula', '<f t="array" ref="D5:D6">B5:B6*C5:C6</f>'],
    ['a spill', '<f t="array" ref="D5:D6">_xlfn.SEQUENCE(2)</f>'],
    [
      'a what-if table',
      '<f t="dataTable" ref="D5:D6" dt2D="0" dtr="0" r1="A1"/>',
    ],
  ])('AC-12: an answer of %s is not a typed number', async (_, first) => {
    const rows = (inside) =>
      [2, 3, 4]
        .map((row) => oneRow(row, formula(`D${row}`, `B${row}*C${row}`)))
        .join('') +
      oneRow(5, `<c r="D5">${inside}<v>7</v></c>`) +
      oneRow(6, number('D6', 8));
    expect(found(await openRows(rows(first)), 'typed')).toEqual([]);
  });

  test.each([
    ['_xlfn.XLOOKUP(A2,F2:F9,G2:G9)', '=XLOOKUP(A2,F2:F9,G2:G9)'],
    ['_xlfn._xlws.FILTER(A2:A9,B2:B9&gt;5)', '=FILTER(A2:A9,B2:B9>5)'],
    ['_xlfn.LET(_xlpm.x,A2,_xlpm.x*2)', '=LET(x,A2,x*2)'],
    ['SUM(A2,_xlfn.STDEV.S(B2:B9))', '=SUM(A2,STDEV.S(B2:B9))'],
  ])('%s has no prefixes', async (text, expected) => {
    expect(
      formulaAt(await openRows(oneRow(2, formula('D2', text))), 'D2'),
    ).toBe(expected);
  });

  test('AC-9: 100,000 formulas are read, also shared ones', async () => {
    const rows = Array.from({ length: 100_000 }, (_, index) =>
      oneRow(
        index + 1,
        index
          ? shared(`B${index + 1}`, 0)
          : shared('B1', 0, 'A1*2', 'B1:B100000'),
      ),
    ).join('');
    const start = performance.now();
    const book = await openRows(rows);
    findIn(book);
    // With the code of the mutation tests in it, everything takes longer.
    const SOON = process.env.TOOL ? 60_000 : 5000;
    expect(performance.now() - start).toBeLessThan(SOON);
    expect(book.formulas).toBe(100_000);
    expect(formulaAt(book, 'B100000')).toBe('=A100000*2');
  }, 90_000);
});

describe('R8: errors', () => {
  // The marks on the cells lead by way of the metadata to these, in this order.
  const mark = (nr) => `<bk><rc t="1" v="${nr}"/></bk>`;
  const about = {
    extra: [
      ['rich1', 'sheetMetadata', 'metadata.xml'],
      [
        'rich2',
        `${MICROSOFT}/2017/06/relationships/rdRichValue`,
        'richData/rdrichvalue.xml',
      ],
      [
        'rich3',
        `${MICROSOFT}/2017/06/relationships/rdRichValueStructure`,
        'richData/rdrichvaluestructure.xml',
      ],
    ],
    more: {
      'xl/metadata.xml': `${HEAD}<metadata xmlns="${MAIN}" xmlns:xlrd="${RICH}"><metadataTypes count="1"><metadataType name="XLRICHVALUE" minSupportedVersion="120000"/></metadataTypes><futureMetadata name="XLRICHVALUE" count="3">${[0, 1, 2].map((nr) => `<bk><extLst><ext uri="{3e2802c4-a4d2-4d8b-9148-e3be6c30e623}"><xlrd:rvb i="${nr}"/></ext></extLst></bk>`).join('')}</futureMetadata><valueMetadata count="3">${[0, 1, 2].map(mark).join('')}</valueMetadata></metadata>`,
      'xl/richData/rdrichvaluestructure.xml': `${HEAD}<rvStructures xmlns="${RICH}" count="3"><s t="_error"><k n="colOffset" t="i"/><k n="errorType" t="i"/><k n="rwOffset" t="i"/><k n="subType" t="i"/></s><s t="_error"><k n="errorType" t="i"/><k n="subType" t="i"/></s><s t="_localImage"><k n="_rvRel:LocalImageIdentifier" t="i"/><k n="CalcOrigin" t="i"/></s></rvStructures>`,
      'xl/richData/rdrichvalue.xml': `${HEAD}<rvData xmlns="${RICH}" count="3"><rv s="0"><v>0</v><v>8</v><v>2</v><v>0</v></rv><rv s="1"><v>13</v><v>0</v></rv><rv s="2"><v>0</v><v>5</v></rv></rvData>`,
    },
  };
  const cell = (inside, vm) =>
    oneRow(
      1,
      `<c r="A1" t="e"${vm ? ` vm="${vm}"` : ''}>${inside}<v>#VALUE!</v></c>`,
    );

  test.each([
    [
      'AC-14: #SPILL!',
      cell('<f t="array" ref="A1">_xlfn.SEQUENCE(3)</f>', 1),
      '#SPILL! in =SEQUENCE(3)',
    ],
    ['AC-14: #CALC!', cell('<f>B1</f>', 2), '#CALC! in =B1'],
    ['a real #VALUE!', cell('<f>B1</f>'), '#VALUE! in =B1'],
  ])('%s is named as that error', async (_, rows, detail) => {
    const book = await openRows(rows, about);
    expect(found(book, 'error')).toEqual([['Prices', 'A1', detail]]);
  });

  test('a picture in a cell is not an error', async () => {
    expect(found(await openRows(cell('', 3), about), 'error')).toEqual([]);
  });
});

describe('what belongs to a sheet', () => {
  const ROWS = [1, 2, 3, 4, 5, 6]
    .map((row) =>
      oneRow(
        row,
        number(`A${row}`, 5) + number(`C${row}`, 5),
        row === 3 || row === 4 ? ' hidden="1"' : '',
      ),
    )
    .join('');
  const HIDDEN = ['Prices', 'Rows 3 to 4', ''];
  const FILTERED = ['Prices', 'Rows 3 to 4', 'Probably hidden by the filter'];
  const CRITERIA =
    '<filterColumn colId="0"><filters><filter val="5"/></filters></filterColumn>';

  test.each([
    ['rows that are hidden', { rows: ROWS }, HIDDEN],
    [
      'a filter that is on',
      {
        before: '<sheetPr filterMode="1"/>',
        rows: ROWS,
        after: `<autoFilter ref="A1:C6">${CRITERIA}</autoFilter>`,
      },
      FILTERED,
    ],
    [
      'a filter that is off',
      { rows: ROWS, after: '<autoFilter ref="A1:C6"/>' },
      HIDDEN,
    ],
  ])('%s', async (_, sheet, finding) => {
    expect(found(await openSheet(sheet), 'rows')).toEqual([finding]);
  });

  test.each([
    ['on', CRITERIA, FILTERED],
    ['off', '', HIDDEN],
  ])('the filter of a table that is %s', async (_, criteria, finding) => {
    const book = await openSheet(
      {
        rows: ROWS,
        after: '<tableParts count="1"><tablePart r:id="rId1"/></tableParts>',
        relations: [['rId1', 'table', '../tables/table1.xml']],
      },
      {
        more: {
          'xl/tables/table1.xml': `${HEAD}<table xmlns="${MAIN}" id="1" name="Sales" displayName="Sales" ref="A1:C6"><autoFilter ref="A1:C6">${criteria}</autoFilter></table>`,
        },
      },
    );
    expect(found(book, 'rows')).toEqual([finding]);
  });

  test('columns that are hidden, and rows and columns that are not', async () => {
    const book = await openSheet({
      before:
        '<cols><col min="1" max="2" width="9"/><col min="3" max="3" hidden="1"/></cols>',
      rows: oneRow(1, number('A1', 5) + number('C1', 5), ' hidden="0"'),
    });
    expect(found(book, 'rows')).toEqual([['Prices', 'Column C', '']]);
  });
});

describe('links to other files', () => {
  const DANA = 'file:///C:\\Users\\Dana\\Prices.xlsx';

  test.each([
    ['a folder on a computer', DANA, 'Prices.xlsx'],
    [
      'a space in the name',
      'file:///C:\\Users\\Dana\\Price%20list.xlsx',
      'Price list.xlsx',
    ],
    ['a folder on a Mac', 'file:///Users/dana/Prices.xlsx', 'Prices.xlsx'],
    ['a server', 'file:///\\\\server\\Dana\\Prices.xlsx', 'Prices.xlsx'],
    ['a website', 'https://example.com/sites/Dana/Prices.xlsx', 'Prices.xlsx'],
    ['only a name', 'Prices.xlsx', 'Prices.xlsx'],
  ])('AC-27: %s', async (_, target, name) => {
    const book = await openRows(oneRow(1, formula('A1', "'[1]May list'!B1")), {
      links: [target],
    });
    expect(book.links).toEqual([name]);
    expect(formulaAt(book, 'A1')).toBe(`='[${name}]May list'!B1`);
    expect(found(book, 'link')).toEqual([['Prices', 'A1', name]]);
  });

  test('AC-27: the folder is nowhere in what is saved', async () => {
    const book = await openRows(oneRow(1, formula('A1', '[1]Sheet1!B1*1.07')), {
      links: [DANA],
      names: '<definedName name="Rates">[1]Sheet1!$A$1:$B$9</definedName>',
    });
    const item = withFile(createItem(shape, 'w1', '2027-03-04T12:00:00.000Z'), {
      book,
      found: findIn(book),
      file: 'Budget.xlsx',
      size: 9000,
      now: '2027-03-04T12:00:00.000Z',
    });
    const saved = JSON.stringify(item);
    expect(saved).toContain('Prices.xlsx');
    expect(saved).not.toMatch(/Dana|Users|C:/);
  });

  test('each number gets its own file', async () => {
    const book = await openRows(
      oneRow(1, formula('A1', "'[2]May list'!B1+'[1]May list'!B1")),
      { links: ['One.xlsx', 'Two.xlsx'] },
    );
    expect(formulaAt(book, 'A1')).toBe(
      "='[Two.xlsx]May list'!B1+'[One.xlsx]May list'!B1",
    );
  });

  test('a number between brackets in a text or a table stays', async () => {
    const book = await openRows(
      oneRow(1, formula('A1', '"[1]"&amp;Sales[1]')),
      { links: ['Prices.xlsx'] },
    );
    expect(formulaAt(book, 'A1')).toBe('="[1]"&Sales[1]');
  });

  test('a name that points to another file, and one that does not', async () => {
    const book = await openRows(oneRow(1, number('A1', 5)), {
      links: [DANA],
      names:
        '<definedName name="Rates">[1]Sheet1!$A$1</definedName><definedName name="Own">Prices!$A$1</definedName>',
    });
    expect(book.names.map(({ name }) => name)).toEqual(['Rates', 'Own']);
    expect(found(book, 'link')).toContainEqual([
      '',
      '',
      'Prices.xlsx in the name Rates',
    ]);
    expect(JSON.stringify(found(book, 'link'))).not.toContain('Own');
  });
});

describe('macros, and calculating by hand', () => {
  const PRICES = { name: 'Prices', rows: oneRow(1, number('A1', 5)) };
  const VBA = {
    extra: [
      ['vba', `${MICROSOFT}/2006/relationships/vbaProject`, 'vbaProject.bin'],
    ],
    more: { 'xl/vbaProject.bin': new Uint8Array([1, 2, 3]) },
  };

  test('AC-12: a part with macros', async () => {
    const book = await open(partsOf([PRICES], VBA), {}, 'Budget.xlsm');
    expect(book.hasMacros).toBe(true);
    expect(found(book, 'macros')).toEqual([['', '', 'Macros']]);
  });

  test('R8: a part that is not needed is never unpacked', async () => {
    const parts = partsOf([PRICES], VBA);
    parts['xl/media/image1.png'] = new Uint8Array(1000);
    const book = await open(parts, {
      broken: ['xl/vbaProject.bin', 'xl/media/image1.png'],
    });
    expect(book.hasMacros).toBe(true);
    expect(valueAt(book, 'A1')).toBe(5);
  });

  test('AC-12: a sheet with macros of Excel 4.0', async () => {
    const parts = partsOf([PRICES, { name: 'Macro1' }]);
    delete parts['xl/worksheets/sheet2.xml'];
    parts['xl/macrosheets/sheet1.xml'] =
      `${HEAD}<xm:macrosheet xmlns="${MAIN}" xmlns:xm="${MICROSOFT}/excel/2006/main"><sheetData>${oneRow(1, formula('A1', 'HALT()'))}</sheetData></xm:macrosheet>`;
    parts['xl/_rels/workbook.xml.rels'] = relations([
      ['rId1', 'worksheet', 'worksheets/sheet1.xml'],
      [
        'rId2',
        `${MICROSOFT}/2006/relationships/xlMacrosheet`,
        'macrosheets/sheet1.xml',
      ],
    ]);
    const book = await open(parts, {}, 'Budget.xlsm');
    expect(found(book, 'macros')).toEqual([['Macro1', '', 'Excel 4.0 macros']]);
  });

  test.each([
    ['by hand', '<calcPr calcId="191029" calcMode="manual"/>', true],
    ['by itself', '<calcPr calcId="191029"/>', false],
    ['by itself, as it says', '<calcPr calcMode="auto"/>', false],
    [
      'by itself, but not its tables',
      '<calcPr calcMode="autoNoTable"/>',
      false,
    ],
    ['by itself, when nothing is said', '', false],
  ])('a file that calculates %s', async (_, calc, isManual) => {
    const book = await open(partsOf([PRICES], { calc }));
    expect(book.isManual).toBe(isManual);
    expect(book.hasMacros).toBe(false);
  });
});

describe('nothing is run, asked for or trusted', () => {
  test('AC-20: no request goes out', async () => {
    const asked = vi.fn();
    for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'Image'])
      vi.stubGlobal(name, asked);
    const book = await openSheet(
      {
        rows: oneRow(
          1,
          formula('A1', 'HYPERLINK("https://example.com/")') +
            formula('B1', '_xlfn.IMAGE("https://example.com/a.png")') +
            formula('C1', '[1]Sheet1!A1'),
        ),
        after:
          '<hyperlinks><hyperlink ref="A1" r:id="rId1"/></hyperlinks><drawing r:id="rId2"/>',
        relations: [
          ['rId1', 'hyperlink', 'https://example.com/', true],
          ['rId2', 'image', 'https://example.com/a.png', true],
        ],
      },
      {
        links: ['https://example.com/Prices.xlsx'],
        more: { 'xl/vbaProject.bin': new Uint8Array([1, 2, 3]) },
      },
    );
    findIn(book);
    expect(asked).not.toHaveBeenCalled();
  });

  test('AC-21: a sheet and a text with a tag in them stay text', async () => {
    const tag = '<img src=x onerror=alert(1)>';
    const book = await open(
      partsOf([
        {
          name: '&lt;img src=x onerror=alert(1)&gt;',
          state: 'hidden',
          rows: oneRow(
            1,
            '<c r="A1" t="inlineStr"><is><t>&lt;img src=x onerror=alert(1)&gt;</t></is></c>',
          ),
        },
      ]),
    );
    expect(valueAt(book, 'A1')).toBe(tag);
    expect(found(book, 'sheet')).toEqual([[tag, '', 'Hidden']]);
  });

  const SECRET = '<!DOCTYPE a [<!ENTITY b "secret">]>';
  const withDoctype = (parts, name) => ({
    ...parts,
    [name]: parts[name].replace(HEAD, HEAD + SECRET).replace('>Pen<', '>&b;<'),
  });
  const PEN = partsOf(
    [
      {
        name: 'Prices',
        rows: oneRow(
          1,
          '<c r="A1" t="inlineStr"><is><t>Pen</t></is></c><c r="B1" t="s"><v>0</v></c>',
        ),
      },
    ],
    { texts: '<si><t>Pen</t></si>' },
  );

  test('AC-22: a workbook with a DOCTYPE is refused', async () => {
    const parts = withDoctype(PEN, 'xl/workbook.xml');
    expect(await openBytes(zipOf(parts))).toEqual({ problem: DAMAGED });
  });

  // Whether the rest of the file is read isn't in the spec, so both are fine here.
  test.each([
    ['a sheet', 'xl/worksheets/sheet1.xml', 'A1'],
    ['the shared texts', 'xl/sharedStrings.xml', 'B1'],
  ])(
    'AC-22: nothing is read from %s with a DOCTYPE',
    async (_, name, place) => {
      const { problem, book } = await openBytes(zipOf(withDoctype(PEN, name)));
      const read = problem ? undefined : cellAt(book.sheets[0], place)?.value;
      expect(['', undefined]).toContain(read);
    },
  );

  test('AC-22: nothing is read from a part with .. in its name', async () => {
    const other = partsOf([{ name: 'Evil', rows: oneRow(1, number('A1', 9)) }]);
    const book = await open({
      '../xl/workbook.xml': other['xl/workbook.xml'],
      'xl/../xl/worksheets/sheet1.xml': other['xl/worksheets/sheet1.xml'],
      ...PEN,
      '../../xl/worksheets/sheet1.xml': other['xl/worksheets/sheet1.xml'],
    });
    expect(book.sheets.map(({ name }) => name)).toEqual(['Prices']);
    expect(valueAt(book, 'A1')).toBe('Pen');
  });
});

describe('AC-11: a file that is only partly read', () => {
  const some = (length) =>
    Array.from(
      { length: Math.ceil(length / 1000) },
      (_, index) =>
        `<row>${'<c><v>1</v></c>'.repeat(Math.min(1000, length - index * 1000))}</row>`,
    ).join('');

  test('500,000 cells are all read, and empty ones do not count', async () => {
    const empty = `<row>${'<c s="1"/>'.repeat(10)}</row>`;
    const book = await openRows(some(500_000) + empty);
    expect(book.partly).toBeNull();
  }, 60_000);

  test('of 500,001 cells in one sheet, that sheet is cut', async () => {
    const book = await openRows(some(500_001));
    expect(book.partly).toEqual({
      cells: 500_000,
      sheet: 'Prices',
      isCut: true,
    });
  }, 60_000);

  test('the cells of all sheets count together', async () => {
    const book = await open(
      partsOf([
        { name: 'Prices', rows: some(300_000) },
        { name: 'Costs', rows: some(200_000) },
        { name: 'Late', rows: some(5) },
      ]),
    );
    expect(book.partly).toEqual({
      cells: 500_000,
      sheet: 'Costs',
      isCut: false,
    });
  }, 60_000);

  const long = (length, text) =>
    `<row><c><f t="shared" ref="A1:XFD1" si="0">${text}</f><v>1</v></c>${'<c><f t="shared" si="0"/><v>1</v></c>'.repeat(length - 1)}</row>`;
  test('a shared long formula in many cells stops at a number of letters', async () => {
    const text = `1${'+1'.repeat(7499)}`;
    const book = await openRows(long(4000, text));
    expect(book.partly).toBeNull();
    const cut = await openRows(long(4001, text));
    expect(cut.partly).toEqual({ cells: 4000, sheet: 'Prices', isCut: true });
    expect(cut.sheets[0].size).toBe(4000);
  });
  test('a file with a formula that Excel never makes is not read', async () => {
    const text = (length) => `"${'a'.repeat(length - 2)}"`;
    expect((await openRows(long(1, text(16_384)))).partly).toBeNull();
    const { problem } = await openBytes(
      zipOf(partsOf([{ name: 'Prices', rows: long(1, text(16_385)) }])),
    );
    expect(problem).toContain("can't be read");
  });

  const sheets = (length) =>
    partsOf(Array.from({ length }, (_, index) => ({ name: `S${index + 1}` })));

  test('200 sheets are all read, and of 201 the last one is not', async () => {
    const all = await open(sheets(200));
    expect(all.partly).toBeNull();
    expect(all.sheets).toHaveLength(200);
    const cut = await open(sheets(201));
    expect(cut.partly).toMatchObject({ sheet: 'S200', isCut: false });
    expect(cut.sheets.at(-1).name).toBe('S200');
  });
});

describe('what formula-checker found in real files', () => {
  test('a name of the workbook itself is no link, as Excel saves =Test.xlsx!Rate', async () => {
    const book = await openRows(
      oneRow(1, '<c r="A1"><f>[0]!Rate*2</f><v>4</v></c>'),
    );
    expect(formulaAt(book, 'A1')).toBe('=Rate*2');
    expect(found(book, 'link')).toEqual([]);
  });
  test('a number that is shown as a date or a time is one', async () => {
    const styles = `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="&quot;days&quot; 0.00"/><numFmt numFmtId="166" formatCode="[h]:mm"/></numFmts><cellStyleXfs count="1"><xf numFmtId="14"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="166"/></cellXfs></styleSheet>`;
    const book = await openRows(
      oneRow(
        1,
        [0, 1, 2, 3, 4]
          .map((nr) => `<c r="${'ABCDE'[nr]}1" s="${nr}"><v>5</v></c>`)
          .join(''),
      ),
      {
        extra: [['styles', 'styles', 'styles.xml']],
        more: { 'xl/styles.xml': styles },
      },
    );
    expect(
      ['A1', 'B1', 'C1', 'D1', 'E1'].map(
        (place) => cellAt(book.sheets[0], place).isDate,
      ),
    ).toEqual([false, true, true, false, true]);
  });
});

describe('AC-7: a sheet that no program should have written', () => {
  const fileOf = (rows, whole) => {
    const parts = partsOf([
      { name: 'A', rows: '' },
      { name: 'B', rows },
    ]);
    if (whole !== undefined) parts['xl/worksheets/sheet2.xml'] = whole;
    return zipOf(parts);
  };
  const cell = (row, place) =>
    `<row r="${row}"><c r="${place}"><f>B1*1.07</f><v>1</v></c></row>`;
  test.each([
    ['an empty part', fileOf('', '')],
    ['another text', fileOf('', 'hello')],
    ['another kind of page', fileOf('', '<html/>')],
    ['a row far under the last one', fileOf(cell(99999999, 'A99999999'))],
    ['row 1048577', fileOf(cell(1048577, 'A1048577'))],
    ['row -5', fileOf(cell(-5, 'A-5'))],
    ['row abc', fileOf(cell('abc', 'Aabc'))],
  ])('%s', async (_, bytes) => {
    expect((await openWorkbook(bytes)).problem).toBe(
      "This file can't be read. Open it in Excel and save it again.",
    );
  });
  test('the last row of a sheet is read', async () => {
    const { book } = await openWorkbook(fileOf(cell(1048576, 'A1048576')));
    expect(book.formulas).toBe(1);
  });
  test('AC-26: another word in the place of an error is never kept', async () => {
    const { book } = await openWorkbook(
      fileOf('<row r="1"><c r="A1" t="e"><v>Dana Qz</v></c></row>'),
    );
    expect(cellAt(book.sheets[1], 'A1').error).toBe('#UNKNOWN!');
  });
  test('a line break in a formula or a name is a space', async () => {
    const parts = partsOf([
      {
        name: 'a&#10;b',
        rows: '<row r="1"><c r="C1"><f>IF(A1&gt;0,\nA1*1.07,0)</f><v>1</v></c></row>',
      },
    ]);
    const { book } = await openWorkbook(zipOf(parts));
    expect(findIn(book).findings[0]).toMatchObject({
      sheet: 'a b',
      detail: '1.07 in =IF(A1>0, A1*1.07,0)',
    });
  });
});
