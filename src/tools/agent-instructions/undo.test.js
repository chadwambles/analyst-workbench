import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { actionsIn, asksFirst, isStop, stopFor, suggestStop } from './undo.js';

const NOW = '2027-01-01T00:00:00.000Z';
const SHOW = 'Show me the email and who gets it, and wait for my yes.';

const row = (table, id, parts) => newRow(sheet, table, id, parts);
// Finished, but for the steps it is given: [{ step, undo, stop, ... }].
const withSteps = (steps, { stops = [], nevers = [] } = {}) => ({
  ...createItem(sheet, 'i1', NOW),
  title: 'Weekly report',
  name: 'weekly-report',
  does: 'Writes the weekly report of the support team.',
  when: 'When somebody asks for the numbers, or on Friday.',
  outside: 'yes',
  result: 'One page with 3 numbers.',
  steps: steps.map((parts, index) => row('steps', `s${index + 1}`, parts)),
  stops: stops.map((when, index) => row('stops', `m${index + 1}`, { when })),
  nevers: nevers.map((never, index) =>
    row('nevers', `n${index + 1}`, { never }),
  ),
});
const statusOf = (...given) => sheet.status(withSteps(...given));
const wordsIn = (step) => actionsIn(step).map(({ word }) => word);

// The word of R8, a step that needs a stop, and one that doesn't.
const WORDS = [
  ['delete', 'Delete the old tickets', 'List the deleted tickets'],
  [
    'remove for good',
    'Remove the old files for good',
    'Remove the empty lines from the text',
  ],
  ['erase', 'Erase the old drive', 'List the erased drives'],
  [
    'overwrite',
    'Overwrite the file of last week',
    'List the files that were overwritten',
  ],
  [
    'replace',
    'Replace the old price list on the site',
    'List the parts that were replaced',
  ],
  ['clear', 'Clear the shared folder', 'Write a clear summary'],
  ['empty', 'Empty the recycle bin', 'Count the empty rows'],
  ['wipe', 'Wipe the phone', 'List the phones that were wiped'],
  ['purge', 'Purge the old logs', 'List the purged logs'],
  ['truncate', 'Truncate the orders table', 'List the truncated names'],
  ['drop', 'Drop the customers table', 'Drop the empty columns'],
  ['send', 'Send the report to the team', 'List the emails that were sent'],
  ['email', 'Email the report to the team', 'Count the email addresses'],
  ['mail', 'Mail the report to the team', 'Open the mail program'],
  ['reply', 'Reply to the customer', 'Read the reply of the customer'],
  [
    'forward',
    'Forward the question to the sales team',
    'List the forwarded questions',
  ],
  ['message', 'Message the team lead', 'Read the message of the team lead'],
  ['notify', 'Notify the customer', 'List the customers who were notified'],
  ['call', 'Call the customer', 'Read the notes of the call'],
  ['post', 'Post the summary on the intranet', 'Read the post of Monday'],
  ['publish', 'Publish the page', 'List the published pages'],
  ['submit', 'Submit the form', 'Count the submitted forms'],
  ['upload', 'Upload the file to the portal', 'Count the uploaded files'],
  ['push', 'Push the code to the main branch', 'Read the push notification'],
  ['pay', 'Pay the supplier', 'List the paid bills'],
  ['buy', 'Buy two licenses', 'List what customers buy most'],
  ['order', 'Order ten laptops', 'Order the rows by date'],
  ['charge', 'Charge the card of the customer', 'Find the charge on the card'],
  ['invoice', 'Invoice the customer for May', 'Read the invoice of May'],
  ['refund', 'Refund the customer', 'Count the refunds of May'],
  [
    'transfer',
    'Transfer the money to the supplier',
    'Find the transfer in the bank export',
  ],
  ['book', 'Book a flight to Lisbon', 'Look up the title of the book'],
  [
    'reserve',
    'Reserve a table for six people',
    'Count the items that are in reserve',
  ],
  [
    'schedule',
    'Schedule a meeting with the customer',
    'Read the schedule of next week',
  ],
  ['merge', 'Merge the pull request', 'Merge the two tables'],
  ['deploy', 'Deploy the new version', 'List the versions that were deployed'],
  [
    'release',
    'Release the new version to customers',
    'Write the release notes',
  ],
  ['cancel', 'Cancel the subscription', 'List the cancelled orders'],
  [
    'close an account',
    'Close the account of the customer',
    'List the closed accounts',
  ],
  [
    'reset',
    'Reset the password of the user',
    'Read the guide about a password reset',
  ],
  ['revoke', 'Revoke the access of the supplier', 'List the revoked passes'],
  ['disable', 'Disable the user', 'List the disabled users'],
  ['deactivate', 'Deactivate the user', 'List the deactivated users'],
  ['terminate', 'Terminate the contract', 'List the terminated contracts'],
  [
    'unsubscribe',
    'Unsubscribe the customer from the newsletter',
    'Find the unsubscribe link',
  ],
  ['sign', 'Sign the contract', 'Sign in to the portal'],
  ['accept', 'Accept the offer', 'List the accepted offers'],
  ['reject', 'Reject the offer', 'List the rejected offers'],
  ['decline', 'Decline the invitation', 'Explain the decline in sales'],
  ['approve', 'Approve the request', 'List the approved requests'],
  ['invite', 'Invite the customer to the meeting', 'Count the invited people'],
  [
    'share with',
    'Share the report with the customer',
    'Work out the share of each team',
  ],
];
const LIVE = [
  'Run the migration on the live database',
  'Run the script on live data',
];

describe('AC-6: a word for something that often cannot be undone', () => {
  test.each(WORDS)('"%s" needs a stop', (_, step) => {
    expect(actionsIn(step)).toHaveLength(1);
    expect(statusOf([{ step }])).toBe('Add a stop');
    expect(statusOf([{ step, undo: 'no' }])).toBe('Add a stop');
  });

  test.each(WORDS.filter(([word]) => word !== 'mail'))(
    '"%s" is named in the form of the list',
    (word, step) => {
      expect(wordsIn(step)).toEqual([word]);
    },
  );

  test.each(WORDS)('"%s" that is no order needs none', (_, __, step) => {
    expect(actionsIn(step)).toEqual([]);
    expect(statusOf([{ step }])).toBe('Ready to try');
  });

  test.each(LIVE)('"%s" needs a stop', (step) => {
    expect(actionsIn(step)).toHaveLength(1);
    expect(statusOf([{ step }])).toBe('Add a stop');
  });

  test('a script on test data needs none', () => {
    expect(actionsIn('Run the script on the test data')).toEqual([]);
  });
});

describe('R8: when a word is an order to the agent', () => {
  test.each([
    'Send the report',
    'send the report',
    'SEND THE REPORT',
    'Count the tickets and send the report',
    'Count the tickets, then send the report',
    'Count the tickets then send the report',
    'Please send the report',
    'When the total is right, send the report',
  ])('"%s"', (step) => {
    const found = actionsIn(step);
    expect(found.map(({ word }) => word)).toEqual(['send']);
    const [{ from, to }] = found;
    expect(step.slice(from, to).toLowerCase()).toBe('send');
  });

  test.each([
    'The emails that were sent',
    'List the cancelled orders',
    'Order by date',
    'Count the rows in order to find the total',
    'Merge the two tables',
    'Drop the empty columns',
    'Sign in',
    'Write the release notes',
    'Postpone the meeting',
    'Bookmark the page',
    'Count the tickets by kind',
    '',
    '   ',
    'x'.repeat(500),
    '\u{1F680} Caf\u00e9',
  ])('no action: "%s"', (step) => {
    expect(actionsIn(step)).toEqual([]);
  });

  test('two actions in one step are both found, in their order', () => {
    expect(wordsIn('Delete the old file and email the customer')).toEqual([
      'delete',
      'email',
    ]);
  });
});

describe('AC-7: no stop is asked for', () => {
  test.each([
    "Don't send it",
    'Don\u2019t send it',
    'Do not send it',
    "Don't delete the files",
    "Count the tickets, and don't send the report",
    'Write a draft of the email to send',
    'Write a draft of the email',
    'Draft a reply to the customer',
    'Order the rows by date',
    'List the emails that were sent',
  ])('"%s"', (step) => {
    expect(actionsIn(step)).toEqual([]);
    expect(statusOf([{ step }])).toBe('Ready to try');
  });
});

describe('AC-8: a stop is asked for', () => {
  test.each([
    "Don't forget to send it",
    'Don\u2019t forget to send it',
    "Don't send it until the numbers add up",
    "Don't send it unless the numbers add up",
    "Don't send it before the numbers add up",
    "Don't send the first version, send the last one",
    'Write a draft and send it',
    'Write a draft of the email, then send it',
    'Send the draft to the customer',
  ])('"%s"', (step) => {
    expect(wordsIn(step)).toContain('send');
    expect(statusOf([{ step }])).toBe('Add a stop');
  });

  test.each(['', '   ', 'be careful', 'Be careful.', 'no', 'none', 'n/a'])(
    'the stop says "%s"',
    (stop) => {
      const steps = [{ step: 'Send it', undo: 'no', stop }];
      expect(stopFor(withSteps(steps), 's1')).toBeNull();
      expect(statusOf(steps)).toBe('Add a stop');
    },
  );
});

describe('R8: what is enough under "Stop first"', () => {
  test.each([
    SHOW,
    'Ask me',
    '  Ask   me  ',
    'Ask me first',
    'Show me the files, and wait for my yes',
    'Ask the team lead for an OK',
  ])('"%s" is a stop', (text) => {
    expect(isStop(text)).toBe(true);
  });

  test.each([
    '',
    ' ',
    'no',
    'No.',
    'None',
    'none',
    'N/A',
    'n/a',
    'be careful',
    'Be careful',
    'Be careful.',
    'Ask',
    'Show it',
  ])('"%s" is no stop', (text) => {
    expect(isStop(text)).toBe(false);
  });
});

describe('R8: words in the step that ask for a yes', () => {
  test.each([
    'Ask me for an OK, then send the report',
    'Ask the user for a yes, then send the report',
    'Check with the team lead for approval, then send the report',
    'Confirm with Ana and get her OK, then send the report',
    'Show me the report, wait for my yes, then send it',
    'Get approval from the team lead, then send the report',
    'Get permission from the user, then send the report',
    'Wait for my yes, then send the report',
    'Hold the report for approval from the manager, then send it',
    'Send the report after approval from the manager',
    "Don't send the report until the user gives a yes",
  ])('"%s"', (step) => {
    expect(asksFirst(step)).toBe(true);
    expect(statusOf([{ step, undo: 'no' }])).toBe('Ready to try');
  });

  test.each([
    'Send the report',
    'Count the tickets and send the report',
    'Ask the customer for the order number, then send the report',
    'Wait for the export, then send the report',
    'Send the report, then ask me for a review',
    "Don't send the report until the numbers add up",
  ])('not in "%s"', (step) => {
    expect(asksFirst(step)).toBe(false);
    expect(statusOf([{ step, undo: 'no' }])).toBe('Add a stop');
  });
});

describe('AC-9: each way to stop', () => {
  const SEND = { step: 'Send the report to the team', undo: 'no' };
  const ASK = { step: 'Show me the report and wait for my yes' };
  const COUNT = { step: 'Count the tickets by kind' };
  const DELETE = { step: 'Delete the old files', undo: 'no' };

  test('"Stop first" on the step', () => {
    const item = withSteps([{ ...SEND, stop: SHOW }]);
    expect(stopFor(item, 's1')).toMatchObject({ by: 'step' });
    expect(sheet.status(item)).toBe('Ready to try');
  });

  test('words in the step itself', () => {
    const step = 'Ask me for an OK, then send the report';
    const item = withSteps([{ step, undo: 'no' }]);
    expect(stopFor(item, 's1')).toMatchObject({ by: 'words' });
    expect(sheet.status(item)).toBe('Ready to try');
  });

  test.each([
    ['right before it', [ASK, SEND], 's2'],
    ['with a step between that is no action', [ASK, COUNT, SEND], 's3'],
  ])('an earlier step, %s', (_, steps, id) => {
    const item = withSteps(steps);
    expect(stopFor(item, id)).toEqual({ by: 'earlier', id: 's1' });
    expect(sheet.status(item)).toBe('Ready to try');
  });

  test.each([
    ['another action stands between them', [ASK, DELETE, SEND], 's3'],
    ['it comes later', [SEND, ASK], 's1'],
    ['it does not ask for a yes', [{ step: 'Show me the report' }, SEND], 's2'],
  ])('not by an earlier step: %s', (_, steps, id) => {
    const item = withSteps(steps);
    expect(stopFor(item, id)).toBeNull();
    expect(sheet.status(item)).toBe('Add a stop');
  });

  test.each(['Before you send anything', 'before you send anything.'])(
    'a moment that holds every time: "%s"',
    (when) => {
      const stops = ['The export is older than 7 days', when];
      const item = withSteps([SEND], { stops });
      expect(stopFor(item, 's1')).toEqual({ by: 'stops', id: 'm2' });
      expect(sheet.status(item)).toBe('Ready to try');
    },
  );

  test.each([
    'The export is older than 7 days',
    'Before you send it, if the total is over 1,000',
    'Before you delete anything',
  ])('no stop for sending: "%s"', (when) => {
    const item = withSteps([SEND], { stops: [when] });
    expect(stopFor(item, 's1')).toBeNull();
    expect(sheet.status(item)).toBe('Add a stop');
  });

  test.each(['Never send without my yes', 'Send anything without my yes'])(
    'a line in what it may never do: "%s"',
    (never) => {
      const nevers = ['Name a customer', never];
      const item = withSteps([SEND], { nevers });
      expect(stopFor(item, 's1')).toEqual({ by: 'nevers', id: 'n2' });
      expect(sheet.status(item)).toBe('Ready to try');
    },
  );

  test.each([
    'Name a customer',
    'Never send without a subject',
    'Never delete without my yes',
  ])('no stop for sending in what it may never do: "%s"', (never) => {
    const item = withSteps([SEND], { nevers: [never] });
    expect(stopFor(item, 's1')).toBeNull();
    expect(sheet.status(item)).toBe('Add a stop');
  });
});

describe('R8: the answer to "Can it be undone?"', () => {
  const SEND = 'Send the report to the team';

  test.each([
    ['yes, and how', { undo: 'yes', why: 'The mail program can take it back' }],
    ['it changes nothing', { undo: 'nothing' }],
    [
      'agreed before, and what',
      { undo: 'agreed', why: 'The report goes to me only' },
    ],
  ])('closes it: %s', (_, parts) => {
    expect(statusOf([{ step: SEND, ...parts }])).toBe('Ready to try');
  });

  test.each([
    ['no answer', {}],
    ['no', { undo: 'no' }],
    ['no, with a reason', { undo: 'no', why: 'It is always fine' }],
    ['agreed before, without what', { undo: 'agreed' }],
    ['agreed before, with only spaces', { undo: 'agreed', why: '   ' }],
  ])('leaves it open: %s', (_, parts) => {
    expect(statusOf([{ step: SEND, ...parts }])).toBe('Add a stop');
  });

  test('"No" needs a stop for a step without a word of the list too', () => {
    const step = 'Move the stock to the other warehouse';
    expect(actionsIn(step)).toEqual([]);
    expect(statusOf([{ step, undo: 'no' }])).toBe('Add a stop');
    expect(statusOf([{ step, undo: 'no', stop: SHOW }])).toBe('Ready to try');
    expect(statusOf([{ step }])).toBe('Ready to try');
  });
});

describe('AC-10: the suggested stop', () => {
  test('for an email it is the one of the spec', () => {
    expect(suggestStop('Send the email to the customer')).toBe(SHOW);
  });

  test.each(WORDS)('for "%s" it is a stop, and fits', (_, step) => {
    const stop = suggestStop(step);
    expect(isStop(stop)).toBe(true);
    expect(stop.length).toBeLessThanOrEqual(300);
    expect(statusOf([{ step, undo: 'no', stop }])).toBe('Ready to try');
  });

  test.each(['', 'Count the tickets by kind', "Don't send it"])(
    'there is none for "%s"',
    (step) => {
      expect(suggestStop(step)).toBe('');
    },
  );
});
