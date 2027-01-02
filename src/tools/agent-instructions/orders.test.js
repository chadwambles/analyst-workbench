// Which words are an order to the agent, and what the tool says about them: rule R8 of
// specs/agent-instructions.md.
import { describe, expect, test } from 'vitest';
import {
  actionsIn,
  asksOf,
  doesWhat,
  hasCondition,
  isVerb,
  saysOf,
  suggestStop,
} from './undo.js';

const wordsOf = (step) => actionsIn(step).map(({ word }) => word);

const KINDS = {
  gone: 'Show me the list of what goes, and wait for my yes.',
  change: 'Show me the old one and the new one, and wait for my yes.',
  send: 'Show me what it says and who gets it, and wait for my yes.',
  email: 'Show me the email and who gets it, and wait for my yes.',
  call: 'Show me who you call and what you say, and wait for my yes.',
  public: 'Show me what goes there and who can see it, and wait for my yes.',
  money: 'Show me the amount and who gets it, and wait for my yes.',
  plan: 'Show me what it is, when, and who gets a message, and wait for my yes.',
  access: 'Show me whose it is and what stops working, and wait for my yes.',
  agree: 'Show me the whole text and what it means, and wait for my yes.',
};
// A step, what the tool says that it does, what it asks, and the kind of stop.
const SAID = [
  [
    'Delete the old tickets',
    'deletes the old tickets',
    'delete something',
    'gone',
  ],
  [
    'Remove the files for good',
    'removes the files',
    'remove something for good',
    'gone',
  ],
  [
    'Get rid of the old files',
    'gets rid of the old files',
    'get rid of something',
    'gone',
  ],
  ['Erase the drive', 'erases the drive', 'erase something', 'gone'],
  [
    'Overwrite the file',
    'overwrites the file',
    'overwrite something',
    'change',
  ],
  [
    'Replace the price list',
    'replaces the price list',
    'replace something',
    'change',
  ],
  [
    'Clear the shared folder',
    'clears the shared folder',
    'clear something',
    'gone',
  ],
  ['Empty the bin', 'empties the bin', 'empty something', 'gone'],
  ['Wipe the phone', 'wipes the phone', 'wipe something', 'gone'],
  ['Purge the logs', 'purges the logs', 'purge something', 'gone'],
  [
    'Truncate the orders table',
    'truncates the orders table',
    'truncate something',
    'gone',
  ],
  ['Drop the customers', 'drops the customers', 'drop something', 'gone'],
  ['Send the report to the team', 'sends the report', 'send something', 'send'],
  ['Resend the report', 'resends the report', 'resend something', 'send'],
  ['Email the team', 'emails the team', 'email somebody', 'email'],
  ['Mail the team', 'mails the team', 'mail somebody', 'email'],
  ['Reply to the customer', 'replies to somebody', 'reply to somebody', 'send'],
  [
    'Forward the question',
    'forwards the question',
    'forward something',
    'send',
  ],
  ['Message the lead', 'messages the lead', 'message somebody', 'send'],
  ['Notify the customer', 'notifies the customer', 'notify somebody', 'send'],
  ['Call the customer', 'calls the customer', 'call somebody', 'call'],
  ['Post the summary', 'posts the summary', 'post something', 'public'],
  ['Tweet the news', 'tweets the news', 'tweet something', 'public'],
  ['Publish the page', 'publishes the page', 'publish something', 'public'],
  ['Submit the form', 'submits the form', 'submit something', 'public'],
  ['Upload the file', 'uploads the file', 'upload something', 'public'],
  ['Push the code', 'pushes the code', 'push something', 'public'],
  ['Pay the supplier', 'pays the supplier', 'pay something', 'money'],
  ['Make a payment to Ann', 'makes a payment', 'make a payment', 'money'],
  ['Buy two licenses', 'buys two licenses', 'buy something', 'money'],
  ['Order ten laptops', 'orders ten laptops', 'order something', 'money'],
  ['Charge the customer', 'charges the customer', 'charge somebody', 'money'],
  [
    'Invoice the customer',
    'invoices the customer',
    'invoice somebody',
    'money',
  ],
  ['Refund the customer', 'refunds the customer', 'refund somebody', 'money'],
  ['Transfer the money', 'transfers the money', 'transfer something', 'money'],
  ['Book a flight', 'books a flight', 'book something', 'money'],
  ['Reserve a table', 'reserves a table', 'reserve something', 'money'],
  ['Schedule a meeting', 'schedules a meeting', 'schedule something', 'plan'],
  [
    'Merge the pull request',
    'merges the pull request',
    'merge something',
    'public',
  ],
  [
    'Deploy the new version',
    'deploys the new version',
    'deploy something',
    'public',
  ],
  [
    'Release the new version',
    'releases the new version',
    'release something',
    'public',
  ],
  [
    'Cancel the subscription',
    'cancels the subscription',
    'cancel something',
    'plan',
  ],
  [
    'Close the old account',
    'closes the old account',
    'close an account',
    'access',
  ],
  ['Reset the password', 'resets the password', 'reset something', 'access'],
  ['Revoke the access', 'revokes the access', 'revoke something', 'access'],
  ['Disable the user', 'disables the user', 'disable something', 'access'],
  [
    'Deactivate the user',
    'deactivates the user',
    'deactivate something',
    'access',
  ],
  [
    'Terminate the contract',
    'terminates the contract',
    'terminate something',
    'access',
  ],
  [
    'Unsubscribe the customer',
    'unsubscribes the customer',
    'unsubscribe somebody',
    'access',
  ],
  ['Sign the contract', 'signs the contract', 'sign something', 'agree'],
  ['Accept the offer', 'accepts the offer', 'accept something', 'agree'],
  ['Reject the offer', 'rejects the offer', 'reject something', 'agree'],
  ['Decline the offer', 'declines the offer', 'decline something', 'agree'],
  ['Approve the request', 'approves the request', 'approve something', 'agree'],
  ['Invite the customer', 'invites the customer', 'invite somebody', 'send'],
  ['Share the report with Ann', 'shares the report', 'share something', 'send'],
  [
    'Run the script on live data',
    'runs the script',
    'run something on live data',
    'gone',
  ],
];
describe('what it says about each word', () => {
  test.each(SAID)('"%s"', (step, says, asks, kind) => {
    expect(saysOf(step)).toBe(says);
    expect(asksOf(step)).toBe(asks);
    expect(suggestStop(step)).toBe(KINDS[kind]);
  });
  test.each(['', 'Count the tickets'])('nothing about "%s"', (step) => {
    expect([saysOf(step), asksOf(step), suggestStop(step)]).toEqual([
      '',
      '',
      '',
    ]);
  });
  test.each([
    ['Send it', 'sends something'],
    ['Delete them now', 'deletes them now'],
    ['Delete this.', 'deletes something'],
    ['Delete items of last year', 'deletes items'],
    ['Send the audit', 'sends the audit'],
    ['Send', 'sends something'],
    ['Send  a  card , then stop', 'sends a  card'],
    ['Send the long yearly sales report', 'sends the long yearly sales report'],
    ['Send the very long yearly sales report', 'sends something'],
  ])('what it is done to in "%s"', (step, says) =>
    expect(saysOf(step)).toBe(says),
  );
  test('the short form says only what kind of thing', () =>
    expect(saysOf('Send the report', true)).toBe('sends something'));
  test.each([
    ['Forward the e-mail to Ann', 'email'],
    ['Send the emails to Ann', 'email'],
    ['Delete the emails', 'gone'],
    ['Publish the email', 'public'],
  ])('the stop for "%s"', (step, kind) =>
    expect(suggestStop(step)).toBe(KINDS[kind]),
  );
});

test('a word that says what to do', () => {
  expect(['send', 'delete', 'pay', 'remove'].map(isVerb)).toEqual([
    true,
    true,
    true,
    true,
  ]);
  expect(['report', 'mark', 'bill', 'grant', ''].map(isVerb)).toEqual([
    false,
    false,
    false,
    false,
    false,
  ]);
});

describe('somebody tells what the agent does', () => {
  test('with its place', () =>
    expect(actionsIn('The agent sends the report')).toEqual([
      { word: 'send', from: 10, to: 15 },
    ]));
  test.each([
    ['It deletes the old rows', ['delete']],
    ['He then replies to Ann', ['reply']],
    ['The agent also pays the bill', ['pay']],
    ['Sending the report to Ann', ['send']],
    ['Start by deleting the old rows', ['delete']],
    ['Count the rows. It publishes the page', ['publish']],
    ['The agent removes the file for good', ['remove for good']],
    ['The agent removes the spaces', []],
    ['The agent sends nothing', []],
    ['Emptying cells is fine', []],
    ['The agent counts the rows', []],
  ])('"%s"', (step, words) => expect(wordsOf(step)).toEqual(words));
  test('in the order of the step', () =>
    expect(actionsIn('The agent deletes the file. Send the report')).toEqual([
      { word: 'delete', from: 10, to: 17 },
      { word: 'send', from: 28, to: 32 },
    ]));
  test.each([
    ['If nobody answers in 2 days send a reminder', ['send']],
    ['When the export is ready publish the page', ['publish']],
    ['If nobody answers then send the report', ['send']],
  ])('without a comma: "%s"', (step, words) =>
    expect(wordsOf(step)).toEqual(words),
  );
});

describe('"don\'t" is for the word behind it', () => {
  test.each([
    "Don't delete or send anything",
    "Don't delete  or  send anything",
    "Don't delete the file or send it",
    "Don't send it, then wait until Monday",
    "Don't send it,then wait until Monday",
    "Don't send it,  and wait until Monday",
    "Don't send it. Wait until Monday",
  ])('nothing in "%s"', (step) => expect(wordsOf(step)).toEqual([]));
  test.each([
    ["Don't delete it, send it", ['send']],
    ["Don't delete it. Print or send it", ['send']],
    ["Don't delete or archive it, then send it", ['send']],
    ['Delete it or send it', ['delete', 'send']],
    ["Don't send it, delete it", ['delete']],
    ["Don't fail to send it", ['send']],
    ["Don't send it on Friday except to Ann", ['send']],
  ])('"%s"', (step, words) => expect(wordsOf(step)).toEqual(words));
});

describe('a word that is a thing, or does nothing', () => {
  test.each([
    'Fill in the name, email, phone and order number',
    'Invoice numbers must have 8 digits',
    'Delete nothing',
    'Delete  nothing',
    'Forward slashes become spaces',
    'Forward it to me',
    'Email me the list',
    'Email addresses stay as they are',
    'Remove the empty lines from the list of users',
    'Write down the length of a call, message and chat',
  ])('"%s"', (step) => expect(wordsOf(step)).toEqual([]));
  test.each([
    ['Send the report, and change nothing', ['send']],
    ['Delete notes of last year', ['delete']],
    ['Count the rows, then forward titles to Ann', ['forward']],
    ['Call, email or message the customer', ['call', 'email', 'message']],
    ['Add a line with my name, sign the contract', ['sign']],
    ['Read the contract, sign and return', ['sign']],
    ['Write down the length of a call, cancel and stop', ['cancel']],
    ['Count the rows, email Ann', ['email']],
  ])('but not in "%s"', (step, words) => expect(wordsOf(step)).toEqual(words));
  test.each([
    'Remove the user',
    'Remove users',
    'Remove the old test account',
    "Remove Ann's  accounts",
    'Remove  one member',
    'Remove the members',
    'Remove access',
    'Remove the permission',
    'Remove the permissions',
    'Remove a backup',
    'Remove backups',
    'Remove the note forever',
  ])('"%s" is for good', (step) =>
    expect(wordsOf(step)).toEqual(['remove for good']),
  );
});

describe('a step does what it may never do', () => {
  test.each([
    ['Send the invoice to Ann', 'Never send the invoice', 'sends the invoice'],
    ['Send the invoice', "  Don't send invoices ", 'sends the invoice'],
    ['Send it', 'Send anything', 'sends something'],
    [
      'Delete the file and send the report',
      'Send the report',
      'sends the report',
    ],
    [
      'Archive the old files',
      'Never archive the old files',
      'archives the old files',
    ],
    [
      'Count the rows, then archive it',
      'Archive anything',
      'archives something',
    ],
    ['ARCHIVE the files', 'archive files', 'archives the files'],
  ])('"%s" and "%s"', (step, never, words) =>
    expect(doesWhat(step, never)).toBe(words),
  );
  test.each([
    ['Count the rows', ''],
    ['Count the rows', '123'],
    ['Count the rows', 'Archive the rows'],
    ['List the cancelled orders', 'Cancel orders'],
    ['For the invoice: send the report', 'Send the invoice'],
    ['Send the report', 'Delete the report'],
    ['Archive the files', 'Archive the photos'],
  ])('not "%s" and "%s"', (step, never) =>
    expect(doesWhat(step, never)).toBeNull(),
  );
});

test.each(
  'if,when,unless,over,more than,less than,above,below,under,except,other than,outside,only,without,until,before'.split(
    ',',
  ),
)('a line with "%s" is not for every time', (word) => {
  expect(hasCondition(`Send a file ${word} 5 pages`)).toBe(true);
  expect(hasCondition('Send a file of 5 pages')).toBe(false);
});
