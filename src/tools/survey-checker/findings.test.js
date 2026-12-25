import { describe, expect, test } from 'vitest';
import { newRow } from '../../lib/sheet/work.js';
import { linesOf } from './findings.js';
import { sheet } from './logic.js';

const TWO =
  'Asks two things. What does someone say if their answer is different for each one?';
const NO_WAY_OUT =
  'No way out. What does someone choose when none of the answers fit?';
const leads = (words) =>
  `Gives the answer away: "${words}". How would you ask it if you didn't know?`;
const overlap = (number, one, other) =>
  `${number} fits in two answers: "${one}" and "${other}".`;
const gap = (from, to) => `Nothing fits between ${from} and ${to}.`;

const find = (parts) =>
  linesOf(newRow(sheet, 'questions', 'q1', { text: 'What is it?', ...parts }));
const findText = (text) => find({ text, kind: 'words' });
const findIn = (answers, kind = 'one') => find({ answers, kind });

const AGREE = 'Strongly disagree, Disagree, Neutral, Agree, Strongly agree';
const HOW_GOOD = 'Very good, Good, Okay, Bad, Very bad';

test.each(['', '   ', '\n\t'])('R8: the text %j has no findings', (text) => {
  expect(find({ text, answers: 'Bike, Car' })).toEqual([]);
});

test('AC-27: a line for each kind, in the order of the statuses', () => {
  const text = 'How great is the price and quality?';
  expect(find({ text, answers: '18-25, 25-34, 40+' })).toEqual([
    leads('how great'),
    TWO,
    overlap(25, '18-25', '25-34'),
    gap(34, 40),
  ]);
  expect(
    find({ text, kind: 'scale', answers: 'Good, Very good, Bad' }),
  ).toEqual([
    leads('how great'),
    TWO,
    'The scale is uneven: 2 positive answers and 1 negative one.',
  ]);
  expect(find({ text, answers: 'High, Low' })).toEqual([
    leads('how great'),
    TWO,
    NO_WAY_OUT,
  ]);
});

test('AC-25: a reason changes nothing in what is found', () => {
  expect(find({ answers: 'Bike, Car', keep: 'Only those two' })).toEqual([
    NO_WAY_OUT,
  ]);
});

describe('R9: the starts that are common in a scale', () => {
  test.each([
    ['AC-15', 'How satisfied are you with your visit?', HOW_GOOD],
    ['R9', 'Do you agree that the store is clean?', AGREE],
    ['R9', 'DO YOU AGREE that the store is clean?', AGREE],
    ['R9', 'How happy are you with it?', HOW_GOOD],
    ['R9', 'How likely are you to come back?', 'Likely, Unlikely'],
  ])('%s: "%s" is fine with answers', (_, text, answers) => {
    expect(find({ text, kind: 'scale', answers })).toEqual([]);
  });

  test.each(['easy', 'difficult', 'hard', 'useful', 'helpful', 'important'])(
    '"how %s" is fine when the answers have both sides',
    (word) => {
      const text = `How ${word} was it?`;
      const leading = leads(`how ${word}`);
      expect(find({ text, kind: 'scale', answers: HOW_GOOD })).toEqual([]);
      expect(find({ text, kind: 'scale', answers: 'Good, Bad' })).toEqual([]);
      for (const answers of ['', 'Good, Okay', 'Bad, Okay', '1, 2, 3'])
        expect(find({ text, kind: 'scale', answers })).toContain(leading);
    },
  );

  test.each([
    ['one answer', { kind: 'scale', answers: 'Agree' }],
    ['no answers', { kind: 'scale', answers: '' }],
    ['their own words', { kind: 'words', answers: '' }],
  ])('"do you agree" is found with %s', (_, parts) => {
    expect(
      find({ text: 'Do you agree that it is clean?', ...parts }),
    ).toContain(leads('do you agree'));
  });

  test.each([
    ['Do you agree that it is clean, right?', 'right'],
    ['How likely are you to come back, of course?', 'of course'],
    ['Would you agree that it is clean?', 'would you agree'],
    ['Is it clean, or do you agree that it is not?', 'do you agree'],
    ['How great was it?', 'how great'],
  ])('other words are still found: %s', (text, words) => {
    expect(find({ text, kind: 'scale', answers: AGREE })).toContain(
      leads(words),
    );
  });
});

describe('R10: "and" between two things people rate', () => {
  const THINGS =
    'fast quick easy clear clean friendly helpful useful cheap safe reliable simple accurate polite professional fresh tasty good nice comfortable price prices quality service staff food delivery speed support website app store'.split(
      ' ',
    );
  const isTwo = (text, kind = 'one') =>
    find({ text, kind, answers: 'Yes, No' }).includes(TWO);

  test.each(THINGS)('"%s" counts on both sides', (word) => {
    const other = word === 'quality' ? 'price' : 'quality';
    expect(isTwo(`Do you like the ${word} and ${other} here?`)).toBe(true);
    expect(isTwo(`Do you like the ${other} and ${word} here?`)).toBe(true);
    expect(isTwo(`Do you like the ${word} and pepper here?`)).toBe(false);
    expect(isTwo(`Do you like the salt and ${word} here?`)).toBe(false);
    expect(isTwo(`Do you like the x${word} and ${other} here?`)).toBe(false);
    expect(isTwo(`Do you like the ${other} and ${word}x here?`)).toBe(false);
  });

  test.each([
    ['AC-16', 'How do you rate the price and quality?', true],
    ['AC-16', 'How do you rate the salt and pepper?', false],
    ['R10', 'Do you pay with cash and/or cards?', true],
    ['R10', 'HOW DO YOU RATE THE PRICE AND QUALITY?', true],
    ['R10', 'How do you rate the price?', false],
  ])('%s: %s', (_, text, expected) => {
    for (const kind of ['one', 'several', 'scale']) {
      expect(isTwo(text, kind)).toBe(expected);
    }
  });

  test.each([
    'How do you rate the price and quality?',
    'Do you pay with cash and/or cards?',
  ])('an open question is fine: %s', (text) => {
    expect(findText(text)).toEqual([]);
  });
});

describe('R11: number ranges', () => {
  test.each([
    ['AC-17', '18-25, 25-34, 35 or older', [overlap(25, '18-25', '25-34')]],
    ['AC-18', 'Under 18, 18-24, 30-64, 65+', [gap(24, 30)]],
    ['AC-19', 'Under 18, 18-34, 35-64, 65 or older', []],
    ['AC-20', 'Less than 1,000; 1,000 to 4,999; 5,000 or more', []],
    ['over 65 beside 65 or less', '65 or less, over 65', []],
    ['over 24 beside 18-24', '18-24, over 24', []],
    ['nobody under 18', '18-24, 25-34', []],
    ['another order', '65+, 18-34, Under 18, 35-64', []],
    [
      'an overlap and a gap',
      '18-25, 25-34, 40+',
      [overlap(25, '18-25', '25-34'), gap(34, 40)],
    ],
    [
      'one range inside another',
      '0-100, 10-20, 101+',
      [overlap(10, '0-100', '10-20')],
    ],
    ['numbers alone', '0, 1, 2, 3 or more', []],
    ['a number that is left out', '0, 1, 3 or more', [gap(1, 3)]],
    ['a number twice', '0, 1, 2, 2 or more', [overlap(2, '2', '2 or more')]],
    ['the largest numbers', '0-999,999,999; 1,000,000,000 or more', []],
  ])('%s: %s', (_, answers, lines) => {
    expect(findIn(answers)).toEqual(lines);
  });

  // [form, what goes on from it, what overlaps, the first number in both, what
  // leaves a gap]
  test.each([
    ['18-24', '25-30', '24-30', 24, '26-30'],
    ['18 to 24', '25-30', '24-30', 24, '26-30'],
    ['from 18 to 24', '25-30', '24-30', 24, '26-30'],
    ['under 18', '18-30', '17-30', 17, '19-30'],
    ['less than 18', '18-30', '17-30', 17, '19-30'],
    ['below 18', '18-30', '17-30', 17, '19-30'],
    ['fewer than 18', '18-30', '17-30', 17, '19-30'],
    ['<18', '18-30', '17-30', 17, '19-30'],
    ['up to 18', '19-30', '18-30', 18, '20-30'],
    ['18 or less', '19-30', '18-30', 18, '20-30'],
    ['18 or fewer', '19-30', '18-30', 18, '20-30'],
    ['18 or younger', '19-30', '18-30', 18, '20-30'],
    ['at most 18', '19-30', '18-30', 18, '20-30'],
    ['18', '19-30', '18-30', 18, '20-30'],
  ])('"%s" ends where the spec says', (form, next, same, number, later) => {
    expect(findIn(`${form}; ${next}`)).toEqual([]);
    expect(findIn(`${form}; ${same}`)).toEqual([overlap(number, form, same)]);
    expect(findIn(`${form}; ${later}`)).toEqual([
      expect.stringMatching(/^Nothing fits between \d+ and \d+\.$/),
    ]);
    // In any letter case, as in "Under 18".
    expect(findIn(`${form.toUpperCase()}; ${next}`)).toEqual([]);
  });

  test.each([
    ['over 65', '60-65', '60-66', 66, '60-64'],
    ['more than 65', '60-65', '60-66', 66, '60-64'],
    ['above 65', '60-65', '60-66', 66, '60-64'],
    ['>65', '60-65', '60-66', 66, '60-64'],
    ['65+', '60-64', '60-65', 65, '60-63'],
    ['65 or older', '60-64', '60-65', 65, '60-63'],
    ['65 or more', '60-64', '60-65', 65, '60-63'],
    ['65 and over', '60-64', '60-65', 65, '60-63'],
    ['at least 65', '60-64', '60-65', 65, '60-63'],
  ])('"%s" starts where the spec says', (form, last, same, number, sooner) => {
    expect(findIn(`${last}; ${form}`)).toEqual([]);
    expect(findIn(`${same}; ${form}`)).toEqual([overlap(number, same, form)]);
    expect(findIn(`${sooner}; ${form}`)).toEqual([
      expect.stringMatching(/^Nothing fits between \d+ and \d+\.$/),
    ]);
    expect(findIn(`${last}; ${form.toUpperCase()}`)).toEqual([]);
  });

  test.each([
    ['$0-$10; $11-$20', '$0-$10; $10-$20'],
    ['0%-10%; 11%-20%', '0%-10%; 10%-20%'],
    ['0-10 years; 11-20 years', '0-10 years; 10-20 years'],
    ['1-10 days; 11 days or more', '1-10 days; 10 days or more'],
    ['1,000-4,999; 5,000-9,999', '1,000-5,000; 5,000-9,999'],
  ])('a sign, a word or a comma: "%s"', (good, bad) => {
    expect(findIn(good)).toEqual([]);
    const [one, other] = bad.split('; ');
    const [line, ...rest] = findIn(bad);
    // The spec does not say whether the number keeps its sign or its comma.
    expect(line).toMatch(/^\$?(10|5,?000)%? fits in two answers: /);
    expect(line).toContain(`: "${one}" and "${other}".`);
    expect(rest).toEqual([]);
  });

  test.each([
    ['0-1.5; 1.6-3', []],
    ['0-1.5; 1.7-3', [gap(1.5, 1.7)]],
    ['0-1.5; 1.5-3', [overlap(1.5, '0-1.5', '1.5-3')]],
    // The step is 0.1 here, so 1.1 fits nowhere.
    ['0-1; 2-2.5', [gap(1, 2)]],
    ['0-1.25; 1.26-2', []],
    ['0-1.25; 1.3-2', [gap(1.25, 1.3)]],
  ])('with decimals the step is smaller: %s', (answers, lines) => {
    expect(findIn(answers)).toEqual(lines);
  });

  test.each([
    ['one answer of another kind', '18-25, 25-34, Young'],
    ['ways out beside it', "18-25, 25-34, Young, Other, Don't know"],
  ])('%s does not stop it', (_, answers) => {
    expect(findIn(answers)).toEqual([overlap(25, '18-25', '25-34')]);
  });

  test.each([
    ['two answers of another kind', '18-25, 25-34, Young, Old'],
    ['only one range', '18-25, Older'],
  ])('with %s it is no list of ranges', (_, answers) => {
    expect(findIn(answers)).toEqual([NO_WAY_OUT]);
  });

  test('it also looks at "Choose all that apply", and not at their own words', () => {
    expect(findIn('18-25, 25-34', 'several')).toEqual([
      overlap(25, '18-25', '25-34'),
    ]);
    expect(findIn('18-25, 25-34', 'words')).toEqual([]);
  });
});

describe('R11: what people really write', () => {
  test.each([
    ['1-5 years, 5+ years', 5],
    ['1-5 years, 5 or more years', 5],
    ['18 to 25 years old, 25 to 34 years old', 25],
    ['1-2 times a week, 2-3 times a week', 2],
    ['\u226418, 18-24', 18],
    ['18-24, \u226524', 24],
    ['<=18, 18-24', 18],
    ['18-24, >=24', 24],
    ['Ages 18-25, Ages 25-34', 25],
    ['Before 1981, 1980-1999', 1980],
    ['1980-2000, 2000 or later', 2000],
    ['1980 or earlier, 1980-1999', 1980],
    ['1980-1999, Since 1999', 1999],
    ['1980-2001, After 2000', 2001],
    ['1 through 5, 5 through 10', 5],
    ['1 or 2, 2 or 3', 2],
    ['between 1 and 5, 5-10', 5],
    ['18\u201325, 25\u201334', 25],
    ['25-18, 25-34', 25],
    ['Under 18, Under 20', 17],
    ['Under $25,000, $24,000-$49,999', '24,000'],
    ['$0-$500K, $500K-$1M', 500000],
    ['$1-$5M, $5M-$10M', 5000000],
    ['$500-$5K, $5K-$10K', 5000],
    ['1-5 million, 5-10 million', 5000000],
  ])('"%s" overlaps', (answers, number) => {
    const [one, other] = answers.split(', ');
    expect(findIn(answers)).toEqual([overlap(number, one, other)]);
  });

  test.each([
    'Under 30 minutes, 30-60 minutes, 1-2 hours, Over 2 hours',
    'Up to 6 months, 1-2 years, 3 years or more',
    '9am-12pm, 12pm-3pm',
    '1 day, 2-3 days, 4+ days',
    'Under $25,000, $25,000-$49,999, $50,000 or more',
    'Before 1980, 1980-1999, 2000 or later',
    '1 or 2, 3 or 4, 5 or more',
    '5, 10, 15, 20',
    '16GB, 32GB, 64GB',
    '1 time a week, 2-3 times a week, 4 or more times a week',
  ])('"%s" is fine', (answers) => {
    expect(findIn(answers)).toEqual([]);
  });
});

describe('R12: scales', () => {
  const GOOD =
    'excellent, outstanding, perfect, amazing, very good, good, great, very satisfied, satisfied, somewhat satisfied, very happy, happy, very easy, easy, somewhat easy, strongly agree, agree, somewhat agree, very likely, likely, somewhat likely, definitely, probably, much better, better, very useful, useful, very important, important, always, often, very often';
  const MIDDLE =
    'neutral, neither, neither agree nor disagree, neither satisfied nor dissatisfied, average, ok, okay, fair, same, about the same, sometimes, no opinion';
  const BAD =
    'terrible, awful, very poor, poor, very bad, bad, very dissatisfied, dissatisfied, somewhat dissatisfied, very unhappy, unhappy, very hard, hard, very difficult, difficult, somewhat difficult, strongly disagree, disagree, somewhat disagree, very unlikely, unlikely, somewhat unlikely, definitely not, probably not, much worse, worse, not useful, not very useful, not at all useful, not important, not very important, never, rarely, seldom, not satisfied, not at all satisfied, not likely';

  test.each(GOOD.split(', '))('"%s" is good', (word) => {
    for (const answer of [word, word.toUpperCase()]) {
      expect(findIn(`${answer}, Purple`, 'scale')).toEqual([
        'The scale is uneven: 1 positive answer and 0 negative ones.',
      ]);
    }
  });
  test.each(BAD.split(', '))('"%s" is bad', (word) => {
    for (const answer of [word, word.toUpperCase()]) {
      expect(findIn(`${answer}, Purple`, 'scale')).toEqual([
        'The scale is uneven: 0 positive answers and 1 negative one.',
      ]);
    }
  });
  test.each(MIDDLE.split(', '))('"%s" is in the middle', (word) => {
    expect(findIn(`${word}, Purple`, 'scale')).toEqual([]);
  });

  test.each([
    [
      'AC-21',
      'Excellent, Very good, Good, Poor',
      '3 positive answers and 1 negative one',
    ],
    ['R12', 'Good, Bad, Very bad', '1 positive answer and 2 negative ones'],
    [
      'R12',
      'Always, Often, Sometimes, Never',
      '2 positive answers and 1 negative one',
    ],
  ])('%s: "%s" leans, also with "Choose one"', (_, answers, words) => {
    const line = `The scale is uneven: ${words}.`;
    expect(findIn(answers, 'scale')).toEqual([line]);
    expect(findIn(answers, 'one')).toEqual([line]);
    expect(findIn(answers, 'several')).toEqual([]);
  });

  test.each([
    ['AC-22', HOW_GOOD],
    ['R12', AGREE],
    ['R12', 'Good, Bad'],
    ['R12', 'Good, Purple, Bad, Green'],
    ['R12', 'Good, Bad, Neutral, Average'],
    ['R12', '1, 2, 3, 4, 5'],
    ['R12', 'Bike, Car'],
    ['R12', 'Very satisfied, Satisfied, Unsatisfied, Very unsatisfied'],
    ['R12', 'Very likely, Likely, Not likely, Not at all likely'],
    ['R12', 'Extremely clear, Somewhat clear, Not so clear, Not at all clear'],
    ['R12', 'Daily, Weekly, Monthly, Never'],
  ])('%s: "%s" does not lean', (_, answers) => {
    expect(findIn(answers, 'scale')).toEqual([]);
  });

  test('with "Choose one", two answers of the table are no scale', () => {
    expect(findIn('Good, Very good, Purple')).toEqual([NO_WAY_OUT]);
    // A middle one is in the table too.
    expect(findIn('Good, Very good, Okay')).toEqual([
      'The scale is uneven: 2 positive answers and 0 negative ones.',
    ]);
  });
});

describe('R13: a way out', () => {
  test.each([
    'Other',
    'None',
    'Neither',
    "Doesn't apply",
    'Does not apply',
    'Not applicable',
    'N/A',
    "Don't know",
    'Do not know',
    'Not sure',
    'Prefer not',
    'No opinion',
    'Something else',
    'Never',
    'Nothing',
    'No one',
    'Nobody',
    'All of them',
    'Both',
    'None of these',
    "I don't know yet",
    'OTHER, which one?',
  ])('"%s" is one', (answer) => {
    for (const kind of ['one', 'several']) {
      expect(findIn(`Bike; Car; ${answer}`, kind)).toEqual([]);
    }
  });

  test.each([
    ['AC-23', 'Bike, Car, Bus'],
    ['R13', 'Bike, Another bike'],
    ['R13', 'Bike, Nonetheless'],
    ['R13', 'Bike, Bothered'],
    ['R13', 'Yes, No, Maybe, Later'],
    ['R13', 'Yes, Later'],
  ])('%s: "%s" has none', (_, answers) => {
    expect(findIn(answers)).toEqual([NO_WAY_OUT]);
    expect(findIn(answers, 'several')).toEqual([NO_WAY_OUT]);
  });

  test.each([
    ['AC-24', 'Yes, No', 'one'],
    ['R13', 'no, yes', 'one'],
    ['R13', 'Yes, No, Maybe', 'one'],
    ['R13', '1-2, 3-4', 'one'],
    ['R13', '1, 2', 'several'],
    ['R13', 'Good, Okay, Bad', 'one'],
    ['R13', 'Good, Okay, Bad', 'several'],
    ['R13', 'Bike, Car', 'scale'],
    ['R13', 'Bike, Car', 'words'],
  ])('%s: "%s" with "%s" needs none', (_, answers, kind) => {
    expect(findIn(answers, kind)).toEqual([]);
  });
});
