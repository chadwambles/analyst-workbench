import { expect, test } from 'vitest';
import { answersOf } from './answers.js';

test.each([
  ['nothing', '', []],
  ['only spaces', '  \n ', []],
  ['only commas', ' , , ', []],
  ['only semicolons', ' ; ;', []],
  ['one', 'Bike', ['Bike']],
  ['commas', 'Bike, Car,Bus', ['Bike', 'Car', 'Bus']],
  ['AC-12: a semicolon', 'Yes, on foot; No', ['Yes, on foot', 'No']],
  [
    'commas in numbers',
    'Under $25,000, $25,000-$49,999,$50,000 or more, 1,2,30',
    ['Under $25,000', '$25,000-$49,999', '$50,000 or more', '1', '2', '30'],
  ],
  ['a semicolon at the end', 'Yes, on foot;', ['Yes, on foot']],
  ['spaces around them', '  Very good ,  Bad  ', ['Very good', 'Bad']],
  ['empty ones between commas', ',Bike,, ,Car,', ['Bike', 'Car']],
  ['empty ones between semicolons', ';a, b;; ;c;', ['a, b', 'c']],
  ['the same one twice', 'Often, often', ['Often', 'often']],
  [
    'odd text',
    '=1+1, +2, -3, @home, Le caf\u00e9, \u{1F680}',
    ['=1+1', '+2', '-3', '@home', 'Le caf\u00e9', '\u{1F680}'],
  ],
  ['a very long one', 'x'.repeat(1000), ['x'.repeat(1000)]],
])('R7: %s', (_, answers, list) => {
  expect(answersOf({ id: 'q1', text: 'Why?', kind: 'one', answers })).toEqual(
    list,
  );
});
