import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import {
  backupName,
  csvRows,
  readBackup,
  restoreQuestion,
  toBackup,
  toMarkdown,
  toRankedList,
} from './exports.js';
import { createRanking, CSV_COLUMNS, newOption } from './logic.js';

const rankingOf = (method, options, parts) => ({
  ...createRanking('r1', 'now', method),
  title: 'Ideas',
  options: options.map((option, index) => newOption(`o${index}`, option)),
  ...parts,
});
const RICE = rankingOf(
  'rice',
  [
    {
      name: 'Search',
      reach: '100',
      impact: '0.5',
      confidence: '50',
      effort: '1.5',
      why: 'Why not?',
    },
    {
      name: 'Dark mode',
      reach: '1200',
      impact: '2',
      confidence: '80',
      effort: '3',
      why: 'Asked for',
    },
    { name: '', reach: '5' },
  ],
  { reachUnit: 'customers per quarter' },
);
const MOSCOW = rankingOf(
  'moscow',
  [
    { name: 'A', group: 'wont', why: 'Later' },
    { name: 'B', group: 'must', work: '8', why: 'The law' },
    { name: 'C', group: 'should', work: '2' },
  ],
  { mustReason: 'The law asks for it' },
);

describe('Copy as Markdown', () => {
  test('RICE', () => {
    expect(toMarkdown(RICE)).toBe(`## Ideas

Method: RICE. Reach counts: customers per quarter.

- **Search.** Reach: 100. Impact: 0.5. Confidence: 50%. Effort: 1.5. Why: Why not?
- **Dark mode.** Reach: 1200. Impact: 2. Confidence: 80%. Effort: 3. Why: Asked for.
- **(no name yet).** Reach: 5.

| Rank | Option | Score | How |
|---|---|---|---|
| 1 | Dark mode | 640.0 | 1200 x 2 x 80% / 3 |
| 2 | Search | 16.7 | 100 x 0.5 x 50% / 1.5 |
|  | Option 3 |  | Impact, confidence and effort are missing |
`);
  });

  test('WSJF, without what is about RICE', () => {
    const ranking = rankingOf(
      'wsjf',
      [
        {
          name: 'A',
          value: '8',
          urgency: '5',
          risk: '1',
          size: '3',
          reach: '9',
        },
      ],
      { reachUnit: 'customers' },
    );
    expect(toMarkdown(ranking)).toBe(`## Ideas

Method: WSJF.

- **A.** Value: 8. Urgency: 5. Risk: 1. Job size: 3.

| Rank | Option | Score | How |
|---|---|---|---|
| 1 | A | 4.7 | (8 + 5 + 1) / 3 |
`);
  });

  test('MoSCoW, with why the Musts are over 60%', () => {
    expect(toMarkdown(MOSCOW)).toBe(`## Ideas

Method: MoSCoW. Why more than 60%: The law asks for it.

- **A.** Group: Won't this time. Why: Later.
- **B.** Group: Must. Effort: 8. Why: The law.
- **C.** Group: Should. Effort: 2.

| Group | Option | Effort | Share |
|---|---|---|---|
| Must | B | 8 | 80% |
| Should | C | 2 | 20% |
| Won't this time | A |  |  |
`);
  });

  test('without options there is only the method', () => {
    expect(toMarkdown(rankingOf('rice', []))).toBe(
      '## Ideas\n\nMethod: RICE.\n',
    );
  });

  test('marks what a visitor typed that looks like the layout', () => {
    const text = toMarkdown(
      rankingOf('rice', [{ name: 'a|b', why: 'Effort: big.' }]),
    );
    expect(text).toContain('- **a|b.** Why: Effort\\: big\\..');
    expect(text).toContain('| a\\|b |');
  });
});

describe('Copy ranked list', () => {
  test('has the order and the reasons, with numbers as numbers', () => {
    expect(toRankedList(RICE).split('\n')).toEqual([
      'Rank\tOption\tScore\tHow\tWhy',
      '1\tDark mode\t640.0\t1200 x 2 x 80% / 3\tAsked for',
      '2\tSearch\t16.7\t100 x 0.5 x 50% / 1.5\tWhy not?',
      '\tOption 3\t\tImpact, confidence and effort are missing\t',
    ]);
    expect(toRankedList(MOSCOW).split('\n')).toEqual([
      'Group\tOption\tEffort\tShare\tWhy',
      'Must\tB\t8\t80%\tThe law',
      'Should\tC\t2\t20%\t',
      "Won't this time\tA\t\t\tLater",
    ]);
  });

  test('a score just above 0 is still a number', () => {
    const tiny = { name: 'A', reach: '0.01', impact: '0.25', confidence: '50' };
    const ranking = rankingOf('rice', [{ ...tiny, effort: '1' }]);
    expect(toRankedList(ranking)).toContain('\t0.00125\t');
  });

  test('a sum that starts with a minus is text', () => {
    const zero = { name: 'A', reach: '-0', impact: '1', confidence: '50' };
    const ranking = rankingOf('rice', [{ ...zero, effort: '1' }]);
    expect(toRankedList(ranking)).toContain("\t'-0 x 1");
  });

  test('text that a spreadsheet would run or change is protected', () => {
    const ranking = rankingOf('moscow', [
      { name: '=1+1', group: 'must', work: '1/2', why: 'DEC-1' },
    ]);
    expect(toRankedList(ranking).split('\n')[1]).toBe(
      "Must\t'=1+1\t'1/2\t\t'DEC-1",
    );
  });
});

describe('Download CSV', () => {
  const rows = (...rankings) => csvRows({ rankings });
  const row = (values) => toCsv(CSV_COLUMNS, [values]).split('\r\n')[1];

  test('has every score, the rank and what is missing', () => {
    const [search, , empty] = rows(RICE);
    expect(row(search)).toBe(
      'Ideas,RICE,customers per quarter,Search,100,0.5,50%,1.5,,,,,,,,Why not?,2,16.666667,None,1',
    );
    expect(row(empty)).toContain(',(no name yet),5,');
    expect(empty).toMatchObject({
      option: '(no name yet)',
      rank: '',
      score: '',
      missing: 'No name. No impact. No confidence. No effort. No reason.',
    });
  });

  test('keeps the scores of the other methods', () => {
    const both = rankingOf('moscow', [
      { name: 'A', effort: '3', work: '15', size: '8', group: 'wont' },
    ]);
    expect(rows(both)[0]).toMatchObject({
      effort: '3',
      'moscow effort': '15',
      'job size': '8',
      group: "Won't this time",
      rank: '',
      score: '',
      missing: 'Add another option. Everything is left out. No reason.',
    });
  });

  test('a ranking without options has a row of its own', () => {
    expect(rows(RICE, rankingOf('wsjf', [])).at(-1)).toEqual({
      ranking: 'Ideas',
      method: 'WSJF',
      'reach counts': '',
      'why more than 60%': '',
      'ranking number': 2,
      missing: 'No options yet.',
    });
  });

  test('only a number that can not be used is protected from Excel', () => {
    const effort = (text) =>
      row(rows(rankingOf('rice', [{ effort: text }]))[0]).split(',')[7];
    expect(effort('1.5')).toBe('1.5');
    expect(effort('0.50')).toBe('0.50');
    expect(effort('1/2')).toBe("'1/2");
    expect(effort('-1')).toBe("'-1");
    expect(row(rows(rankingOf('rice', [{ reach: '1,000' }]))[0])).toContain(
      `"'1,000"`,
    );
  });
});

describe('Backup', () => {
  const data = { rankings: [RICE, MOSCOW], selectedId: 'r1' };

  test('comes back as it was, and nothing else does', () => {
    expect(readBackup(toBackup(data))).toBeNull(); // Two with the same id.
    const good = { rankings: [RICE], selectedId: 'r1' };
    expect(readBackup(toBackup(good))).toEqual(good);
    expect(readBackup('{"tables":[]}')).toBeNull();
    expect(readBackup('not json')).toBeNull();
  });

  test('says what it is about', () => {
    expect(backupName(new Date(2026, 0, 5))).toBe(
      'rankings-backup-2026-01-05.json',
    );
    expect(restoreQuestion(1, 3)).toBe(
      'Replace your ranking with the 3 in this backup?',
    );
    expect(restoreQuestion(2, 1)).toBe(
      'Replace your 2 rankings with the one in this backup?',
    );
  });
});

describe('Text that is hard to write as Markdown', () => {
  const line = (parts) => toMarkdown(rankingOf('rice', [parts])).split('\n')[4];

  test.each([
    [{ name: 'A' }, '- **A.**'],
    [{ name: '  A  ' }, '- **A.**'],
    [{ name: 'one  \n  two' }, '- **one two.**'],
    [{ name: 'one\ntwo' }, '- **one two.**'],
    [{ name: 'a # b - c' }, '- **a # b - c.**'],
    [{ name: 'a  *b*' }, '- **a  \\*b\\*.**'],
    [{ name: '(no name yet)' }, '- **\\(no name yet).**'],
    [{ name: '(No name yet)' }, '- **\\(No name yet).**'],
    [{ name: 'A', why: 'Why? Asked for' }, '- **A.** Why: Why? Asked for.'],
    [{ name: 'A', why: 'Now!' }, '- **A.** Why: Now!'],
  ])('%#. %j', (parts, words) => {
    expect(line(parts)).toBe(words);
  });
});

test('a name that Excel would change is protected in the CSV', () => {
  const names = ['mar2', 'true', 'Dark mode', ''].map((name) => ({ name }));
  const lines = toCsv(
    CSV_COLUMNS,
    csvRows({ rankings: [rankingOf('rice', names)] }),
  ).split('\r\n');
  expect(lines.slice(1, 5).map((text) => text.split(',')[3])).toEqual([
    "'mar2",
    "'true",
    'Dark mode',
    '(no name yet)',
  ]);
});
