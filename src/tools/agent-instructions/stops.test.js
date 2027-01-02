// What stops a step: rule R8 of specs/agent-instructions.md.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { asksFirst, isStop, needsStop, stopFor } from './undo.js';

const setOf = (steps, { stops = [], nevers = [] } = {}) => ({
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  steps: steps.map((parts, at) => newRow(sheet, 'steps', `s${at + 1}`, parts)),
  stops: stops.map((when, at) =>
    newRow(sheet, 'stops', `m${at + 1}`, { when }),
  ),
  nevers: nevers.map((never, at) =>
    newRow(sheet, 'nevers', `n${at + 1}`, { never }),
  ),
});
const byMoment = (step, when) =>
  stopFor(setOf([{ step, undo: 'no' }], { stops: [when] }), 's1');
const byLine = (step, never) =>
  stopFor(setOf([{ step, undo: 'no' }], { nevers: [never] }), 's1');

describe('a moment in "When to stop and ask"', () => {
  test.each([
    ['Send the report', 'Something is about to be sent'],
    ['Send the report', 'Something is about to be emailed'],
    ['Send the report', 'BEFORE YOU SEND ANYTHING'],
    ['Send the report', 'Every time you forward something'],
    ['Pay the supplier', 'The supplier is about to be paid'],
    ['Buy two licenses', 'Something will be bought'],
    ['Overwrite the file', 'Anything would be overwritten'],
    ['Drop the customers table', 'A customers table must be dropped'],
    ['Delete the old files', 'Files are going to be deleted'],
    ['Erase the drive', 'The drive has to be erased'],
    ['Submit the form', 'Something needs to be submitted'],
    ['Publish the page', 'The page gets published'],
    ['Send the cases to Ann', 'Before you send a case'],
    ['Transfer 500 euros to Ann', 'Before you transfer money'],
    ['Delete the files', 'Before you send, pay or delete anything'],
    ['Send the files', 'Before you send, pay or delete anything'],
    ['Notify the customer', 'Whenever it notifies somebody'],
    ['Delete the old files', "Before anything that can't be undone"],
    ['Delete the old files', 'Before you do something irreversible'],
    ['Move the stock to the shed', 'Before something that cannot be undone'],
    ['MOVE the stock to the shed', 'Before you move stock'],
    ['Publish the page', 'Before anything goes live'],
    ['Deploy the version', 'Before something goes online'],
    ['Pay the supplier', 'Before a payment'],
    ['Pay the supplier', 'BEFORE A PAYMENT'],
    ['Delete the files', 'Before every deletion'],
    ['Buy two licenses', 'Before each purchase'],
    ['Publish the page', 'Before the publication'],
    ['Transfer the money', 'Before any transfer'],
    ['Cancel the order', 'Before a cancellation'],
    ['Book a flight', 'Before bookings'],
    ['Send it and email Ann', 'Before you send anything'],
  ])('"%s" has one: "%s"', (step, when) =>
    expect(byMoment(step, when)).toEqual({ by: 'stops', id: 'm1' }),
  );
  test.each([
    ['Send the report', 'The letter is about to be sent'],
    ['Send the report', 'Something is about to be sent, if it is long'],
    ['Send the report', 'Something is about to be sent to the customer'],
    ['Send the report', 'Something is about to be deleted'],
    ['Send the report', 'The report is ready'],
    ['Send the report', 'Before you send the letter'],
    ['Send the report', 'Before you send, print the letter'],
    ['Send the report and delete the old one', 'Something is about to be sent'],
    ['Send the report and delete the old one', 'Before you send anything'],
    ['Delete the page', 'Before anything goes live'],
    ['Publish the page and delete the old one', 'Before anything goes live'],
    ['Move the stock', 'Before anything goes live'],
    ['Delete the file', 'Before a payment'],
    ['Pay the supplier and delete the bill', 'Before a payment'],
    ['Pay the supplier', 'Before a payment for the rent'],
    [
      'Delete the file',
      "Before something that can't be undone, if it is large",
    ],
    ['2026', "Before anything that can't be undone"],
    ['2026', 'Something is about to be sent'],
  ])('"%s" has none: "%s"', (step, when) => {
    expect(byMoment(step, when)).toBeNull();
  });
});

describe('a line in "What it may never do"', () => {
  test.each([
    ['Send the report', '  Send anything without my yes  '],
    ['Send the report', 'Send anything without asking first'],
    ['Delete the files', 'Delete files without asking the manager'],
    ['Delete the files', "Do anything that can't be undone without my yes"],
    ['Send the report', 'Send anything that I did not approve'],
    ['Send the report', "Send anything I haven't read"],
    ['Send the report', 'Send anything that we have not checked'],
    ['Send the report', 'Email anything before I have seen it'],
    ['Move the stock', 'Move stock until I say yes'],
  ])('"%s" has one: "%s"', (step, never) =>
    expect(byLine(step, never)).toEqual({ by: 'nevers', id: 'n1' }),
  );
  test.each([
    ['Send the report', 'Send anything without approval'],
    ['Send the report', 'Send the letter without my yes'],
    ['Send the report', 'Delete anything without my yes'],
    ['Send it and delete the old one', 'Send anything without my yes'],
    ['2026', 'Send anything without my yes'],
    ['Send the report', ''],
  ])('"%s" has none: "%s"', (step, never) =>
    expect(byLine(step, never)).toBeNull(),
  );
});

describe('an earlier step', () => {
  const ASK = { step: 'Show me the list and wait for my yes' };
  const DELETE = { step: 'Delete the old files' };
  const stop = (...steps) => stopFor(setOf(steps), `s${steps.length}`);
  test.each([
    ['one without a word of the list', { step: 'Move it', undo: 'no' }],
    ['one without an answer', { step: 'Send the report' }],
  ])('not when another action stands between them: %s', (_, between) =>
    expect(stop(ASK, between, DELETE)).toBeNull(),
  );
  test('not when it does something after it asks', () =>
    expect(
      stop({ step: 'Ask me for a yes, then send the report' }, DELETE),
    ).toBeNull());
  test('when it asks after what it does', () =>
    expect(
      stop({ step: 'Send the draft to Ann, then ask me for a yes' }, DELETE),
    ).toEqual({ by: 'earlier', id: 's1' }));
  test('the last one that asks', () =>
    expect(stop(ASK, ASK, { step: 'Count' }, DELETE)).toEqual({
      by: 'earlier',
      id: 's2',
    }));
  test('a step that is not there has none', () =>
    expect(stopFor(setOf([ASK]), 's9')).toBeNull());
});

describe('words in the step itself', () => {
  test.each([
    'Ask me first, then send the report',
    'Ask for a yes from the manager, then send it',
    'Ask me for a yes. If there is one, send the report',
    'If it is Monday, count the rows. Ask me for a yes, then send it',
    'Ask me for a yes, if so send it',
    'Check with me, then send the report',
    'Confirm it with Ana, then send the report',
    'Run it by me, then send it',
    'Run the report past the team lead, then send it',
    'Wait for my answer, then send the report',
    'Wait for me to agree, then send the report',
    'Show me the draft and wait, then send it',
    'Ask me if you may send it',
    'Ask the manager whether it can be sent, then send it',
    'Show me the email and ask if it is right, then send it',
    'Hold the email for approval, then send it',
    'After I have read it, send it',
    'If I say yes, send the report',
    'When I say so, send it',
    'On a yes, send it',
    'On a yes, send it. Then count the rows.',
    'Send it on a yes',
    'Send it if yes',
    'Send it when I tell you',
    'Count the rows. Send it after I say yes',
    'Send it only with my approval',
    'Send it, but not before I have said yes',
    'Send it after I approve what was there before',
  ])('"%s" asks', (step) => expect(asksFirst(step)).toBe(true));
  test.each([
    "Don't ask me for a yes, send the report",
    'No need to run it by me, send it',
    "Don't run it by me, send it",
    'Ask for a yes. Then send the report to the manager',
    'Send it, then ask me for a yes',
    'Send it, run it by me',
    'Send the report, then ask me first about the invoice',
    'If it is over $500, ask me first, then send it',
    'If it is over $500, ask me for a yes, then send it',
    'Ask me for a yes if it is over $500, then send it',
    'Ask me for a yes when the total is over $500, then send it',
    'Show me the draft and wait 10 minutes, then send it',
    'Wait for approval from the system, then send it',
    "If I don't say yes, send it",
    'Even if I say yes, send it',
    'When the export is approved, send it',
    'When the report on Monday is approved, send it',
    'Count the rows after I say yes. Send the report',
    'Count the rows after I say yes\nSend the report',
    'Send it. Count the rows after I say yes',
    'Send it before I confirm',
    'Send it without my approval',
  ])('"%s" does not', (step) => expect(asksFirst(step)).toBe(false));
});

test.each([
  ['Ask us', true],
  ['ask  first', true],
  ['Ask Ann', false],
  ['Show  it', false],
  ['Look at it twice', true],
  ['Think about it', false],
  ['Nothing to ask me', true],
])('"Stop first: %s" is a stop: %s', (text, is) =>
  expect(isStop(text)).toBe(is),
);

describe('what was agreed before', () => {
  const asks = (why) => {
    const item = setOf([{ step: 'Send the report', undo: 'agreed', why }]);
    return needsStop(item, item.steps[0]);
  };
  test.each([
    'Yes',
    'It is fine',
    '  It was agreed  ',
    'It was agreed before.',
    'Yes, it was agreed',
    'Yes it was approved!',
    'Everything was all agreed',
    'That is okay',
  ])('"%s" does not say what', (why) => expect(asks(why)).toBe(true));
  test.each([
    'Only to Ann',
    'It was agreed that the report goes to Ann',
    'Only the summary, it was agreed',
  ])('"%s" does', (why) => expect(asks(why)).toBe(false));
});

// Found while the tests were written (84.8).
describe('a stop that is about something else, and ways to ask', () => {
  test.each([
    ['Send the report', 'Before you send the invoice'],
    ['Delete the files', 'Before you delete the messages'],
    ['Delete the files', 'Before you delete the messages or the orders'],
  ])('"%s" has none: "%s"', (step, when) =>
    expect(byMoment(step, when)).toBeNull(),
  );
  test.each([
    ['Transfer the money to Ann', 'Money is about to be transferred'],
    ['Transfer the money to Ann', 'Before transferring money'],
    ['Cancel the order', 'An order is about to be cancelled'],
    ['Cancel the order', 'Before cancelling an order'],
    ['Empty the bin', 'The bin is about to be emptied'],
    ['Notify the customer', 'A customer is about to be notified'],
    ['Reset the password', 'The password is about to be reset'],
    ['Send the report', 'When something is about to be sent'],
    ['Send the report to Ann', 'Before you send an email'],
    ['Delete the files', 'Before you delete the messages and the files'],
  ])('"%s" has one: "%s"', (step, when) =>
    expect(byMoment(step, when)).toEqual({ by: 'stops', id: 'm1' }),
  );
  test('another thing in a limit is no stop, and a named person is', () => {
    expect(
      byLine('Send the report', 'Send the invoice without my yes'),
    ).toBeNull();
    expect(
      byLine('Send the report', 'Send anything that Ann has not checked'),
    ).toEqual({ by: 'nevers', id: 'n1' });
  });
  test.each([
    ' Delete the old tickets',
    '\tSend the report',
    'Cancelling the order',
    'Transferring the money',
  ])('"%s" needs a stop', (step) => {
    const item = setOf([{ step }]);
    expect(needsStop(item, item.steps[0])).toBe(true);
  });
  test.each([
    "Don't send the report before I approve it",
    'Never send the report before I say yes',
    "Don't send it without my approval",
    "Don't publish it unless my manager agrees",
    'Clear it with Ana, then send the report',
  ])('"%s" asks first', (step) => expect(asksFirst(step)).toBe(true));
  test.each([
    'No need to ask me for a yes, send the report',
    'There is no need to ask me for approval, send it',
    'Send it unless I approve',
    "Don't send the invoice before I approve it, and then delete the files",
    'Clear the folder',
  ])('"%s" does not ask first', (step) => expect(asksFirst(step)).toBe(false));
});
