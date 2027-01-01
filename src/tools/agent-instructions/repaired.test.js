// What the closed questions and the testers found.
import { expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { actionsIn, needsStop } from './undo.js';

const wordsOf = (step) => actionsIn(step).map(({ word }) => word);

test.each([
  'Work out the average length of a call, message and chat',
  'Use short sentences, clear headings and a friendly tone',
  'End with a line for my name, sign and date',
])('"%s" does nothing', (step) => expect(wordsOf(step)).toEqual([]));
test.each([
  ['Read the file, message the team and stop', 'message'],
  ['Finish the call, message Ann and close', 'message'],
  ['Check the list, clear the headings', 'clear'],
  ['Read the contract, sign and date it', 'sign'],
  ['Fill in my name, sign and date the contract', 'sign'],
])('"%s" still does', (step, word) => expect(wordsOf(step)).toEqual([word]));

const withNever = (step, never) => {
  const item = {
    ...createItem(sheet, 'a', '2027-01-01T00:00:00.000Z'),
    steps: [newRow(sheet, 'steps', 's1', { step, undo: 'no' })],
    nevers: [newRow(sheet, 'nevers', 'n1', { never })],
  };
  return needsStop(item, item.steps[0]);
};
const NEVER = 'Transfer money before Ruben has given his approval';
test.each([
  ['Transfer the gift to the savings account', false],
  ['Transfer the fees', false],
  ['Transfer the website to the new owner', true],
  ['Transfer the account to Kim', true],
])('a limit for money, and "%s": still needs a stop is %s', (step, needs) =>
  expect(withNever(step, NEVER)).toBe(needs),
);
