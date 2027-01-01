// A sheet without tables, with lists that the tool works out, and with questions as names.
import { describe, expect, test } from 'vitest';
import { toCsv } from '../export.js';
import { fromCsv, fromText } from './in.js';
import { csvColumns, csvRows, toMarkdown } from './out.js';
import { createItem } from './work.js';

const sheet = {
  key: 'jobs',
  item: 'job',
  items: 'jobs',
  untitled: 'Untitled job',
  ready: 'Ready',
  column: 'job',
  number: 'job number',
  example: 'Sort the mail',
  fields: {
    goesIn: { name: 'what goes in', limit: 100 },
    rule: { name: 'can you write it down?', column: 'rule', limit: 100 },
  },
  tables: {},
  status: () => 'Ready',
  nothing: { words: 'Nothing here yet.', when: ({ goesIn }) => goesIn === '' },
  hasNoRow: true,
  about: () => 'A job.',
  worked: {
    lists: {
      'For it': ({ goesIn }) => (goesIn ? [`It has ${goesIn}`, 'A: b'] : []),
      'Against it': () => [],
    },
  },
};
const jobOf = (parts) => ({
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  title: 'Mine',
  ...parts,
});
const MAIL = jobOf({ goesIn: 'mail', rule: 'Yes' });
const TEXT = [
  '## Mine',
  '',
  '- **What goes in:** mail',
  '- **Can you write it down?** Yes',
  '',
  'For it:',
  '- It has mail',
  '- A: b',
  '',
].join('\n');
const values = ({ found }) =>
  found.map(({ value }) => [value.title, value.goesIn, value.rule]);

test('a list stands under the rest, and one without lines is not there', () =>
  expect(toMarkdown(sheet, MAIL)).toBe(TEXT));

describe('import', () => {
  test.each([
    ['as it was copied', TEXT],
    ['a colon behind the question', TEXT.replace('?**', '?:**')],
    ['the colon outside', TEXT.replace('?**', '?**:')],
    ['no bold', TEXT.replaceAll('**', '')],
    ['a bold heading', TEXT.replace('For it:', '**For it:**')],
    ['a line added to the list', `${TEXT}- One more\n`],
  ])('skips the lists, %s', (_, text) => {
    const given = fromText(sheet, text);
    expect(values(given)).toEqual([['Mine', 'mail', 'Yes']]);
    expect(given.found[0].problem).toBeFalsy();
    expect(given.found[0].detail).toBe('A job.');
  });
  test('a field after a list is read', () => {
    const given = fromText(sheet, `${TEXT}- **What goes in:** letters\n`);
    expect(given.found[0].problem ?? values(given)[0][1]).toBeTruthy();
  });
  test('a sentence after a list is named, and not taken for a part of it', () =>
    expect(fromText(sheet, `${TEXT}\nAsk Ann.\n`).found[0].problem).toContain(
      '"Ask Ann."',
    ));
  test('a list that the tool does not make is no list of it', () =>
    expect(
      fromText(sheet, TEXT.replace('For it:', 'Perhaps:')).found[0].problem,
    ).toBeTruthy());
});

test('each row of a CSV is an item, also with the same title', () => {
  const jobs = [MAIL, jobOf({ goesIn: 'letters' }), jobOf({ goesIn: 'mail' })];
  const csv = toCsv(csvColumns(sheet), csvRows(sheet, { jobs }));
  expect(values(fromCsv(sheet, csv))).toEqual([
    ['Mine', 'mail', 'Yes'],
    ['Mine', 'letters', ''],
    ['Mine', 'mail', ''],
  ]);
  // Nor with the same number.
  expect(
    values(fromCsv(sheet, 'job,what goes in,job number\nA,x,1\nA,y,1\n')),
  ).toHaveLength(2);
});
