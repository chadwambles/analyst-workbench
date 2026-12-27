import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const analysisOf = (title, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  parts: rows.map((row, index) =>
    newRow(sheet, 'parts', `${title}-${index}`, row),
  ),
});
const csv = (...analyses) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { analyses, selectedId: null }));
// The parts without their ids, which an import makes new.
const partsOf = ({ parts }) => parts.map((part) => ({ ...part, id: '' }));
const HEADER =
  'gap analysis,row,part of the work,how it works now,how it should work,how you know,the gap,what to do,what closes it,who owns it,reason,found,missing,gap analysis number';

const DESK = analysisOf('Visitors at the front desk', [
  {
    area: 'Signing in',
    now: 'Visitors write their name in a book',
    wanted: 'The guard can see who is inside',
    source: 'Two mornings at the desk',
    gap: 'In a fire, nobody knows who is inside',
    plan: 'close',
    fix: 'Visitors sign in on a tablet, and the guard has the list',
    owner: 'Front desk',
  },
  {
    area: 'Badges',
    now: 'Visitors have no badge',
    wanted: 'Everyone can see who is a visitor',
    source: 'Two mornings at the desk',
    gap: "Staff can't tell visitors from new people",
    plan: 'leave',
    reason: 'Someone always walks with a visitor',
  },
]);
const SAME = {
  now: 'Visitors sign a book',
  wanted: 'The visitors should sign a book.',
};
const flagged = analysisOf('Shop', [
  { area: 'Desk', ...SAME, source: 'Ann', gap: 'Buy a booking app' },
  { area: 'Door', gap: 'We need an app', reason: 'Ann says so' },
  { area: 'Hall', ...SAME, source: 'Ann', plan: 'none' },
]);
const odd = analysisOf('Shop', [
  { area: '=1+1, "all"', now: '+3', wanted: '-5', source: '@home' },
  { area: "'quoted", gap: 'Le caf\u00e9 \u{1F680} | x', owner: '007' },
  { area: 'x'.repeat(80), now: 'y'.repeat(300), reason: '1.10' },
  { plan: 'none' },
  {},
]);
const empty = analysisOf('Empty', []);

describe('CSV', () => {
  test('AC-34: a row for each part, and one for a gap analysis without any', () => {
    expect(csv(DESK, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Visitors at the front desk,1,Signing in,Visitors write their name in a book,The guard can see who is inside,Two mornings at the desk,"In a fire, nobody knows who is inside",Close it,"Visitors sign in on a tablet, and the guard has the list",Front desk,,,,1',
      "Visitors at the front desk,2,Badges,Visitors have no badge,Everyone can see who is a visitor,Two mornings at the desk,Staff can't tell visitors from new people,Leave it,,,Someone always walks with a visitor,,,1",
      'Shop,1,Desk,Visitors sign a book,The visitors should sign a book.,Ann,Buy a booking app,,,,,"""Now"" and ""should"" say the same; Sounds like a solution: ""Buy""",Say how it works now,2',
      'Shop,2,Door,,,,We need an app,,,,Ann says so,"Sounds like a solution: ""need an app""",Say how it works now,2',
      'Shop,3,Hall,Visitors sign a book,The visitors should sign a book.,Ann,,There is no gap,,,,,Say how it works now,2',
      'Empty,,,,,,,,,,,,Add a part,3',
      '',
    ]);
  });

  test('AC-38: what goes out comes back, also with the same title', () => {
    const analyses = [DESK, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...analyses));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Visitors at the front desk', 'Ready'],
      ['Shop', 'Say how it works now'],
      ['Shop', 'Name every part'],
      ['Empty', 'Add a part'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      analyses.map(partsOf),
    );
    expect(found[0].detail).toBe('2 parts.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R15: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,Part of the work,Gap analysis\nSame,Ready,Desk,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say how it works now');
    expect(partsOf(found[0].value)).toEqual([
      newRow(sheet, 'parts', '', { area: 'Desk' }),
    ]);
  });

  test('R15: a row without text for a part is an empty gap analysis, or an empty part with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `gap analysis,row,found\nShop,${row},Same\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 parts.',
      status: 'Add a part',
    });
    expect(read('1')).toMatchObject({
      detail: '1 part.',
      status: 'Name every part',
    });
  });

  test.each([
    ['Close it', 'close'],
    ['CLOSE IT', 'close'],
    ['close', 'close'],
    [' Close ', 'close'],
    ['leave it', 'leave'],
    ['Leave', 'leave'],
    ['there is NO gap', 'none'],
    ['None', 'none'],
    ['No gap', 'none'],
    ['', ''],
  ])('R15: %j under "what to do" is read as "%s"', (typed, value) => {
    const { found } = fromCsv(
      sheet,
      `gap analysis,row,what to do\nShop,1,${typed}\n`,
    );
    expect(found[0].value.parts[0].plan).toBe(value);
  });

  test.each(['fix', 'no', 'closed'])(
    'R15: "%s" is a problem, with what it can be',
    (typed) => {
      expect(
        fromCsv(
          sheet,
          `gap analysis,what to do\nShop,Close it\nShop,${typed}\n`,
        ).found,
      ).toEqual([
        {
          title: 'Shop',
          problem: `Row 3: "${typed}" is not known for "What to do". It can be "Close it", "Leave it" or "There is no gap".`,
        },
      ]);
    },
  );

  test.each([
    ['part of the work', 'Part of the work', 80],
    ['how it works now', 'How it works now', 300],
    ['how it should work', 'How it should work', 300],
    ['how you know', 'How you know', 80],
    ['the gap', 'The gap', 200],
    ['what closes it', 'What closes it', 200],
    ['who owns it', 'Who owns it', 80],
    ['reason', 'Reason', 200],
  ])('R15: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `gap analysis,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R15: 100 parts fit, and 101 do not', () => {
    const read = (number) =>
      fromCsv(
        sheet,
        `gap analysis,part of the work\n${'Shop,One\n'.repeat(number)}`,
      ).found[0];
    expect(read(100).value.parts).toHaveLength(100);
    expect(read(101)).toEqual({
      title: 'Shop',
      problem: 'There are 101 parts. The limit is 100.',
    });
  });
});

describe('Markdown', () => {
  test('AC-33, AC-39: is the layout of the spec, and comes back', () => {
    const text = `## Visitors at the front desk

| Part of the work | How it works now | How it should work | How you know | The gap | What to do | What closes it | Who owns it | Reason | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Signing in | Visitors write their name in a book | The guard can see who is inside | Two mornings at the desk | In a fire, nobody knows who is inside | Close it | Visitors sign in on a tablet, and the guard has the list | Front desk |  |  |
| Badges | Visitors have no badge | Everyone can see who is a visitor | Two mornings at the desk | Staff can't tell visitors from new people | Leave it |  |  | Someone always walks with a visitor |  |
`;
    expect(toMarkdown(sheet, DESK)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(DESK));
  });

  test('an empty gap analysis says "No parts yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo parts yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a part',
    });
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged).split('\n').slice(4, 7)).toEqual([
      '| Desk | Visitors sign a book | The visitors should sign a book. | Ann | Buy a booking app |  |  |  |  | "Now" and "should" say the same; Sounds like a solution: "Buy" |',
      '| Door |  |  |  | We need an app |  |  |  | Ann says so | Sounds like a solution: "need an app" |',
      '| Hall | Visitors sign a book | The visitors should sign a book. | Ann |  | There is no gap |  |  |  |  |',
    ]);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished gap analysis', flagged],
  ])('AC-39: %s comes back as it was', (_, analysis) => {
    const { found } = fromText(sheet, toMarkdown(sheet, analysis));
    expect(partsOf(found[0].value)).toEqual(partsOf(analysis));
  });
});

describe('R13: adding several at once', () => {
  // DESK has 2 parts already.
  const add = (text) => {
    let count = 0;
    return addSeveral(sheet, DESK, 'parts', text, () => `new${(count += 1)}`);
  };
  const added = (text) => add(text).item.parts.slice(2);
  const namesIn = (text) => added(text).map(({ area }) => area);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'Mail\tIt lies on the desk\tPeople get it the same day\tAnn told me\tLetters get lost\tclose\tA box for each team\tMail room\tNone yet\nOnly this\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        area: 'Mail',
        now: 'It lies on the desk',
        wanted: 'People get it the same day',
        source: 'Ann told me',
        gap: 'Letters get lost',
        plan: 'close',
        fix: 'A box for each team',
        owner: 'Mail room',
        reason: 'None yet',
      },
      newRow(sheet, 'parts', 'new2', { area: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(namesIn(text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const text = 'part of the work\tHOW it works now\nOne\n';
    expect(namesIn(text)).toEqual(['One']);
    expect(add(text).message).toBe(
      'Added 1 part. The line with the headings was left out.',
    );
    expect(namesIn('Part of the work\nOne\n')).toEqual([
      'Part of the work',
      'One',
    ]);
  });

  test.each([
    [
      'a name that is too long',
      `Good\n${'x'.repeat(81)}`,
      'Line 2: "Part of the work" is 81 characters. The limit is 80. Nothing was added.',
    ],
    [
      'another word for what to do',
      'Good\nOne\t\t\t\t\tfix',
      'Line 2: "fix" is not known for "What to do". It can be "Close it", "Leave it" or "There is no gap". Nothing was added.',
    ],
    [
      'a tenth cell',
      `Good\nOne${'\t'.repeat(9)}more`,
      'Line 2: There are more than 9 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 100 parts fit, and one more does not', () => {
    // 2 are there already: 2 + 98 = 100.
    expect(add('Some\n'.repeat(98)).item.parts).toHaveLength(100);
    expect(add('Some\n'.repeat(99))).toEqual({
      problem:
        'That would make 101 parts. The limit is 100. Nothing was added.',
    });
  });
});
