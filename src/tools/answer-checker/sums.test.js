import { describe, expect, test } from 'vitest';
import { wrongSum } from './sums.js';

const lines = (...all) => all.join('\n');

// Each number can be off by half of its last digit.
const WRONG = [
  // 40 + 35 = 75, at most 76. 80 is at least 79.5
  ['a total', '40 adults and 35 children make 80 visitors in total.'],
  ['a total in front', 'In total 80 people came: 40 by bus and 35 by car.'],
  // 12 + 9 = 21
  ['together', 'Together, 12 adults and 9 children make 25 visitors.'],
  // 5 + 8 = 13
  [
    'made up of',
    'The team of 15 people is made up of 5 designers and 8 developers.',
  ],
  // 200 + 250 = 450
  ['adds up to', '$200 for food and $250 for rent adds up to $500.'],
  // 40 + 20 + 25 = 85. "afternoon" is not the word "after"
  [
    'three parts',
    '90 people came in total: 40 in the morning, 20 in the afternoon and 25 at night.',
  ],
  // 1,200 + 800 = 2,000
  [
    'numbers with a comma',
    '1,200 adults and 800 children make 2,500 visitors in total.',
  ],
  // 1.2 + 2.1 = 3.3, at most 3.4
  ['millions', '1.2 million and 2.1 million adds up to 4.5 million.'],
  // 1.5 + 2.5 = 4.0, at most 4.1
  ['decimals', 'Together, 1.5 kg of flour and 2.5 kg of sugar make 5.0 kg.'],
  // 200 + 250 = 450
  ['a list', lines('- Food: 200', '- Rent: 250', '- Total: 500')],
  [
    'a table with a row called Total',
    lines(
      '| Item | Cost |',
      '| --- | --- |',
      '| Food | 200 |',
      '| Rent | 250 |',
      '| Total | 500 |',
    ),
  ],
  // 45 + 30 + 35 = 110
  ['parts in percent', '45% tea, 30% coffee and 35% water adds up to 100%.'],
  // 33 + 33 + 30 = 96, at most 97.5. 100 is at least 99.5
  [
    'percent just past the rounding',
    '33% tea, 33% coffee and 30% water adds up to 100%.',
  ],
  // 60 + 30 + 20 = 110
  [
    'the rest',
    '60 percent chose tea, 30 percent chose coffee and the rest, 20 percent, chose water.',
  ],
  // 12 / 48 = 25%, at most 12.5 / 47.5 = 26.3%
  ['X of Y', '12 of 48 visitors stayed, which is 30 percent.'],
  // 30 / 120 = 25%
  ['X out of Y', '30 out of 120 orders were late (35%).'],
  // 3 / 10 = 30%, at most 3.5 / 9.5 = 36.8%
  ['X of the Y', '3 of the 10 tests failed, which is 40%.'],
  // 50 / 200 = 25%, at most 50.9 / 199.5 = 25.6%
  ['a rise', 'Sales rose from 200 to 250, a rise of 30 percent.'],
  // 100 / 400 = 25%
  ['a rise with the percentage first', 'Visits rose by 50% from 400 to 500.'],
  // 20 / 80 = 25%, at most 21 / 80.5 = 26.1%
  ['a fall', 'The price fell from $80 to $60, a fall of 30%.'],
  // 100 / 1,000 = 10%
  ['a drop', 'Users dropped from 1,000 to 900, a drop of 20 percent.'],
  // 1.0 / 4.0 = 25%, at most 1.1 / 3.95 = 27.8%
  [
    'a rise in millions',
    'Profit grew from 4.0 million to 5.0 million, an increase of 40 percent.',
  ],
];

const RIGHT = [
  // 40 + 35 = 75
  ['a total', '40 adults and 35 children make 75 visitors in total.'],
  // 1,200 + 800 = 2,000
  [
    'numbers with a comma',
    '1,200 adults and 800 children make 2,000 visitors in total.',
  ],
  ['a list', lines('- Food: 200', '- Rent: 250', '- Total: 450')],
  // 33 + 33 + 33 = 99, at most 100.5
  [
    '33, 33 and 33 percent',
    '33 percent tea, 33 percent coffee and 33 percent water adds up to 100 percent.',
  ],
  // 6 x 17 = 102, at least 99
  [
    'six times 17 percent',
    'It is made up of six parts: 17%, 17%, 17%, 17%, 17% and 17%.',
  ],
  // 1.2 + 1.2 = 2.4, at most 2.5. 2.5 is at least 2.45
  [
    'millions within their rounding',
    '1.2 million and 1.2 million adds up to 2.5 million.',
  ],
  // 60 + 30 + 10 = 100
  [
    'the rest',
    '60 percent chose tea, 30 percent chose coffee and the rest, 10 percent, chose water.',
  ],
  // 12 / 48 = 25%
  ['X of Y', '12 of 48 visitors stayed, which is 25 percent.'],
  // 1 / 3 = 33.3%
  ['a third', '1 of 3 tests failed, which is 33 percent.'],
  // 2 / 3 = 66.7%
  ['two thirds', '2 of 3 tests failed, which is 67%.'],
  ['none of them', '0 of 12 tests failed, which is 0 percent.'],
  // 50 / 200 = 25%
  ['a rise', 'Sales rose from 200 to 250, a rise of 25 percent.'],
  // 20 / 80 = 25%
  ['a fall', 'The price fell from $80 to $60, a fall of 25%.'],
];

// With another word, each of these would be a sum that is wrong.
const WORDS = [
  ['including', '80 people came in total, including 40 by bus and 35 by car.'],
  ['such as', '80 people came in total, such as 40 by bus and 35 by car.'],
  ['among', 'Among the 80 people in total were 40 adults and 35 children.'],
  ['mostly', '80 people came in total, mostly 40 by bus and 35 by car.'],
  ['plus', '80 people came in total, 40 by bus and 35 by car, plus the team.'],
  ['before', '80 people came in total: 40 before noon and 35 at night.'],
  ['after', '80 people came in total: 40 at noon and 35 after dinner.'],
  ['tax', 'With tax it is $80 in total: $40 for food and $35 for drinks.'],
  ['average', 'On average 80 people came in total: 40 by bus and 35 by car.'],
  [
    'percentage points',
    'The share rose from 20% to 25%, a rise of 5 percentage points.',
  ],
  ['about', 'In total about 80 people came: 40 by bus and 35 by car.'],
  ['nearly', 'In total nearly 80 people came: 40 by bus and 35 by car.'],
  ['over', 'In total over 80 people came: 40 by bus and 35 by car.'],
  ['more than', 'In total more than 80 people came: 40 by bus and 35 by car.'],
  ['~', 'In total ~80 people came: 40 by bus and 35 by car.'],
];

const UNCERTAIN = [
  [
    'parts that are not all of it',
    'Of the 80 visitors, 40 came from Ohio and 35 from Texas.',
  ],
  [
    'percentages that are not all of it',
    '45 percent like tea and 30 percent like coffee.',
  ],
  [
    'people who could choose more than one',
    '60% chose tea, 50% chose coffee and 40% chose water. People could choose more than one.',
  ],
  [
    'people who could choose several',
    'Visitors could pick several answers: 60% tea, 50% coffee and 40% water.',
  ],
  ['years', 'Sales rose from 2010 to 2020 by 30 percent.'],
  ['two years', 'In 2014 40 people came, and in 2015 35 people came.'],
  ['room numbers', 'Room 40 and room 35 are on floor 8.'],
  ['phone numbers', 'Call 555 0100 or 555 0199.'],
  ['versions', 'Version 3.5 replaced version 3.4 in 2019.'],
  ['dates', 'From 3 May to 7 May 2019, 12 people came.'],
  ['a range', 'Between 10 and 20 people came on 30 May.'],
  ['a score', 'The team won 3 to 2 in 90 minutes.'],
  ['pages', 'Pages 10 to 20 of the 300 pages are missing.'],
  ['two rises', 'Sales rose by 10 percent in 2018 and by 20 percent in 2019.'],
  [
    'different things together',
    'Together they have 3 cars, 2 bikes and 14 years of experience.',
  ],
  [
    'a percentage of something else',
    'Of the 200 orders, 50 were late, and 40 percent of the customers called.',
  ],
  ['one number', 'In total 80 people came.'],
  ['no number', 'In total many people came.'],
  ['nothing', ''],
  ['spaces', '   '],
];

describe('AC-10: a sum that is wrong', () => {
  test.each(WRONG)('AC-10 %s is named: %s', (name, text) => {
    expect(wrongSum(text)).not.toBeNull();
    expect(wrongSum(text).words).toMatch(/\d/);
  });

  test('AC-10 a total that is said twice is no part', () => {
    const text = (last) =>
      `120 people answered: 70 by email, 30 by phone and ${last} in the shop, which makes 120 in total.`;
    expect(wrongSum(text(40)).words).toContain(
      '70, 30 and 40 make 140, and it says 120.',
    );
    expect(wrongSum(text(20))).toBeNull();
  });

  test('AC-10 it says what the parts make, and what the text says', () => {
    expect(
      wrongSum('40 adults and 35 children make 80 visitors in total.').words,
    ).toBe(
      '40 and 35 make 75, and it says 80. Is something missing, or is a number wrong?',
    );
  });
});

describe('AC-12: a sum that is fine', () => {
  test.each(RIGHT)('AC-12 %s is not named: %s', (name, text) => {
    expect(wrongSum(text)).toBeNull();
  });
});

describe('AC-13: numbers that may not belong together', () => {
  test.each(WORDS)('AC-13 nothing is said with "%s": %s', (word, text) => {
    expect(wrongSum(text)).toBeNull();
  });

  test.each(UNCERTAIN)('AC-13 nothing is said for %s: %s', (name, text) => {
    expect(wrongSum(text)).toBeNull();
  });
});

describe('AC-13: a claim at the limit is read fast', () => {
  test.each([['1'], ['1 '], ['1, '], ['40 and '], ['5% '], ['1 of '], ['$']])(
    'AC-13 1,000 characters of "%s"',
    (bit) => {
      const text = `In total ${bit.repeat(1000)}`.slice(0, 1000);
      const times = [1, 2, 3].map(() => {
        const start = performance.now();
        wrongSum(text);
        return performance.now() - start;
      });
      expect(Math.min(...times)).toBeLessThan(100);
    },
  );
});
