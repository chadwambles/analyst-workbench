// What the closed questions and the testers found.
import { expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { write } from './make.js';
import {
  actionsIn,
  isStop,
  needsStop,
  twoThings,
  waitsForYes,
} from './undo.js';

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

test.each([
  ["Don't ask me", false],
  ['Just do it', false],
  ['Go on without asking', false],
  ['Please be careful', false],
  ['Double check the numbers', false],
  ["Show me the list. When I don't answer in an hour, go on", false],
  ['Be careful, and show me the list', true],
  ['Ask me', true],
  // "Wait for a clear yes" goes behind it.
  ['Wait 10 minutes', true],
])('"Stop first: %s" is a stop: %s', (text, is) =>
  expect(isStop(text)).toBe(is),
);
test.each([
  ['Wait 10 minutes', false],
  ['Wait until the export is done', false],
  ['Wait for a clear yes', true],
  ['Show me the email, and wait for my OK', true],
])('"%s" waits for a yes: %s', (text, does) =>
  expect(waitsForYes(text)).toBe(does),
);
test.each([
  ['ok', true],
  ['It was agreed', true],
  ['The report goes to me only', false],
])('agreed, "%s": still asks what: %s', (why, needs) => {
  const item = {
    ...createItem(sheet, 'a', '2027-01-01T00:00:00.000Z'),
    steps: [
      newRow(sheet, 'steps', 's1', { step: 'Send it', undo: 'agreed', why }),
    ],
  };
  expect(needsStop(item, item.steps[0])).toBe(needs);
});
test.each([
  ['Send the report and delete the old one', ['send', 'delete']],
  ['Send the report and email the list', null],
  ['Count the rows', null],
])('the two things of "%s"', (step, two) =>
  expect(twoThings(step)).toEqual(two),
);

const madeWith = (parts) =>
  write(
    { ...createItem(sheet, 'a', '2027-01-01T00:00:00.000Z'), ...parts },
    'text',
  );
test.each([
  ["Don't delete photos", '- Delete photos'],
  ['Never open mail', '- Open mail'],
  ['No jokes', '- Jokes'],
  ['It may never pay', '- Pay'],
  ['name a customer', '- name a customer'],
])('"%s" stands under "Never do this" as "%s"', (never, line) =>
  expect(
    madeWith({ nevers: [newRow(sheet, 'nevers', 'n1', { never })] }),
  ).toContain(`## Never do this\n\n${line}\n`),
);
test.each([
  ['Then send it', 'After the yes: Then send it.'],
  ['iPhone orders: cancel them', 'After the yes: iPhone orders: cancel them.'],
  ['Send it', 'Then send it.'],
])('"%s" after its stop', (step, words) =>
  expect(
    madeWith({
      steps: [
        newRow(sheet, 'steps', 's1', {
          step,
          undo: 'no',
          stop: 'Wait 10 minutes',
        }),
      ],
    }),
  ).toContain(
    `STOP: Wait 10 minutes. Wait for a clear yes. A yes is only for what was shown. ${words}`,
  ),
);
