import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import {
  backupName,
  csvRows,
  readBackup,
  restoreQuestion,
  toBackup,
  toMarkdown,
  toSharedMap,
} from './exports.js';
import { createMap, CSV_COLUMNS, newPerson } from './logic.js';

const mapOf = (people, parts) => ({
  ...createMap('m1', 'now'),
  title: 'New rota',
  people: people.map((person, index) => newPerson(`p${index}`, person)),
  ...parts,
});
const LEAD = {
  name: 'Head of reception',
  influence: 'high',
  interest: 'high',
  belief: 'It will slow the team down',
  test: 'Watch two morning shifts',
  result: 'held',
  found: 'Four minutes longer!',
};
const PRESS = { name: 'Local press', influence: 'low', interest: 'low' };
const FULL = mapOf([
  PRESS,
  { name: '', influence: 'high' },
  { ...LEAD, name: 'Head of finance', interest: 'low', result: '', found: '' },
  LEAD,
]);

describe('Copy as Markdown', () => {
  test('has everyone with what is filled in, then the groups', () => {
    expect(toMarkdown(FULL)).toBe(`## New rota

- **Local press.** Influence: Low. Interest: Low.
- **(no name yet).** Influence: High.
- **Head of finance.** Influence: High. Interest: Low. Belief: It will slow the team down. Test: Watch two morning shifts.
- **Head of reception.** Influence: High. Interest: High. Belief: It will slow the team down. Test: Watch two morning shifts. Result: Held up. Found: Four minutes longer!

| Group | Person |
|---|---|
| Manage closely | Head of reception |
| Keep satisfied | Head of finance |
| Monitor | Local press |
| Not placed yet | Person 2 |
`);
  });

  test('has the reason whenever there is one, also when it is hidden', () => {
    const map = mapOf([PRESS], { nobodyReason: 'Only the team sees it' });
    expect(toMarkdown(map)).toContain(
      '\n\nWhy nobody to keep informed: Only the team sees it.\n\n- **',
    );
  });

  test('without people it says so', () => {
    expect(toMarkdown(mapOf([]))).toBe('## New rota\n\nNo people yet.\n');
  });

  test('marks what a visitor typed that looks like the layout', () => {
    const text = toMarkdown(
      mapOf([{ name: 'a|b', belief: 'Test: this.', found: '(no name yet)' }]),
    );
    expect(text).toContain('- **a|b.** Belief: Test\\: this\\..');
    expect(text).toContain('| Not placed yet | a\\|b |');
  });
});

describe('Copy the map', () => {
  test('has the groups in order, and nothing that is believed', () => {
    const text = toSharedMap({ ...FULL, nobodyReason: 'Only the team' });
    expect(text.split('\n')).toEqual([
      'Group\tPerson\tWhat to do',
      'Manage closely\tHead of reception\tDecide with them, and talk often.',
      'Keep satisfied\tHead of finance\tKeep it short, and ask before anything that touches them.',
      'Monitor\tLocal press\tCheck now and then if anything has changed.',
      'Not placed yet\tPerson 2\t',
    ]);
  });

  test('text that a spreadsheet would run or change is protected', () => {
    const text = toSharedMap(mapOf([{ name: '=1+1' }, { name: 'mar2' }]));
    expect(text).toContain("\t'=1+1\t");
    expect(text).toContain("\t'mar2\t");
  });
});

describe('Download CSV', () => {
  const row = (values) => toCsv(CSV_COLUMNS, [values]).split('\r\n')[1];

  test('has everything about each person, and what is missing', () => {
    const rows = csvRows({ maps: [FULL] });
    expect(rows.map(row)).toEqual([
      'New rota,Local press,Low,Low,,,Not tested yet,,,Monitor,None,1',
      'New rota,(no name yet),High,,,,Not tested yet,,,Not placed yet,No name. No interest. No belief.,1',
      'New rota,Head of finance,High,Low,It will slow the team down,Watch two morning shifts,Not tested yet,,,Keep satisfied,None,1',
      'New rota,Head of reception,High,High,It will slow the team down,Watch two morning shifts,Held up,Four minutes longer!,,Manage closely,None,1',
    ]);
  });

  test('a map without people has a row of its own', () => {
    const empty = mapOf([], { nobodyReason: 'Why' });
    expect(csvRows({ maps: [FULL, empty] }).at(-1)).toEqual({
      map: 'New rota',
      'why nobody to keep informed': 'Why',
      'map number': 2,
      missing: 'No people yet.',
    });
  });

  test('what Excel would change is protected', () => {
    const [values] = csvRows({
      maps: [mapOf([{ name: 'mar2', found: 'DEC-1', belief: '=1+1' }])],
    });
    expect(row(values)).toContain(",'mar2,,,'=1+1,,Not tested yet,'DEC-1,");
  });
});

describe('Backup', () => {
  test('comes back as it was, and nothing else does', () => {
    const good = { maps: [FULL], selectedId: 'm1' };
    expect(readBackup(toBackup(good))).toEqual(good);
    // Two with the same id.
    expect(readBackup(toBackup({ ...good, maps: [FULL, FULL] }))).toBeNull();
    expect(readBackup('{"tables":[]}')).toBeNull();
    expect(readBackup('not json')).toBeNull();
  });

  test('says what it is about', () => {
    expect(backupName(new Date(2026, 0, 5))).toBe(
      'maps-backup-2026-01-05.json',
    );
    expect(restoreQuestion(1, 3)).toBe(
      'Replace your map with the 3 in this backup?',
    );
    expect(restoreQuestion(2, 1)).toBe(
      'Replace your 2 maps with the one in this backup?',
    );
  });
});

test.each([
  [{ name: 'A' }, '- **A.**'],
  [{ name: '  A  ' }, '- **A.**'],
  [{ name: 'one  \n  two' }, '- **one two.**'],
  [{ name: 'one\ntwo' }, '- **one two.**'],
  [{ name: 'a # b - c' }, '- **a # b - c.**'],
  [{ name: 'a  *b*' }, '- **a  \\*b\\*.**'],
  [{ name: '(No name yet)' }, '- **\\(No name yet).**'],
  [{ name: 'A', belief: 'Why? No' }, '- **A.** Belief: Why? No.'],
  [{ name: 'A', belief: 'Why?' }, '- **A.** Belief: Why?'],
])('%#. %j is written as one line of Markdown', (person, line) => {
  expect(toMarkdown(mapOf([person])).split('\n')[2]).toBe(line);
});
