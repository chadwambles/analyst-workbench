import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const ideaOf = (title, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  assumptions: rows.map((row, index) =>
    newRow(sheet, 'assumptions', `${title}-${index}`, row),
  ),
});
const csv = (...ideas) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { ideas, selectedId: null }));
// The assumptions without their ids, which an import makes new.
const partsOf = ({ assumptions }) =>
  assumptions.map((one) => ({ ...one, id: '' }));
const HEADER =
  "idea,row,what has to be true,how you know,if it's wrong,what you saw or heard,how to test it,stop if,how long it takes,keep it because,found,missing,idea number";

const SHIFTS = ideaOf('Shift changes by phone', [
  {
    assumption: 'Drivers check the app before a shift',
    basis: 'guess',
    harm: 'stop',
    test: 'Send a fake schedule change at 6 a.m., and count who opens it',
    stop: 'Fewer than 8 of 15 open it',
    length: 'day',
  },
  {
    assumption: 'Drivers have a phone that runs the app',
    basis: 'seen',
    harm: 'stop',
    evidence: '15 of 15 showed theirs',
  },
  {
    assumption: 'Planners stop calling',
    basis: 'told',
    harm: 'change',
    evidence: 'Two of three planners said so',
  },
]);
const flagged = ideaOf('Shop', [
  {
    assumption: 'People always pay',
    basis: 'guess',
    harm: 'stop',
    test: 'Ask people if they pay',
    stop: 'Nobody pays',
    length: 'longer',
  },
  { assumption: 'Bread sells', basis: 'guess', harm: 'small', keep: 'It does' },
]);
const odd = ideaOf('Shop', [
  { assumption: '=1+1, "all"', evidence: '+3', test: '-5', stop: '@home' },
  {
    assumption: "'quoted",
    evidence: 'Le caf\u00e9 \u{1F680} | x',
    stop: '007',
  },
  { assumption: 'x'.repeat(200), test: 'y'.repeat(200), keep: '1.10' },
  { harm: 'small' },
  {},
]);
const empty = ideaOf('Empty', []);

describe('CSV', () => {
  test('AC-35: a row for each assumption, and one for an idea without any', () => {
    expect(csv(SHIFTS, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Shift changes by phone,1,Drivers check the app before a shift,It\'s a guess,The idea fails,,"Send a fake schedule change at 6 a.m., and count who opens it",Fewer than 8 of 15 open it,A day or less,,,,1',
      "Shift changes by phone,2,Drivers have a phone that runs the app,We saw it happen,The idea fails,'15 of 15 showed theirs,,,,,,,1",
      'Shift changes by phone,3,Planners stop calling,People told us,We change the plan,Two of three planners said so,,,,,,,1',
      "Shop,1,People always pay,It's a guess,The idea fails,,Ask people if they pay,Nobody pays,Longer,,Guess written as a fact; Test can't fail; Long test,Reword the guess,2",
      "Shop,2,Bread sells,It's a guess,Not much happens,,,,,It does,,Reword the guess,2",
      'Empty,,,,,,,,,,,Add an assumption,3',
      '',
    ]);
  });

  test('AC-39: what goes out comes back, also with the same title', () => {
    const ideas = [SHIFTS, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...ideas));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Shift changes by phone', 'Ready'],
      ['Shop', 'Reword the guess'],
      ['Shop', 'Write every assumption'],
      ['Empty', 'Add an assumption'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      ideas.map(partsOf),
    );
    expect(found[0].detail).toBe('3 assumptions.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R17: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,missing,What Has To Be True,Idea\nLong test,Ready,They pay,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say how you know');
    expect(partsOf(found[0].value)).toEqual([
      newRow(sheet, 'assumptions', '', { assumption: 'They pay' }),
    ]);
  });

  test('R17: a row without text is an empty idea, or an empty assumption with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `idea,row,found\nShop,${row},Long test\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 assumptions.',
      status: 'Add an assumption',
    });
    expect(read('1')).toMatchObject({
      detail: '1 assumption.',
      status: 'Write every assumption',
    });
  });

  test('R17: without an idea number, neighbors with the same title are one idea', () => {
    const { found } = fromCsv(
      sheet,
      'idea,what has to be true\nShop,One\nShop,Two\nBar,Three\nShop,Four\n',
    );
    expect(found.map(({ title, detail }) => [title, detail])).toEqual([
      ['Shop', '2 assumptions.'],
      ['Bar', '1 assumption.'],
      ['Shop', '1 assumption.'],
    ]);
  });

  test.each([
    ['how you know', 'basis', 'WE SAW IT HAPPEN', 'seen'],
    ['how you know', 'basis', 'people told us', 'told'],
    ['how you know', 'basis', "It's a guess", 'guess'],
    ['how you know', 'basis', 'Seen', 'seen'],
    ['how you know', 'basis', 'told', 'told'],
    ['how you know', 'basis', ' GUESS ', 'guess'],
    ['how you know', 'basis', '', ''],
    ["if it's wrong", 'harm', 'the idea fails', 'stop'],
    ["if it's wrong", 'harm', 'We change the plan', 'change'],
    ["if it's wrong", 'harm', 'NOT MUCH HAPPENS', 'small'],
    ["if it's wrong", 'harm', 'stop', 'stop'],
    ["if it's wrong", 'harm', 'Change', 'change'],
    ["if it's wrong", 'harm', 'small', 'small'],
    ["if it's wrong", 'harm', '', ''],
    ['how long it takes', 'length', 'a day or less', 'day'],
    ['how long it takes', 'length', 'A week or less', 'week'],
    ['how long it takes', 'length', 'LONGER', 'longer'],
    ['how long it takes', 'length', 'day', 'day'],
    ['how long it takes', 'length', 'Week', 'week'],
    ['how long it takes', 'length', '', ''],
  ])('R17: under "%s", for %s, %j is "%s"', (column, part, typed, value) => {
    const { found } = fromCsv(sheet, `idea,row,${column}\nShop,1,${typed}\n`);
    expect(found[0].value.assumptions[0][part]).toBe(value);
  });

  test.each([
    [
      'how you know',
      'maybe',
      'Row 3: "maybe" is not known for "How you know". It can be "We saw it happen", "People told us", "It\'s a guess" or "It turned out wrong".',
    ],
    [
      "if it's wrong",
      'bad',
      'Row 3: "bad" is not known for "If it\'s wrong". It can be "The idea fails", "We change the plan" or "Not much happens".',
    ],
    [
      'how long it takes',
      '3 days',
      'Row 3: "3 days" is not known for "How long it takes". It can be "A day or less", "A week or less" or "Longer".',
    ],
  ])('R17: another "%s" is a problem', (column, typed, problem) => {
    expect(
      fromCsv(sheet, `idea,row,${column}\nShop,1,\nShop,2,${typed}\n`).found,
    ).toEqual([{ title: 'Shop', problem }]);
  });

  test.each([
    ['what has to be true', 'What has to be true'],
    ['what you saw or heard', 'What you saw or heard'],
    ['how to test it', 'How to test it'],
    ['stop if', 'Stop if'],
    ['keep it because', 'Keep it because'],
  ])('R17: "%s" has a limit, and is never cut', (column, name) => {
    const read = (length) =>
      fromCsv(sheet, `idea,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(200).problem).toBeUndefined();
    expect(read(201)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is 201 characters. The limit is 200.`,
    });
  });

  test('R17: 50 assumptions fit, and 51 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `idea,what has to be true\n${'Shop,One\n'.repeat(number)}`)
        .found[0];
    expect(read(50).value.assumptions).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: 'There are 51 assumptions. The limit is 50.',
    });
  });
});

describe('Markdown', () => {
  test('AC-34, AC-40: is the layout of the spec, and comes back', () => {
    const text = `## Shift changes by phone

| What has to be true | How you know | If it's wrong | What you saw or heard | How to test it | Stop if | How long it takes | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Drivers check the app before a shift | It's a guess | The idea fails |  | Send a fake schedule change at 6 a.m., and count who opens it | Fewer than 8 of 15 open it | A day or less |  |  |
| Drivers have a phone that runs the app | We saw it happen | The idea fails | 15 of 15 showed theirs |  |  |  |  |  |
| Planners stop calling | People told us | We change the plan | Two of three planners said so |  |  |  |  |  |
`;
    expect(toMarkdown(sheet, SHIFTS)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(SHIFTS));
  });

  test('an empty idea says "No assumptions yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo assumptions yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add an assumption',
    });
  });

  test('says what was found', () => {
    expect(toMarkdown(sheet, flagged).split('\n')[4]).toBe(
      "| People always pay | It's a guess | The idea fails |  | Ask people if they pay | Nobody pays | Longer |  | Guess written as a fact; Test can't fail; Long test |",
    );
  });

  test.each([
    ['odd text', odd],
    ['an unfinished idea', flagged],
  ])('AC-40: %s comes back as it was', (_, idea) => {
    const { found } = fromText(sheet, toMarkdown(sheet, idea));
    expect(partsOf(found[0].value)).toEqual(partsOf(idea));
  });
});

describe('R15: adding several at once', () => {
  // SHIFTS has 3 assumptions already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      SHIFTS,
      'assumptions',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.assumptions.slice(3);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        "They pay\tIt's a guess\tstop\tNothing yet\tSell 5\tFewer than 2 pay\tWEEK\tWe checked\nOnly this\n",
      ),
    ).toEqual([
      {
        id: 'new1',
        assumption: 'They pay',
        basis: 'guess',
        harm: 'stop',
        evidence: 'Nothing yet',
        test: 'Sell 5',
        stop: 'Fewer than 2 pay',
        length: 'week',
        keep: 'We checked',
      },
      newRow(sheet, 'assumptions', 'new2', { assumption: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map(({ assumption }) => assumption)).toEqual([
        'One',
        'Two',
      ]);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('what has to be true\tHOW you know\nOne\n');
    expect(item.assumptions.slice(3).map((one) => one.assumption)).toEqual([
      'One',
    ]);
    expect(message).toBe(
      'Added 1 assumption. The line with the headings was left out.',
    );
    expect(
      added('What has to be true\nOne\n').map((one) => one.assumption),
    ).toEqual(['What has to be true', 'One']);
  });

  test.each([
    [
      'a text that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "What has to be true" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'another word for how you know',
      'Good\nOne\tmaybe',
      'Line 2: "maybe" is not known for "How you know". It can be "We saw it happen", "People told us", "It\'s a guess" or "It turned out wrong". Nothing was added.',
    ],
    [
      'a ninth cell',
      `Good\nOne${'\t'.repeat(8)}more`,
      'Line 2: There are more than 8 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 50 assumptions fit, and one more does not', () => {
    // 3 are there already: 3 + 47 = 50.
    expect(add('Some\n'.repeat(47)).item.assumptions).toHaveLength(50);
    expect(add('Some\n'.repeat(48))).toEqual({
      problem:
        'That would make 51 assumptions. The limit is 50. Nothing was added.',
    });
  });
});
