import { describe, expect, test } from 'vitest';
import { linesOf } from './findings.js';

const ITEM = {
  id: 'i1',
  text: 'Order by phone',
  when: 'next',
  result: 'People get an answer the same day',
  seen: 'Calls go from 40 a week to 10',
  keep: '',
};
const linesWith = (parts) => linesOf({ ...ITEM, ...parts });
const feature = (words) =>
  `Only a feature: "${words}". What changes for people?`;
const AGAIN = 'Only a feature. It just repeats the item.';
const NO_NUMBER =
  'No number under "How you will see it". How many, or how much?';
const date = (words) => `A date under later: "${words}". Can you promise it?`;

test('extra spaces and a period at the end change nothing', () => {
  expect(linesWith({ result: ' The  app   is live . ' })).toEqual([
    feature('is live'),
  ]);
  expect(
    linesWith({ text: 'Order  by phone', result: ' order by  phone. ' }),
  ).toEqual([AGAIN]);
  // Only the last period is left out.
  expect(linesWith({ text: 'Ask Dr Lee', result: 'Ask Dr. Lee' })).toEqual([]);
});

test('an item without a problem has no lines, and neither has an empty one', () => {
  expect(linesOf(ITEM)).toEqual([]);
  const nothing = { text: '', result: '', seen: '' };
  expect(linesWith({ ...nothing, when: 'later' })).toEqual([]);
  expect(linesWith({ text: ' ', result: '  ', seen: '\n' })).toEqual([]);
});

describe('R8: only a feature', () => {
  test.each(
    'add,adding,build,building,create,creating,deliver,delivering,deploy,deploying,design,designing,develop,developing,finish,finishing,implement,implementing,install,installing,integrate,integrating,launch,launching,make,making,migrate,migrating,release,releasing,replace,replacing,roll out,rolling out,ship,upgrade,upgrading'.split(
      ',',
    ),
  )('"%s" as the first word is found, also after "to"', (word) => {
    const capital = word[0].toUpperCase() + word.slice(1);
    for (const result of [
      `${word} the app`,
      `${capital} the app`,
      `To ${word} the app`,
    ]) {
      expect(linesWith({ result })).toEqual([feature(word)]);
    }
  });

  test.each([
    'is live',
    'are live',
    'is done',
    'is ready',
    'is built',
    'is launched',
    'is released',
    'works',
    'goes live',
    'exists',
  ])('AC-13: "%s" at the end is found, with or without a period', (words) => {
    expect(linesWith({ result: `The new app ${words}` })).toEqual([
      feature(words),
    ]);
    expect(linesWith({ result: `The new app ${words}.` })).toEqual([
      feature(words),
    ]);
    expect(
      linesWith({ result: `The new app ${words.toUpperCase()}` }),
    ).toHaveLength(1);
  });

  test.each([
    ['Order by phone', 'Order by phone'],
    ['Order by phone', '  order  by PHONE '],
    ['Order by phone', 'Order by phone.'],
    ['Order by phone.', 'Order by phone'],
  ])('AC-13: the item %j with the result %j says it again', (text, result) => {
    expect(linesWith({ text, result })).toEqual([AGAIN]);
  });

  test.each([
    ['AC-12', 'People stop calling to ask'],
    ['R8', 'Address mistakes go down'],
    ['R8', 'Shipments arrive a day sooner'],
    ['R8', 'Roll call takes less time'],
    ['R8', 'People can launch it by themselves'],
    ['R8', 'To the customer the price is clear'],
    ['R8', 'The shop is live on the radio each week'],
    ['R8', 'The street is alive'],
    ['R8', 'Shipping takes two days less'],
    ['R8', 'Add-ons cost less'],
    ['R8', 'People trust our networks'],
    ['R8', 'Order by phone for people without a computer'],
    ['R8', 'x'.repeat(200)],
  ])('%s: %j is more than a feature', (_, result) => {
    expect(linesWith({ result })).toEqual([]);
  });
});

describe('R9: no number', () => {
  test.each([
    'Happier customers',
    'Fewer calls',
    'Someone writes a nice letter',
    'They come back more often',
    'The bags lose weight',
    'Le caf\u00e9 \u{1F680}',
    '=more',
    'x'.repeat(200),
  ])('AC-15: %j has none', (seen) => {
    expect(linesWith({ seen })).toEqual([NO_NUMBER]);
  });

  test.each(
    'zero,one,two,three,four,five,six,seven,eight,nine,ten,eleven,twelve,twenty,thirty,forty,fifty,fifteen,sixty,ninety,hundred,thousand,million,half,third,quarter,once,everybody,twice,double,none,every,everyone,all,nobody,no one,never'.split(
      ',',
    ),
  )('"%s" counts as a number, in any letter case', (word) => {
    expect(linesWith({ seen: `We see ${word} there` })).toEqual([]);
    expect(linesWith({ seen: `${word.toUpperCase()} there` })).toEqual([]);
  });

  test.each(['Half of the customers come back', '0 calls', 'Down 2,5%'])(
    'AC-15: %j has one',
    (seen) => {
      expect(linesWith({ seen })).toEqual([]);
    },
  );
});

describe('R10: a date under later', () => {
  const later = (text) => linesWith({ text, when: 'later' });

  test.each(
    'January,February,March,April,May,June,July,August,September,October,November,December,Jan,Feb,Apr,Jun,Jul,Aug,Sep,Sept,Oct,Nov,Dec,Q1,Q3,Q4,2020,2099,3/5,2027-05-03,by summer,by winter,by spring,by fall,by autumn,this year,next year,this month,next month,end of the year,end of year'.split(
      ',',
    ),
  )('"%s" is a date', (words) => {
    expect(later(`We open ${words}`)).toEqual([date(words)]);
  });

  test.each([
    ['AC-17', 'People may pay later'],
    ['R10', 'May people pay later'],
    ['R10', 'March with the band'],
    ['R10', 'They march with the band'],
    ['R10', 'Shops in Juneau'],
    ['R10', 'Decide with fewer people'],
    ['R10', 'Room for 2019 people'],
    ['R10', 'Room for 2100 people'],
    ['R10', 'Room for 12020 people'],
    ['R10', 'A summer menu'],
    ['R10', 'Someone answers 24/7'],
    ['R10', 'You may see 5 more'],
    ['R10', '9/10 of the people come back'],
    ['R10', 'Needs 1/2 of the time, or 3/4'],
    ['R10', 'Room for 13/45 people'],
    ['R10', 'A shop in every quarter of the city'],
  ])('%s: %j has no date', (_, text) => {
    expect(later(text)).toEqual([]);
  });

  test('the first one in the text counts, and all of it is named', () => {
    expect(later('From 3/4/2027 to June')).toEqual([date('3/4/2027')]);
    expect(later('In June, or by winter')).toEqual([date('June')]);
    expect(later('On 2027-05-03')).toEqual([date('2027-05-03')]);
    expect(later('June, or 3/4/2027')).toEqual([date('June')]);
    expect(later('By winter, or in June')).toEqual([date('By winter')]);
  });

  test.each(['text', 'result', 'seen'])('it is looked for in %s', (part) => {
    expect(
      linesWith({ when: 'later', [part]: '9 calls less in June' }),
    ).toEqual([date('June')]);
  });

  test.each(['now', 'next', ''])('AC-16: under "%s" it is fine', (when) => {
    expect(linesWith({ text: 'We open in June', when })).toEqual([]);
  });

  test.each(['May 5', 'Mar 3', 'by the summer', 'this fall', 'next quarter'])(
    '"%s" is a date',
    (day) => {
      expect(linesWith({ when: 'later', text: `${day} it opens` })).toEqual([
        date(day),
      ]);
    },
  );

  test('where people count, a day needs a year', () => {
    const seen = (words) => linesWith({ when: 'later', seen: words });
    expect(seen('9/10 customers come back')).toEqual([]);
    expect(seen('None after 9/10/2027')).toEqual([date('9/10/2027')]);
  });

  test('a date in the reason is fine', () => {
    expect(
      linesWith({ when: 'later', keep: 'The law starts in June' }),
    ).toEqual([]);
  });
});

test('AC-26: each kind has its line, with or without a reason', () => {
  const all = {
    text: 'Sell parts in June',
    when: 'later',
    result: 'Launch the app',
    seen: 'Happier customers',
  };
  const lines = [feature('launch'), NO_NUMBER, date('June')];
  expect(linesWith(all)).toEqual(lines);
  expect(linesWith({ ...all, keep: 'The board says so' })).toEqual(lines);
});
