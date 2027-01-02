// What the closed questions and the testers found.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { canBeName, nameProblem } from './limits.js';
import { linesFor } from './lines.js';
import {
  bringBack,
  findingsOf,
  follow,
  setReason,
  sheet,
  withoutOldReasons,
} from './logic.js';
import { descriptionOf, hasUnseen, write } from './make.js';
import {
  actionsIn,
  doesAnother,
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

const start = () => createItem(sheet, 'a', '2027-01-01T00:00:00.000Z');
const setOf = (steps, more = {}) => ({
  ...start(),
  ...more,
  steps: steps.map((step, index) =>
    newRow(sheet, 'steps', `s${index + 1}`, { step }),
  ),
});
const keyOf = (item, at = 0) =>
  findingsOf(item).filter(({ id }) => id === 'key')[at];
const withStep = (item, id, step) => ({
  ...item,
  steps: item.steps.map((row) => (row.id === id ? { ...row, step } : row)),
});
const LOGIN = 'Open the page with password: sunflower7';
describe('a reason for a password is for that password', () => {
  const kept = setReason(
    setOf([LOGIN, 'Count the rows']),
    keyOf(setOf([LOGIN, 'Count the rows'])),
    'It is a made-up one',
  );
  test('it has the place and not the password', () => {
    expect(JSON.stringify(kept.keeps)).not.toContain('sunflower7');
    expect(keyOf(kept).isKept).toBe(true);
  });
  test('another password is asked about again', () => {
    const next = follow(
      withStep(kept, 's1', 'Open the page with password: Winter2027!'),
      kept,
    );
    expect(next.keeps).toEqual([]);
    expect(keyOf(next).isKept).toBe(false);
  });
  test('other words in the same step leave it', () => {
    const next = withStep(kept, 's1', `${LOGIN} and wait`);
    expect(follow(next, kept)).toBe(next);
  });
  test('it goes along when the step moves', () => {
    const next = follow({ ...kept, steps: [...kept.steps].reverse() }, kept);
    expect(next.keeps[0].part).toBe('step 2');
    expect(keyOf(next).isKept).toBe(true);
  });
  test('the password that comes in its place is not covered', () => {
    const two = {
      ...kept,
      steps: [
        ...kept.steps,
        newRow(sheet, 'steps', 's3', { step: 'password: Autumn2026?' }),
      ],
    };
    const next = follow({ ...two, steps: two.steps.slice(2) }, two);
    expect(next.keeps).toEqual([]);
    expect(keyOf(next).isKept).toBe(false);
  });
  test('a reason for something else has no password in it', () => {
    const step = 'Delete what seems right with password: sunflower7';
    const item = setOf([step]);
    const found = findingsOf(item).find(({ id }) => id === 'judgment');
    const next = setReason(item, found, 'It asks first');
    expect(next.keeps[0].part).toBe('step 1');
    expect(findingsOf(next).find(({ id }) => id === 'judgment').isKept).toBe(
      true,
    );
  });
});

test.each([
  'AccountKey=Zm9vYmFyMTIzNDU2Nzg5MGFiY2RlZg==;EndpointSuffix=core',
  'Post to https://hooks.slack.com/services/T01AB2CD3/B01AB2CD3/x8Kd02LmQx7Rt5Vz',
  'aws_secret_access_key = wJa1rXUtnFEMIK7MDENGbPxRfiCYzzKEY9abcdef',
  'Use Bearer a8Kd02LmQx7Rt5VzB3nW9c',
  'Open postgres://admin:S3cretPass@db.internal/orders',
])('nobody can keep "%s"', (text) =>
  expect(keyOf(setOf([text]))?.canKeep).toBe(false),
);
test.each([
  'Open https://example.com/orders?page=2',
  'Say who the bearer of the letter is',
])('there is no key in "%s"', (text) =>
  expect(keyOf(setOf([text]))).toBeUndefined(),
);

describe('the made files', () => {
  const file = (parts) => write({ ...start(), name: 'a-b', ...parts }, 'skill');
  test.each([
    ['if x < 5 then y > 3', 'if x under 5 then y over 3'],
    ['x<5', 'x under 5'],
    ['under <10> items', 'under [10] items'],
    ['put it in <b>bold</b>', 'put it in [b]bold[/b]'],
    ['a > 3 and b < 2', 'a over 3 and b under 2'],
  ])('"%s" in the description', (does, words) =>
    expect(descriptionOf({ ...start(), does })).toBe(`${words}.`),
  );
  test.each([
    ['Ann asks for a report', 'when: Ann asks for a report.'],
    ['Friday morning', 'when: Friday morning.'],
    ['GitHub issues come in', 'when: GitHub issues come in.'],
    ['Somebody asks', 'when: somebody asks.'],
    ['Every Friday', 'every Friday.'],
    ['On Friday', 'on Friday.'],
  ])('"%s" keeps its capital when it is a name', (when, words) =>
    expect(file({ when })).toContain(`Follow these steps only ${words}`),
  );
  test('a name after a stop', () =>
    expect(
      file({
        steps: [
          newRow(sheet, 'steps', 's1', {
            step: 'Ann gets it, so send it',
            stop: 'Show me the email',
          }),
        ],
      }),
    ).toContain('After the yes: Ann gets it, so send it.'));
  test('signs that nobody sees are left out, and it says so', () => {
    const hidden = 'Count\u200b the \u{e0041}\u{e0042}rows\u2028now\u202e';
    const item = { ...setOf([hidden]), name: 'a-b', does: hidden };
    const text = write(item, 'skill');
    expect(text).toContain('1. Count the rows now');
    expect(text).toContain('description: "Count the rows now."');
    expect(hasUnseen(item)).toBe(true);
    expect(hasUnseen(setOf(['Count the rows \u{1f468}\u200d\u{1f4bb}']))).toBe(
      false,
    );
  });
  test('without a title, the heading is the name', () =>
    expect(file({})).toContain('\n# a-b\n'));
});

test.each(['con', 'nul', 'aux', 'com1'])('Windows refuses "%s"', (name) => {
  expect(canBeName(name)).toBe(false);
  expect(nameProblem(name)).toContain('Windows');
});

describe('a step that may never be done', () => {
  const asks = (step, never) =>
    findingsOf({
      ...setOf([step]),
      nevers: [newRow(sheet, 'nevers', 'n1', { never })],
    }).some(({ id }) => id === 'never');
  test.each([
    ['Send the report to the team', 'Send the invoice'],
    ['Send the report', 'Send emails'],
    ['Send the report to Ann', 'Send the invoice to Ann'],
    ['Send it', 'Send the invoice'],
  ])('"%s" is not "%s"', (step, never) =>
    expect(asks(step, never)).toBe(false),
  );
  test.each([
    ['Send the invoice to Ann', 'Send the invoice'],
    ['Send the report', 'Send, pay or delete anything'],
  ])('"%s" is "%s"', (step, never) => expect(asks(step, never)).toBe(true));
});

test.each([
  ['Send the report', 'Delete every customer', true],
  ['Send the report', 'Send the report to Ann', false],
  ['Delete the old rows', 'Count the old rows', false],
])('from "%s" to "%s" does another thing: %s', (before, after, does) =>
  expect(doesAnother(after, before)).toBe(does),
);

describe('signs that nobody sees hide nothing from the rules', () => {
  test('a key', () => {
    const item = { ...start(), tools: 'Use AKIAQ3ZK\u200b7TWM2NB5XH4R' };
    expect(keyOf(item)?.canKeep).toBe(false);
  });
  test('a step that sends', () => {
    const item = setOf(['Se\u00adnd the report to the team']);
    expect(needsStop(item, item.steps[0])).toBe(true);
    expect(linesFor(item.steps[0], item)[0].ask).toContain('send something');
  });
  test('"Don\u200b\u2019t ask me" is no stop', () =>
    expect(isStop('Don\u200b\u2019t ask me')).toBe(false));
});

test.each([
  'sftp://admin:S3cretPass@host',
  'smtp://mail:Autumn26@host',
  'postgres://admin:correcthorse@db',
])('a login in an address can never be kept: %s', (step) =>
  expect(keyOf(setOf([step])).canKeep).toBe(false),
);

describe('what is under "Stop first" and is no stop', () => {
  const made = (row, more) => {
    const item = {
      ...start(),
      ...more,
      steps: [newRow(sheet, 'steps', 's1', row)],
    };
    return { text: write(item, 'text'), lines: linesFor(item.steps[0], item) };
  };
  test('"None" at a harmless step', () => {
    const { text, lines } = made({ step: 'Count the tickets', stop: 'None' });
    expect(text).toContain('1. Count the tickets');
    expect(text).not.toContain('STOP');
    expect(lines[0].ask).toContain("isn't in the files");
  });
  test('"Don\'t ask me", with a real stop in the list', () => {
    const { text } = made(
      { step: 'Send the report', stop: "Don't ask me" },
      {
        stops: [
          newRow(sheet, 'stops', 'm1', { when: 'Before you send anything' }),
        ],
      },
    );
    expect(text).toContain('STOP: Ask me before you send anything.');
    expect(text).not.toContain("Don't ask me");
  });
});

test('Undo of a deleted step brings its reasons back', () => {
  const item = setOf([LOGIN, 'Check everything']);
  const kept = findingsOf(item)
    .filter(({ id }) => ['key', 'check'].includes(id))
    .reduce((own, found) => setReason(own, found, 'It is fine'), item);
  expect(kept.keeps).toHaveLength(2);
  for (const id of ['s1', 's2']) {
    const less = { ...kept, steps: kept.steps.filter((row) => row.id !== id) };
    const after = { ...follow(less, kept), steps: kept.steps };
    const back = bringBack(
      { ...after, keeps: withoutOldReasons(less).keeps },
      kept,
      id,
    );
    expect(back.keeps.map(({ part }) => part).sort()).toEqual(
      kept.keeps.map(({ part }) => part).sort(),
    );
  }
});
