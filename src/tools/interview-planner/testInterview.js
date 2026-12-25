import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

export const WHO = 'The person at the front desk, on a busy Monday';

// An interview for the tests of this folder. goals: [text]. questions: [[text, for,
// why]], where for is the number of a goal. The ids are g1, g2 and q1, q2. parts:
// other fields, such as who.
export const interviewOf = (goals = [], questions = [], parts = {}) => ({
  ...createItem(sheet, 'interview', '2027-05-20T09:00:00.000Z'),
  title: 'Front desk of the clinic',
  who: WHO,
  goals: goals.map((text, index) =>
    newRow(sheet, 'goals', `g${index + 1}`, { text }),
  ),
  questions: questions.map(([text, goal, why = ''], index) =>
    newRow(sheet, 'questions', `q${index + 1}`, {
      text,
      goal: goal ? `g${goal}` : '',
      why,
    }),
  ),
  ...parts,
});

// The interview under "Exports" in the spec.
export const CLINIC = interviewOf(
  ['What makes people call', 'What goes wrong on a busy day'],
  [
    ['What was the last call you took about?', 1],
    ['Tell me about the last time the line was too long. What happened?', 2],
    [
      'Which calls could have been a message, and why?',
      1,
      'The second part only asks for an example',
    ],
  ],
);
