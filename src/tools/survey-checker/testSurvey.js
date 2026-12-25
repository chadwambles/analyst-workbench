import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A survey for the tests of this tool. Each question is an object with its parts,
// and their ids are q1, q2.
export const surveyOf = (rows, title = 'Shop') => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  questions: rows.map((row, index) =>
    newRow(sheet, 'questions', `q${index + 1}`, row),
  ),
});

// The survey under "Exports" in the spec.
export const MUSEUM = surveyOf(
  [
    {
      text: 'How did you get here?',
      answers: 'On foot, Bike, Car, Bus or train, Other',
    },
    {
      text: 'How old are you?',
      answers: 'Under 18, 18-34, 35-64, 65 or older',
    },
    {
      text: 'How was the wait at the door?',
      kind: 'scale',
      answers: 'Very good, Good, Okay, Bad, Very bad',
    },
    {
      text: 'Which day did you come?',
      answers: 'Saturday, Sunday',
      keep: 'We are only open on those two days',
    },
    { text: 'What would have made it better?', kind: 'words' },
  ],
  'After a visit to the museum',
);
export const MUSEUM_TEXT = `## After a visit to the museum

| Question | Kind | Answers | Keep it because | Found |
| --- | --- | --- | --- | --- |
| How did you get here? | Choose one | On foot, Bike, Car, Bus or train, Other |  |  |
| How old are you? | Choose one | Under 18, 18-34, 35-64, 65 or older |  |  |
| How was the wait at the door? | Scale | Very good, Good, Okay, Bad, Very bad |  |  |
| Which day did you come? | Choose one | Saturday, Sunday | We are only open on those two days | No way out |
| What would have made it better? | In their own words |  |  |  |
`;
