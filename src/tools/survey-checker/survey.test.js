import { expect, test } from 'vitest';
import { surveyText } from './survey.js';
import { MUSEUM, surveyOf } from './testSurvey.js';

test('AC-29: the numbered questions, each with its answers on their own lines', () => {
  expect(surveyText(MUSEUM).trimEnd()).toBe(`1. How did you get here?
   - On foot
   - Bike
   - Car
   - Bus or train
   - Other

2. How old are you?
   - Under 18
   - 18-34
   - 35-64
   - 65 or older

3. How was the wait at the door?
   - Very good
   - Good
   - Okay
   - Bad
   - Very bad

4. Which day did you come?
   - Saturday
   - Sunday

5. What would have made it better?
   Answer in your own words.`);
});

test('R16: more than one answer says so, and an open question shows no answers', () => {
  expect(
    surveyText(
      surveyOf([
        {
          text: 'What did you buy?',
          kind: 'several',
          answers: 'Bread, white; =Cake; None',
        },
        { text: 'Why?', kind: 'words', answers: 'Cheap, Close' },
      ]),
    ).trimEnd(),
  ).toBe(`1. What did you buy?
   Choose all that apply.
   - Bread, white
   - =Cake
   - None

2. Why?
   Answer in your own words.`);
});

test.each([
  ['no questions', []],
  ['no question with text', [{}, { text: '  ', answers: 'Yes, No' }]],
])('R16: with %s there is nothing', (_, rows) => {
  expect(surveyText(surveyOf(rows))).toBe('');
});
