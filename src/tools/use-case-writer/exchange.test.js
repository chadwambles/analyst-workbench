import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { withRowNumbers } from '../../lib/sheet/random.js';
import { sheet } from './logic.js';
import { caseOf, GIFT, GIFT_TEXT, DECLINED } from './testCase.js';

const csv = (...cases) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { cases, selectedId: null }));
// What is in a use case, without the ids and the time, which an import makes new.
// What points to a step has its place instead.
const partsOf = (item) => {
  const numbered = withRowNumbers(sheet, item);
  const withoutId = (row) => ({ ...row, id: '' });
  return {
    ...numbered,
    id: '',
    updatedAt: '',
    steps: numbered.steps.map(withoutId),
    paths: numbered.paths.map(withoutId),
  };
};
const NOTHING = { who: '', goal: '', after: '' };

const odd = caseOf(
  {
    title: GIFT.title,
    who: '=1+1',
    goal: '+3; or "more"',
    before: "'quoted",
    after: '@home',
    only: 'x'.repeat(200),
  },
  [
    { text: '=SUM(A1), "all"', who: '-5', keep: '1.10' },
    { text: 'Caf\u00e9 \u{1F680} | x', who: '007' },
    'Same',
    'Same',
    { text: 'y'.repeat(200), who: 'z'.repeat(80), keep: '- **Bold:** #1 `a`' },
    '2',
  ],
  [
    { ...DECLINED, when: '=1+1', step: 1, then: '-5', back: 2 },
    { ...DECLINED, when: 'Same', step: 4, then: 'Same', back: 3 },
    { ...DECLINED, when: 'Same', step: 5, then: '+3 | x', back: 6 },
  ],
);
const unfinished = caseOf(
  { ...NOTHING, title: 'Unfinished' },
  [
    { text: '', who: 'Shop' },
    { text: 'Clicks', who: '' },
  ],
  [{ when: 'It fails' }, { step: 2 }, { ends: 'back' }, { ends: 'end' }],
);
const empty = caseOf({ ...NOTHING, title: 'Empty' }, [], []);

describe('CSV', () => {
  test('AC-32: a row for each step, then each other path, and one for an empty use case', () => {
    const shared =
      'Send a gift,Customer,Send a gift to a friend,,"The gift is paid for, and the friend gets a message",';
    expect(csv(GIFT, empty).split('\r\n')).toEqual([
      '\uFEFFuse case,who,what they want,what has to be true first,what is true after,why nothing else can happen,row,what happens,who does it,keep it because,what else can happen,at step,what happens then,after that,back to step,found,missing,use case number',
      `${shared},step 1,Chooses a gift,Customer,,,,,,,,,1`,
      `${shared},step 2,Gives the friend's address,Customer,,,,,,,,,1`,
      `${shared},step 3,Pays,Customer,,,,,,,,,1`,
      `${shared},step 4,Sends the friend a message,Shop,,,,,,,,,1`,
      // The apostrophe keeps Excel from reading a number.
      `${shared},path 1,,,,The card is declined,'3. Pays,The shop asks for another card,Goes back to a step,'3. Pays,,,1`,
      `${shared},path 2,,,,We don't deliver to that country,'2. Gives the friend's address,"The shop says so, and keeps the gift in the cart",It ends there,,,,1`,
      'Empty,,,,,,,,,,,,,,,,Say who it is for,2',
      '',
    ]);
  });

  test('"found" has the words, and "missing" the status', () => {
    const item = caseOf({}, ['Finds the button', 'Pays']);
    const [, first] = csv(item).split('\r\n');
    expect(first).toMatch(
      /,"Screen detail: ""button""",Leave the screen out,1$/,
    );
  });

  test('AC-36: what goes out comes back, also with the same title', () => {
    const cases = [GIFT, odd, unfinished, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...cases));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      cases.map(partsOf),
    );
    expect(found[0]).toMatchObject({
      status: 'Ready',
      detail: '4 steps, 2 paths.',
    });
    expect(found[2].status).toBe('Say who it is for');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  // Without "row". The other path is on row 4 of the file.
  const withPath = (at, after, back) =>
    fromCsv(
      sheet,
      `use case,what happens,what else can happen,at step,after that,back to step\nShop,Chooses,,,,\nShop,Pays,,,,\nShop,,It fails,${at},${after},${back}\n`,
    ).found[0];

  test.each([
    ['2', 'Goes back to a step', '1'],
    ['2. Pays', 'GOES BACK to a step', '1. Chooses'],
    ['2', 'Back', '1'],
  ])('R15: at "%s", "%s" to "%s" is read', (at, after, back) => {
    const { value } = withPath(at, after, back);
    expect(value.steps.map(({ text }) => text)).toEqual(['Chooses', 'Pays']);
    expect(value.paths).toMatchObject([
      {
        when: 'It fails',
        step: value.steps[1].id,
        ends: 'back',
        back: value.steps[0].id,
      },
    ]);
  });

  test.each([
    ['It ends there', 'end'],
    ['IT ENDS THERE', 'end'],
    ['end', 'end'],
    ['', ''],
  ])('R15: "%s" after that is "%s"', (after, ends) => {
    expect(withPath('', after, '').value.paths).toMatchObject([
      { step: '', ends, back: '' },
    ]);
  });

  test.each([
    ['at step', ['3', '', ''], ['"3"']],
    ['back to step', ['1', 'back', '0'], ['"0"']],
    [
      'after that',
      ['1', 'Loops', '1'],
      ['"Loops"', '"Goes back to a step"', '"It ends there"'],
    ],
  ])('R15: "%s" that is not known is named', (_, cells, words) => {
    const { problem, value } = withPath(...cells);
    expect(problem).toMatch(/^Row 4: /);
    for (const one of words) expect(problem).toContain(one);
    expect(value).toBeUndefined();
  });

  test('R15: "row" says if it is a step or a path', () => {
    const { value } = fromCsv(
      sheet,
      'use case,row,what happens,what else can happen\nShop,path 1,,\nShop,step 1,,\nShop,step 2,,\n',
    ).found[0];
    expect(value.steps).toHaveLength(2);
    expect(value.paths).toHaveLength(1);
  });

  test('R15: the parts above the tables cannot differ from row to row', () => {
    const { problem } = fromCsv(
      sheet,
      'use case,who,what happens\nShop,Customer,Chooses\nShop,Owner,Pays\n',
    ).found[0];
    expect(problem).toContain('"who" is different');
  });

  test('R15: "found" and "missing" are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Found,What happens,Use case\nReady,nothing,Clicks,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say who it is for');
  });

  test.each([
    ['who', '"Who"', 80],
    ['what they want', '"What they want"', 200],
    ['what has to be true first', '"What has to be true first"', 200],
    ['what is true after', '"What is true after"', 200],
    ['why nothing else can happen', '"Why nothing else can happen"', 200],
    ['what happens', 'Row 2: "What happens"', 200],
    ['who does it', 'Row 2: "Who does it"', 80],
    ['keep it because', 'Row 2: "Keep it because"', 200],
    ['what else can happen', 'Row 2: "What else can happen"', 200],
    ['what happens then', 'Row 2: "What happens then"', 200],
  ])('R15: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `use case,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test.each([
    ['steps', 'what happens'],
    ['paths', 'what else can happen'],
  ])('R15: 50 %s fit, and 51 do not', (table, column) => {
    const read = (number) =>
      fromCsv(sheet, `use case,${column}\n${'Shop,Some\n'.repeat(number)}`)
        .found[0];
    expect(read(50).value[table]).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: `There are 51 ${table}. The limit is 50.`,
    });
  });
});

describe('Markdown', () => {
  test('AC-31, AC-37: is the layout of the spec, and comes back', () => {
    expect(toMarkdown(sheet, GIFT)).toBe(GIFT_TEXT);
    const { found } = fromText(sheet, GIFT_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(GIFT));
  });

  test('an empty use case says so, and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo steps yet.\n');
    expect(partsOf(fromText(sheet, text).found[0].value)).toEqual(
      partsOf(empty),
    );
  });

  test.each([
    ['odd text', odd],
    ['an unfinished use case', unfinished],
  ])('%s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });

  test('AC-44: a note after the tables is named, and in no field', () => {
    const { found } = fromText(sheet, `${GIFT_TEXT}\nAsk them on Monday.\n`);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toContain('"Ask them on Monday."');
    expect(found[0].value).toBeUndefined();
  });
});

describe('R13: adding several at once', () => {
  const add = (table, text) => {
    let count = 0;
    return addSeveral(sheet, caseOf(), table, text, () => `new${(count += 1)}`);
  };

  test.each([
    [
      'steps',
      '- Signs the card\n* Sends it\tShop\tIt has a red button\n',
      [
        { id: 'new1', text: 'Signs the card', who: '', keep: '' },
        {
          id: 'new2',
          text: 'Sends it',
          who: 'Shop',
          keep: 'It has a red button',
        },
      ],
    ],
    [
      'paths',
      'It is sold out\t1\tThe shop says so\tIt ends there\nIt fails\t2. Pays\tIt waits\tback\t1\n',
      [
        {
          id: 'new1',
          when: 'It is sold out',
          step: 's1',
          then: 'The shop says so',
          ends: 'end',
          back: '',
        },
        {
          id: 'new2',
          when: 'It fails',
          step: 's2',
          then: 'It waits',
          ends: 'back',
          back: 's1',
        },
      ],
    ],
  ])('AC-8: %s, in the order of the columns', (table, text, rows) => {
    expect(add(table, text).item[table]).toEqual([...caseOf()[table], ...rows]);
  });

  test('the headings of the columns are left out, and the message says so', () => {
    const { item, message } = add(
      'steps',
      'What happens\tWho does it\nSends it\tShop\n',
    );
    expect(item.steps.slice(2)).toMatchObject([
      { text: 'Sends it', who: 'Shop' },
    ]);
    expect(message).toBe(
      'Added 1 step. The line with the headings was left out.',
    );
  });

  test.each([
    ['AC-9: a step that is too long', 'steps', `Good\n${'x'.repeat(201)}`],
    ['a step that is not there', 'paths', 'It fails\t2\nIt stops\t3'],
    ['an end that is not known', 'paths', 'It fails\nIt stops\t1\t\tLoops'],
  ])('%s is named, and nothing is added', (_, table, text) => {
    const { problem, item } = add(table, text);
    expect(problem).toMatch(/^Line 2: .* Nothing was added\.$/);
    expect(item).toBeUndefined();
  });

  test.each([
    // There are 2 steps and 1 path.
    ['steps', 48],
    ['paths', 49],
  ])('AC-10: 50 %s fit, and one more does not', (table, room) => {
    expect(add(table, 'More\n'.repeat(room)).item[table]).toHaveLength(50);
    expect(add(table, 'More\n'.repeat(room + 1))).toEqual({
      problem: `That would make 51 ${table}. The limit is 50. Nothing was added.`,
    });
  });
});

describe('what the breaker found', () => {
  const HEAD = 'use case,row,what happens,what else can happen,at step\n';
  const stepsOf = (rows) => {
    const [{ value }] = fromCsv(sheet, HEAD + rows).found;
    return {
      steps: value.steps.map(({ text }) => text),
      at: value.steps.findIndex(({ id }) => id === value.paths[0]?.step) + 1,
    };
  };

  test('steps that a spreadsheet sorted go back in the order of their numbers', () => {
    expect(
      stepsOf(
        'A,step 2,Adds,,\nA,step 10,Ends,,\nA,step 1,Chooses,,\nA,path 1,,No card,1',
      ),
    ).toEqual({ steps: ['Chooses', 'Adds', 'Ends'], at: 1 });
  });

  test('without a number, or with one twice, they stay as they are', () => {
    expect(stepsOf('A,step 2,Adds,,\nA,step,Pays,,').steps).toEqual([
      'Adds',
      'Pays',
    ]);
    expect(
      stepsOf('A,step 2,Adds,,\nA,step 1,Pays,,\nA,step 1,Ends,,').steps,
    ).toEqual(['Adds', 'Pays', 'Ends']);
  });

  test('"step 2" is the second step', () => {
    expect(
      stepsOf('A,step 1,Chooses,,\nA,step 2,Pays,,\nA,path 1,,No card,Step 2')
        .at,
    ).toBe(2);
  });
});
