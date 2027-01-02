import { expect, test } from 'vitest';
import { missingIn, plainAmount, whatMatters, workedOut } from './cost.js';
import { highIn, numbersOf, readNumber } from './guesses.js';
import { counts, newEstimate, problemOf, problemOfGuess } from './logic.js';
import { aboutCost, costRows, matterLines } from './says.js';
import { hasDecimalComma, newAmounts } from './sheet.js';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// What the checks of the finished tool showed.
function estimate(numbers, more) {
  let nr = 0;
  const amounts = newAmounts(() => `g${(nr += 1)}`).map((row) => {
    const own = numbers[row.what] ?? '0';
    const [low, likely, high] = Array.isArray(own) ? own : ['', own, ''];
    return { ...row, low, likely, high };
  });
  return {
    ...createItem(sheet, 'a', ''),
    pay: 'tokens',
    unit: 'tokens',
    several: 'no',
    currency: 'USD',
    priceIn: '1.75',
    priceOut: '7.30',
    hour: '40',
    checked: '100',
    amounts,
    ...more,
  };
}

test('low is never too high while there is no likely number', () => {
  const item = estimate({ people: ['10', '', ''] });
  expect(highIn(item, 'people')).toBeNull();
  expect(problemOfGuess(item, 'people')).toBeNull();
  const both = estimate({ people: ['10', '5', ''] });
  expect(problemOfGuess(both, 'people')).toEqual({
    part: 'low',
    words: 'Low is higher than likely.',
  });
});

test('an exact half is rounded up', () => {
  const item = estimate(
    {
      people: ['500', '1,000', '3,000'],
      uses: ['1', '1.5', '3'],
      in: '500',
      out: '500',
      instructions: '1,500',
      cached: '100',
      minutes: '4',
    },
    { priceCached: '0.17', priceWrite: '2.19' },
  );
  expect(costRows(item)[1].slice(1, 3)).toEqual(['2.00', '5.99']);
  expect(plainAmount(1.005)).toBe('1.01');
  expect(plainAmount(0.1 + 0.2)).toBe('0.30');
});

test('a guess that makes no difference is not one to find out more about', () => {
  const item = estimate(
    { people: '10', uses: '2', in: '1,000,000', minutes: ['1', '2', '3'] },
    { checked: '0' },
  );
  expect(whatMatters(item)).toEqual([]);
  const { lines, under } = matterLines(item);
  expect(lines).toEqual([]);
  expect(under).toContain('Minutes to check one answer');
  expect(under).not.toContain('Find out more');
});

test('nobody checks is said, and not "with the time to check"', () => {
  const item = estimate({ people: '10', uses: '2', in: '1,000,000' });
  expect(counts(item)[0]).toMatchObject({
    count: 'USD 35.00',
    words: 'a month, likely, and nobody checks',
  });
  expect(aboutCost(item)).toEqual([
    'None of your 3 guesses has a low and a high. They count as exact, so the real cost can be much further from likely than this shows.',
    'With twice as many people, 20, a month costs USD 70.00, likely.',
  ]);
});

test('a comma after a lone zero is never a thousand', () => {
  for (const typed of ['0,150', '0,15', '1.234,56', '00,150']) {
    expect(readNumber(typed)).toBeNull();
    expect(hasDecimalComma(typed)).toBe(true);
    expect(problemOf(typed)).toContain('comma');
  }
  expect(problemOf('1.234,56')).toContain('Write 1234.56.');
  expect(readNumber('1,500')).toBe(1500);
  expect(hasDecimalComma('1,500')).toBe(false);
});

test('one missing price counts once', () => {
  const item = estimate(
    { people: '1', uses: '1', in: '1', cached: '10' },
    { priceCached: '0.31', priceIn: '' },
  );
  expect(missingIn(item)).toEqual(['priceIn']);
  expect(missingIn({ ...item, priceIn: '1', priceWrite: 'x' })).toEqual([
    'priceWrite',
  ]);
});

test('3.0 steps are 3 steps', () => {
  const item = estimate({ steps: '3.0' }, { several: 'yes' });
  expect(numbersOf(item, 'steps').likely).toBe(3);
  expect(
    numbersOf(estimate({ steps: '3.5' }, { several: 'yes' }), 'steps').likely,
  ).toBeNull();
});

test('few guesses with a low and a high is said, and enough of them is not', () => {
  const ofFew = (parts) =>
    aboutCost(
      estimate({ people: '10', uses: '2', in: '9', out: '9', ...parts }),
    ).filter((words) => words.includes('exact'));
  expect(ofFew({ uses: ['1', '2', '3'] })).toEqual([
    'Only 1 of your 4 guesses has a low and a high. The others count as exact, so the real cost can be much further from likely than this shows.',
  ]);
  expect(ofFew({ uses: ['1', '2', '3'], in: ['1', '9', '20'] })).toEqual([]);
});

test('an empty share that is checked stays empty in a file', () => {
  expect(newEstimate({}, () => 'a').checked).toBe('100');
  const item = createItem(sheet, 'a', '');
  expect(item.checked).toBe('');
  const read = fromText(
    sheet,
    `## Mail\n\n- **How you pay:** For each person and month\n\n| Guess | Likely |\n| --- | --- |\n| People | 3 |\n| Minutes to check one answer | 4 |\n`,
  );
  expect(read.found[0].value.checked).toBe('');
});

test('the bar has room for huge amounts', () => {
  const month = (price) =>
    counts(
      estimate({ people: '1,000' }, { pay: 'person', pricePerson: price }),
    )[0].count;
  expect(month('1,234.5')).toBe('USD 1,234,500');
  expect(month('1234567890')).toBe('USD 1.235 trillion');
  expect(month('1234567890123')).toBe('USD more than a million billion');
});

test('a sum done again with the numbers in it gives the result', () => {
  const item = estimate(
    { people: '1000000', uses: '1', minutes: '11' },
    { pay: 'person', pricePerson: '0', hour: '55', checked: '100' },
  );
  const { sum, result } = workedOut(item).at(-1);
  const [month, twelve] = sum
    .split(' × ')
    .map((typed) => Number(typed.replaceAll(',', '')));
  expect(twelve).toBe(12);
  expect((month * 12).toFixed(2)).toBe('121000000.00');
  expect(result).toBe('121,000,000');
  expect(plainAmount(152415666514.26)).toBe('152,415,666,514.26');
});

test('somebody checks, also when an hour costs nothing', () => {
  const item = estimate(
    { people: '10', uses: '2', in: '1,000,000', minutes: '4' },
    { hour: '0', checked: '10' },
  );
  expect(counts(item)[0].words).toBe('a month, likely, with the time to check');
});

test('a file of its own has no column that is not used', () => {
  const item = estimate(
    { people: '10', uses: '2', in: '9' },
    { title: 'Mail' },
  );
  const read = fromCsv(
    sheet,
    toCsv(
      csvColumns(sheet),
      csvRows(sheet, { estimates: [item], selectedId: null }),
    ),
  );
  expect(read.unused).toEqual([]);
});

test('a note that starts like a result is not one', () => {
  const block = (line) =>
    `## Mail\n\n| Guess | Likely |\n| --- | --- |\n| People | 3 |\n\n${line}\n`;
  const outside = (line) =>
    /not part of/.test(fromText(sheet, block(line)).found[0].problem);
  expect(outside('Together: ask Sam if this is right')).toBe(true);
  expect(outside('Together')).toBe(true);
  expect(outside('Together: USD 412.00')).toBe(false);
  expect(outside('Together: USD 412.00 a month.')).toBe(false);
  expect(
    outside('**A month, from low to high:** USD 1.00 to USD 2,000.50'),
  ).toBe(false);
});

test('one guess is not "none of your 1 guesses"', () => {
  const item = estimate({ people: '50' }, { pay: 'person', pricePerson: '20' });
  expect(aboutCost(item).join(' ')).not.toContain('guesses');
});
