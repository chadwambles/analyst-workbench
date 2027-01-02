// The edges of rule R11, finding 5: how a sum is read, its rounding and its words.
import { describe, expect, test } from 'vitest';
import { wrongSum, wrongTotals } from './sums.js';

const END = 'Is something missing, or is a number wrong?';
const wordsFor = (text) => wrongSum(text)?.words;
const list = (...lines) => lines.join('\n');

describe('the words of a sum', () => {
  test.each([
    [
      '1.2 million and 2.1 million adds up to 4.5 million.',
      '1.2 million and 2.1 million make 3.3 million, and it says 4.5 million.',
    ],
    [
      '45% tea, 30% coffee and 35% water adds up to 100%.',
      '45%, 30% and 35% make 110%, and it says 100%.',
    ],
    [
      '60% chose tea, 30% chose coffee and the rest, 20%, chose water.',
      '60%, 30% and 20% make 110%, and all of it is 100%.',
    ],
    [
      '$1,200 for food and $800 for rent make $2,500 in total.',
      '$1,200 and $800 make $2,000, and it says $2,500.',
    ],
    [
      '12 of 48 visitors stayed, which is 30 percent.',
      '12 of 48 is 25%, and it says 30%.',
    ],
    [
      '10 of 30 tests failed, which is 50 percent.',
      '10 of 30 is 33.3%, and it says 50%.',
    ],
    [
      'Sales rose from 200 to 250, a rise of 30 percent.',
      'From 200 to 250 is 25% more, and it says 30%.',
    ],
    [
      'The price fell from $80 to $60, a fall of 30%.',
      'From $80 to $60 is 25% less, and it says 30%.',
    ],
    [
      'Sales rose from 30 to 40, a rise of 50 percent.',
      'From 30 to 40 is 33.3% more, and it says 50%.',
    ],
  ])('R11 %s', (text, words) => {
    expect(wordsFor(text)).toBe(`${words} ${END}`);
  });

  test('R11 a list with a wrong total has the same words', () => {
    expect(wrongTotals('- Food: 200\n- Rent: 250\n- Total: 500')).toEqual([
      {
        says: '500',
        words: `200 and 250 make 450, and it says 500. ${END}`,
        from: 24,
      },
    ]);
  });
});

describe('what is a number and what is a year', () => {
  test.each([
    [
      'amounts of five digits',
      '11950 adults and 12040 children make 30000 visitors in total.',
      '11,950 and 12,040 make 23,990, and it says 30,000.',
    ],
    [
      'amounts that start like a year',
      '15000 adults and 20000 children make 50000 visitors in total.',
      '15,000 and 20,000 make 35,000, and it says 50,000.',
    ],
    [
      'an amount before the first year that counts',
      '1200 adults and 800 children make 2500 visitors in total.',
      '1,200 and 800 make 2,000, and it says 2,500.',
    ],
    [
      'a month and a year in front',
      'In May 2024, 40 adults and 35 children made 80 visitors in total.',
      '40 and 35 make 75, and it says 80.',
    ],
  ])('R11 %s', (name, text, words) => {
    expect(wordsFor(text)).toBe(`${words} ${END}`);
  });

  test.each([
    ['1.250', 'Together, 1.250 and 2.250 make 4.000.'],
    ['100.250', 'Together, 100.250 and 200.250 make 400.500.'],
  ])('R11 %s can be two numbers, so nothing is said', (name, text) => {
    expect(wrongSum(text)).toBeNull();
  });

  // Four digits without a comma, or a 0, in front of the period.
  test.each([
    'Together, 1250.125 and 1000.125 make 3000.250.',
    '0.125 and 0.250 make 0.500 in total.',
  ])('R11 a number that can only be one is added up: %s', (text) => {
    expect(wrongSum(text)).not.toBeNull();
  });
});

describe('the edges of the rounding', () => {
  test.each([
    // 10 + 10 + 10 is 28.5 to 31.5.
    ['10, 10 and 10 make 32 in total.', false],
    ['10, 10 and 10 make 33 in total.', true],
    ['10, 10 and 10 make 28 in total.', false],
    ['10, 10 and 10 make 27 in total.', true],
    // 2.5 of 10.5 is 23.8 percent, and 3.5 of 9.5 is 36.8.
    ['3 of 10 tests failed, which is 23 percent.', true],
    ['3 of 10 tests failed, which is 24 percent.', false],
    ['3 of 10 tests failed, which is 37 percent.', false],
    ['3 of 10 tests failed, which is 38 percent.', true],
    // 10.5 to 12.5 is 19.05 percent, and 9.5 to 13.5 is 42.1.
    ['Sales rose from 10 to 13, a rise of 18 percent.', true],
    ['Sales rose from 10 to 13, a rise of 19 percent.', false],
    ['Sales rose from 10 to 13, a rise of 42 percent.', false],
    ['Sales rose from 10 to 13, a rise of 43 percent.', true],
    // 12.5 to 10.5 is 16 percent, and 13.5 to 9.5 is 29.6.
    ['Sales fell from 13 to 10, a fall of 15 percent.', true],
    ['Sales fell from 13 to 10, a fall of 16 percent.', false],
    ['Sales fell from 13 to 10, a fall of 30 percent.', false],
    ['Sales fell from 13 to 10, a fall of 31 percent.', true],
    // All of them is 100 percent, and at least 47.5 of 48.5.
    ['48 of 48 visitors stayed, which is 90 percent.', true],
    ['48 of 48 visitors stayed, which is 100 percent.', false],
  ])('R11 %s Named: %s', (text, isNamed) => {
    expect(wrongSum(text) !== null).toBe(isNamed);
  });

  test('R11 a total close to its largest part is still wrong', () => {
    expect(
      wordsFor('40 adults and 35 children make 41 visitors in total.'),
    ).toBe(`40 and 35 make 75, and it says 41. ${END}`);
  });
});

describe('the ways to say that it is all of it', () => {
  test.each([
    'Together, 40 adults and 35 children make 80.',
    'Together, 40 adults and 35 children are 80.',
    'Together, 40 adults and 35 children equal 80.',
    'Together, 40 cups and 35 mugs come to 80.',
    'Altogether, 40 adults and 35 children made 80.',
    '40 and 35 add up to 80.',
    '40 and 35 adds up to 80.',
    '40 and 35 added up to 80.',
    'We sold 40 cups and 35 mugs, which gives a total of 80.',
    'Visits went up: 40 adults and 35 children make 80 visitors in total.',
  ])('R11 %s', (text) => {
    expect(wordsFor(text)).toBe(`40 and 35 make 75, and it says 80. ${END}`);
  });

  test.each([
    'The group of 20 consists of 5 new and 8 old members.',
    'The 20 groups consist of 5 new and 8 old ones.',
  ])('R11 %s', (text) => {
    expect(wordsFor(text)).toBe(`5 and 8 make 13, and it says 20. ${END}`);
  });

  test('R11 "add up" is no rise', () => {
    expect(
      wordsFor('45% tea, 30% coffee and 35% water add up to 100%.'),
    ).toContain('make 110%, and it says 100%.');
  });

  test.each([
    ['nothing says so', '40 adults and 35 children make 80 visitors.'],
    [
      'the total is far from its words',
      '10 cups, 40 plates and 35 forks were on the long wooden table in total.',
    ],
    [
      'the whole may be another group',
      'Note: in total 80 people came, 40 by bus and 35 by car.',
    ],
    [
      'two numbers stand in front of the parts',
      'In 3 shops the team of 15 people is made up of 5 designers and 8 developers.',
    ],
    [
      'the same number is said twice',
      'In total 80 people came: 80 on Monday and 40 of them on Tuesday.',
    ],
  ])('R11 nothing is said when %s', (name, text) => {
    expect(wrongSum(text)).toBeNull();
  });
});

describe('numbers that are no part', () => {
  test.each([
    [
      'a time',
      'In total 80 calls came: 40 at noon, 30 at night and 5 minutes of silence.',
    ],
    [
      'a number of cities',
      'The team of 20 people is made up of 5 designers and 8 developers from 4 cities.',
    ],
    [
      'a percentage of a rise',
      '60% chose tea, up by 5%, 30% chose coffee and the rest chose water.',
    ],
  ])('R11 nothing is said with %s', (name, text) => {
    expect(wrongSum(text)).toBeNull();
  });

  test.each([
    ['1 mile and 3 miles make 6 miles in total.', '1 and 3 make 4'],
    ['1 mile and 3 miles make 6 in total.', '1 and 3 make 4'],
    ['1 meter and 3 meters make 6 meters in total.', '1 and 3 make 4'],
  ])('R11 one unit is one unit: %s', (text, words) => {
    expect(wordsFor(text)).toContain(`${words}, and it says 6.`);
  });
});

describe('X of Y with a percentage', () => {
  test.each([
    '12 of 48 visitors stayed which is 30 percent.',
    '12 of 48 visitors stayed, that is 30 percent.',
    '12 of 48 visitors stayed, or 30%.',
    '12 of 48 visitors stayed or 30%.',
    '12 of 48 visitors stayed, so 30%.',
    '12 of 48 visitors stayed so 30%.',
    '12 of 48 visitors stayed, i.e. 30%.',
    '12 of 48 visitors stayed, i.e., 30%.',
    '12 of 48 visitors stayed, 30%',
    '12 of 48 visitors (30%) stayed.',
    '12 of 48 = 30%.',
    '12 out of the 48 visitors stayed, which was 30 percent.',
    '12 of all 48 visitors stayed, which is 30 percent.',
    '12 of our 48 visitors stayed, which is 30 percent.',
    '12 of 48 visitors stayed, which is 30 percent, most of them at night.',
    '12 of 48 visitors stayed, which is 30 percent and too few.',
  ])('R11 %s', (text) => {
    expect(wordsFor(text)).toBe(`12 of 48 is 25%, and it says 30%. ${END}`);
  });

  test.each([
    [
      'of something else',
      '12 of 48 visitors stayed, which is 30 percent of the plan.',
    ],
    ['of another year', '12 of 48 visitors (60% in May) stayed.'],
    ['with a subject of its own', '12 of 48 visitors stayed, 30% came by car.'],
    [
      'next to numbers without "of"',
      'We had 12 adults and 48 children, which is 30 percent more.',
    ],
    [
      'next to an "of" that is about something else',
      '12 of the tables and 48 chairs are new, which is 60 percent.',
    ],
    [
      'next to a later "of"',
      '12 doors and one of 48 keys are new, which is 60 percent.',
    ],
    ['of a percentage', '20% of 40%, which is 8%.'],
    ['in front, with a number after it', '20% of 50 people, which is 10.'],
    ['that is none', '12 of 48 eggs, or 1 box.'],
    ['of nothing', '0 of 0 tests failed, which is 10 percent.'],
  ])('R11 nothing is said of a percentage %s', (name, text) => {
    expect(wrongSum(text)).toBeNull();
  });
});

describe('a rise or a fall with a percentage', () => {
  test.each([
    'Sales rose from 200 units to 250, a rise of 30 percent.',
    'Sales rose from 200 to 250, a rise of 30 percent, most of it in May.',
    'Sales rose from 200 to 250 (30%).',
    'Sales rose from 200 to 250, or 30%.',
    'Sales rose 30% from 200 to 250.',
    'Sales rose 30%, from 200 to 250.',
  ])('R11 %s', (text) => {
    expect(wordsFor(text)).toBe(
      `From 200 to 250 is 25% more, and it says 30%. ${END}`,
    );
  });

  test.each([
    ['a range is no rise', 'Ages run from 20 to 40 (10%).'],
    ['two kinds of money', 'The price rose from $200 to €250, a rise of 10%.'],
    ['days are no amounts', 'Sales rose on days 200 to 250, a rise of 30%.'],
    [
      'days after another "from"',
      'Sales rose from May on days 200 to 250, a rise of 30%.',
    ],
    [
      'two things that rose',
      'Sales rose from 200 and costs rose to 250, a rise of 30 percent.',
    ],
    ['a rise from nothing', 'Sales rose from 0 to 250, a rise of 30 percent.'],
    [
      'the percentage is about another thing',
      'Up 30% in Ohio, visits rose from 400 to 500.',
    ],
    ['every year', 'Sales rose from 200 to 250, 5% each time.'],
  ])('R11 nothing is said: %s', (name, text) => {
    expect(wrongSum(text)).toBeNull();
  });
});

describe('sentences next to each other', () => {
  const WRONG = 'In total 80 people came: 40 by bus and 35 by car.';
  test.each([
    ['a sentence with a number', `We have 9 rooms. ${WRONG}`],
    ['a quote with a number', `The sign says "we have 9 rooms." ${WRONG}`],
    ['two spaces', `We have 9 rooms.  ${WRONG}`],
    ['a new line', `We have 9 rooms\n${WRONG}`],
    ['numbers that are fine', `We have 9 rooms, 3 halls and 2 doors. ${WRONG}`],
  ])('R11 a sum is found after %s', (name, text) => {
    expect(wordsFor(text)).toBe(`40 and 35 make 75, and it says 80. ${END}`);
  });
});

describe('lists and tables with a line Total', () => {
  const says = (text) => wrongTotals(text).map((one) => one.words);
  const NAMED = [`200 and 250 make 450, and it says 500. ${END}`];

  test.each([
    [
      'a line in front',
      list('Costs:', '- Food: 200', '- Rent: 250', '- Total: 500'),
    ],
    [
      'lines after the total',
      list('- Food: 200', '- Rent: 250', '- Total: 500', '- Paid: 100'),
    ],
    [
      'no spaces in the table',
      list('|Item|Cost|', '|-|-|', '|Food|200|', '|Rent|250|', '|Total|500|'),
    ],
    [
      'one space in front of the table',
      list(
        ' | Item | Cost | ',
        ' |---|---| ',
        ' | Food | 200 | ',
        ' | Rent | 250 | ',
        ' | Total | 500 | ',
      ),
    ],
    [
      'the line breaks of Windows',
      '- Food: 200\r\n- Rent: 250\r\n- Total: 500\r\n',
    ],
    ['numbers in front', list('1. Food: 200', '2. Rent: 250', 'Total: 500')],
    ['a bold total', list('- Food: 200', '- Rent: 250', '- **Total**: 500')],
    ['a grand total', list('- Food: 200', '- Rent: 250', '- Grand total: 500')],
  ])('R11 the total is named with %s', (name, text) => {
    expect(says(text)).toEqual(NAMED);
  });

  test.each([
    ['the total is right', list('- Food: 200', '- Rent: 250', '- Total: 450')],
    ['there is no total', list('- Food: 200', '- Rent: 250', '- Tea: 50')],
    [
      'the lines have no value',
      list('- Food 200', '- Rent 250', '- Total: 500'),
    ],
    [
      'the parts of a part are in it',
      list(
        '- Staff: 400',
        '  - Senior: 120',
        '  - Junior: 60',
        '- Rent: 150',
        '- Total: 550',
      ),
    ],
    [
      'another list stands above it',
      list(
        '- Tea: 50',
        '- Milk: 30',
        '',
        '- Food: 200',
        '- Rent: 250',
        '- Total: 450',
      ),
    ],
    ...['($40)', '(40)', '-$40', '-40', '\u221240', '\u2212$40'].map((less) => [
      `${less} is taken off`,
      list('- Goods: $400', `- Correction: ${less}`, '- Total: $360'),
    ]),
  ])('R11 nothing is said when %s', (name, text) => {
    expect(wrongTotals(text)).toEqual([]);
  });

  test('R11 each list has its own total', () => {
    const one = list('- Food: 200', '- Rent: 250', '- Total: 500');
    const other = list('- Tea: 20', '- Milk: 30', '- Total: 90');
    expect(says(`${one}\n\nAnd also.\n\n${other}`)).toEqual([
      ...NAMED,
      `20 and 30 make 50, and it says 90. ${END}`,
    ]);
  });
});
