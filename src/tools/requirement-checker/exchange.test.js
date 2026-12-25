import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const listOf = (title, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  requirements: rows.map((row, index) =>
    newRow(sheet, 'requirements', `${title}-${index}`, row),
  ),
});
const csv = (...lists) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { lists, selectedId: null }));
const partsOf = (list) =>
  list.requirements.map(({ text, ref, keep }) => ({ text, ref, keep }));
const HEADER =
  'list,row,requirement,reference,why it can stay,found,missing,list number';

const shop = listOf('Shop', [
  { text: 'It must pack and send it fast', ref: 'REQ-1' },
  { text: 'The till must be easy', keep: 'The law uses this word' },
  { text: 'The shop must close at 6' },
]);
const odd = listOf('Shop', [
  { text: '=1+1' },
  { text: '+3, "all"', ref: '1.10' },
  { text: '-5', keep: '@home' },
  { text: 'Le café \u{1F680} | x' },
  { text: '' },
]);

describe('CSV', () => {
  test('AC-41: says what was found, also with a reason', () => {
    expect(csv(shop, listOf('Empty', [])).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Shop,1,It must pack and send it fast,REQ-1,,"No actor; Two needs: ""and send""; Vague: ""fast""",Say who does it,1',
      'Shop,2,The till must be easy,,The law uses this word,"Vague: ""easy""",Say who does it,1',
      'Shop,3,The shop must close at 6,,,,Say who does it,1',
      'Empty,,,,,,Add a requirement,2',
      '',
    ]);
  });

  test('what goes out comes back, also with the same title', () => {
    const { found, unused, unnamed } = fromCsv(sheet, csv(shop, odd));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Shop', 'Say who does it'],
      ['Shop', 'Write every requirement'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual([
      partsOf(shop),
      partsOf(odd),
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('AC-41: "found" and "missing" are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Requirement,List,missing\nVague,The shop must close at 6,Shop,Add a number\n',
    );
    expect(unused).toEqual([]);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ status: 'Ready', ready: true });
    expect(partsOf(found[0].value)).toEqual([
      { text: 'The shop must close at 6', ref: '', keep: '' },
    ]);
  });

  test('a row with only "found" gives an empty list', () => {
    const { found } = fromCsv(sheet, 'list,found\nShop,Vague\n');
    expect(found[0]).toMatchObject({
      title: 'Shop',
      detail: '0 requirements.',
      status: 'Add a requirement',
    });
  });

  test.each([
    ['requirement', 'Requirement', 500],
    ['reference', 'Reference', 40],
    ['why it can stay', 'Why it can stay', 240],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `list,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('200 requirements fit, and 201 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `list,requirement\n${'Shop,One\n'.repeat(number)}`)
        .found[0];
    expect(read(200).value.requirements).toHaveLength(200);
    expect(read(201)).toEqual({
      title: 'Shop',
      problem: 'There are 201 requirements. The limit is 200.',
    });
  });
});

describe('Markdown', () => {
  test('AC-41: is the layout of the spec, with what was found', () => {
    const list = listOf('Online store, first release', [
      { text: 'The store must show the total within 2 seconds', ref: 'REQ-1' },
      {
        text: 'The store must keep personal data securely',
        ref: 'REQ-2',
        keep: 'The security team has a standard for this',
      },
    ]);
    const text = `## Online store, first release

| Requirement | Reference | Why it can stay | Found |
| --- | --- | --- | --- |
| The store must show the total within 2 seconds | REQ-1 |  |  |
| The store must keep personal data securely | REQ-2 | The security team has a standard for this | Vague: "securely" |
`;
    expect(toMarkdown(sheet, list)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(list));
  });

  test('an empty list says so, and comes back', () => {
    const text = toMarkdown(sheet, listOf('Shop', []));
    expect(text).toBe('## Shop\n\nNo requirements yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Shop',
      status: 'Add a requirement',
    });
  });

  test('odd text comes back as it was', () => {
    const { found } = fromText(sheet, toMarkdown(sheet, odd));
    expect(partsOf(found[0].value)).toEqual(partsOf(odd));
  });

  test('AC-41: "Found" is skipped, whatever it says', () => {
    const { found } = fromText(
      sheet,
      '## Shop\n\n| Found | Requirement |\n| --- | --- |\n| Vague | The shop must close at 6 |\n',
    );
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual([
      { text: 'The shop must close at 6', ref: '', keep: '' },
    ]);
  });
});
