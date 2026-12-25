import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const logOf = (title, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  risks: rows.map((row, index) =>
    newRow(sheet, 'risks', `${title}-${index}`, row),
  ),
});
const csv = (...logs) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { logs, selectedId: null }));
// The risks without their ids, which an import makes new.
const partsOf = ({ risks }) => risks.map((risk) => ({ ...risk, id: '' }));
const HEADER =
  'log,row,because,this could happen,and then,chance,impact,sign to watch for,owner,next step,keep it because,level,found,missing,log number';

const MOVE = logOf('Move to the new invoice system', [
  {
    cause: 'Only one person knows the old system',
    event: "They leave before we've switched over",
    effect: 'Nobody can fix the invoices in June',
    chance: 'medium',
    impact: 'high',
    trigger: 'They stop planning past May',
    owner: 'Finance lead',
    next: 'Spend two days in March writing it all down',
  },
  {
    cause: 'The new system reads dates differently',
    event: 'Some invoices go out with the wrong date',
    effect: 'Customers pay late',
    chance: 'low',
    impact: 'medium',
    trigger: 'A test invoice shows the wrong date',
    owner: 'Tester',
  },
]);
const flagged = logOf('Shop', [
  { event: 'The supplier has already stopped', chance: 'high', impact: 'low' },
  { event: 'There could be problems', keep: 'The board says so' },
]);
const odd = logOf('Shop', [
  { cause: '=1+1, "all"', event: '+3', effect: '-5', trigger: '@home' },
  { cause: "'quoted", event: 'Le caf\u00e9 \u{1F680} | x', owner: '007' },
  { cause: 'x'.repeat(200), owner: 'y'.repeat(80), keep: '1.10' },
  { chance: 'high' },
  {},
]);
const empty = logOf('Empty', []);

describe('CSV', () => {
  test('AC-35: a row for each risk, and one for a log without any', () => {
    expect(csv(MOVE, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      "Move to the new invoice system,1,Only one person knows the old system,They leave before we've switched over,Nobody can fix the invoices in June,Medium,High,They stop planning past May,Finance lead,Spend two days in March writing it all down,,High,,,1",
      'Move to the new invoice system,2,The new system reads dates differently,Some invoices go out with the wrong date,Customers pay late,Low,Medium,A test invoice shows the wrong date,Tester,,,Low,,,1',
      'Shop,1,,The supplier has already stopped,,High,Low,,,,,Medium,"Already happened: ""already""",Take out the issue,2',
      'Shop,2,,There could be problems,,,,,,,The board says so,,"Too vague: ""problems""",Take out the issue,2',
      'Empty,,,,,,,,,,,,,Add a risk,3',
      '',
    ]);
  });

  test('AC-39: what goes out comes back, also with the same title', () => {
    const logs = [MOVE, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...logs));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Move to the new invoice system', 'Ready'],
      ['Shop', 'Take out the issue'],
      ['Shop', 'Say what could happen'],
      ['Empty', 'Add a risk'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(logs.map(partsOf));
    expect(found[0].detail).toBe('2 risks.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R16: level, found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'LEVEL,Found,missing,This could happen,Log\nHigh,Vague,Ready,They leave,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Name the cause');
    expect(partsOf(found[0].value)).toEqual([
      newRow(sheet, 'risks', '', { event: 'They leave' }),
    ]);
  });

  test('R16: a row without text for a risk is an empty log, or an empty risk with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `log,row,level\nShop,${row},High\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 risks.',
      status: 'Add a risk',
    });
    expect(read('1')).toMatchObject({
      detail: '1 risk.',
      status: 'Say what could happen',
    });
  });

  test.each([
    ['Low', 'low'],
    ['MEDIUM', 'medium'],
    ['high', 'high'],
    ['med', 'medium'],
    ['MED', 'medium'],
    [' High ', 'high'],
    ['', ''],
  ])('R16: %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(
      sheet,
      `log,row,chance,impact\nShop,1,${typed},${typed}\n`,
    );
    expect(found[0].value.risks[0]).toMatchObject({
      chance: value,
      impact: value,
    });
  });

  test.each([
    ['chance', 'Chance', 'severe'],
    ['impact', 'Impact', '3'],
  ])(
    'R16: another %s is a problem, with what it can be',
    (column, name, typed) => {
      expect(
        fromCsv(sheet, `log,${column}\nShop,Low\nShop,${typed}\n`).found,
      ).toEqual([
        {
          title: 'Shop',
          problem: `Row 3: "${typed}" is not known for "${name}". It can be "Low", "Medium" or "High".`,
        },
      ]);
    },
  );

  test.each([
    ['because', 'Because', 200],
    ['this could happen', 'This could happen', 200],
    ['and then', 'And then', 200],
    ['sign to watch for', 'Sign to watch for', 200],
    ['owner', 'Owner', 80],
    ['next step', 'Next step', 200],
    ['keep it because', 'Keep it because', 200],
  ])('R16: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `log,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R16: 100 risks fit, and 101 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `log,because\n${'Shop,One\n'.repeat(number)}`).found[0];
    expect(read(100).value.risks).toHaveLength(100);
    expect(read(101)).toEqual({
      title: 'Shop',
      problem: 'There are 101 risks. The limit is 100.',
    });
  });
});

describe('Markdown', () => {
  test('AC-34, AC-40: is the layout of the spec, and comes back', () => {
    const text = `## Move to the new invoice system

| Because | This could happen | And then | Chance | Impact | Sign to watch for | Owner | Next step | Keep it because | Level | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Only one person knows the old system | They leave before we've switched over | Nobody can fix the invoices in June | Medium | High | They stop planning past May | Finance lead | Spend two days in March writing it all down |  | High |  |
| The new system reads dates differently | Some invoices go out with the wrong date | Customers pay late | Low | Medium | A test invoice shows the wrong date | Tester |  |  | Low |  |
`;
    expect(toMarkdown(sheet, MOVE)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(MOVE));
  });

  test('an empty log says "No risks yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo risks yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a risk',
    });
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged).split('\n').slice(4, 6)).toEqual([
      '|  | The supplier has already stopped |  | High | Low |  |  |  |  | Medium | Already happened: "already" |',
      '|  | There could be problems |  |  |  |  |  |  | The board says so |  | Too vague: "problems" |',
    ]);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished log', flagged],
  ])('AC-40: %s comes back as it was', (_, log) => {
    const { found } = fromText(sheet, toMarkdown(sheet, log));
    expect(partsOf(found[0].value)).toEqual(partsOf(log));
  });
});

describe('R14: adding several at once', () => {
  // MOVE has 2 risks already.
  const add = (text) => {
    let count = 0;
    return addSeveral(sheet, MOVE, 'risks', text, () => `new${(count += 1)}`);
  };
  const added = (text) => add(text).item.risks.slice(2);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'The road is old\tIt floods\tNo bread\tlow\tMED\tRain\tBaker\tCall them\tWe know\nOnly this\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        cause: 'The road is old',
        event: 'It floods',
        effect: 'No bread',
        chance: 'low',
        impact: 'medium',
        trigger: 'Rain',
        owner: 'Baker',
        next: 'Call them',
        keep: 'We know',
      },
      newRow(sheet, 'risks', 'new2', { cause: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map(({ cause }) => cause)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('because\tTHIS could happen\nOne\n');
    expect(item.risks.slice(2).map(({ cause }) => cause)).toEqual(['One']);
    expect(message).toBe(
      'Added 1 risk. The line with the headings was left out.',
    );
    expect(added('Because\nOne\n').map(({ cause }) => cause)).toEqual([
      'Because',
      'One',
    ]);
  });

  test.each([
    [
      'a cause that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "Because" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'another word for the chance',
      'Good\nOne\tTwo\tThree\tsevere',
      'Line 2: "severe" is not known for "Chance". It can be "Low", "Medium" or "High". Nothing was added.',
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

  test('AC-10: 100 risks fit, and one more does not', () => {
    // 2 are there already: 2 + 98 = 100.
    expect(add('Some\n'.repeat(98)).item.risks).toHaveLength(100);
    expect(add('Some\n'.repeat(99))).toEqual({
      problem:
        'That would make 101 risks. The limit is 100. Nothing was added.',
    });
  });
});
