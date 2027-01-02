// The callout, where its button goes, and the reasons: rules R1, R3, R4 and R9 of
// specs/agent-instructions.md.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  actionFor,
  bringBack,
  counts,
  findingsOf,
  follow,
  goToFound,
  isFullOfReasons,
  nextStep,
  placeOf,
  setReason,
  sheet,
  withoutOldReasons,
} from './logic.js';

const rows = (table, letter, list) =>
  list.map((parts, at) => newRow(sheet, table, `${letter}${at + 1}`, parts));
const empty = () => createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z');
const COUNT = { step: 'Count the tickets by kind' };
const ready = ({ steps = [COUNT], stops = [], nevers = [], ...more } = {}) => ({
  ...empty(),
  title: 'Weekly report',
  name: 'weekly-report',
  does: 'Writes the weekly report of the support team.',
  when: 'When somebody asks for the numbers, or on Friday.',
  outside: 'yes',
  result: 'One page with 3 numbers.',
  ...more,
  steps: rows('steps', 's', steps),
  stops: rows('stops', 'm', stops),
  nevers: rows('nevers', 'n', nevers),
});
const PASSWORD = 'password: sunflower7';
const findingOf = (item, id, at = 0) =>
  findingsOf(item).filter((found) => found.id === id)[at];

describe('the callout', () => {
  const KEY_IN = (place) =>
    `There is a password or a key in ${place}. Anybody who gets these instructions can read it.`;
  const called = [
    ['title', '"the title"', 'the title', 'title'],
    ['does', '', '"What it does"', { part: 'does' }],
    ['when', '', '"When to use it"', { part: 'when' }],
    ['whenNot', '', '"When not to use it"', { part: 'whenNot' }],
    ['needs', '', '"What it needs"', { part: 'needs' }],
    ['tools', '', '"What it can use"', { part: 'tools' }],
    ['result', '', '"What the result looks like"', { part: 'result' }],
    ['example', '', '"One example"', { part: 'example' }],
  ];
  test.each(called)('a password in %s', (part, _, place, goTo) =>
    expect(nextStep(ready({ [part]: PASSWORD }))).toEqual({
      message: KEY_IN(place),
      action: `Go to ${place}`,
      goTo,
    }),
  );
  test.each([
    ['step', 'step 2', { steps: [COUNT, { step: PASSWORD }] }, 's2'],
    ['check', 'step 1', { steps: [{ ...COUNT, check: PASSWORD }] }, 's1'],
    ['stop', 'step 1', { steps: [{ ...COUNT, stop: PASSWORD }] }, 's1'],
    ['why', 'step 1', { steps: [{ ...COUNT, why: PASSWORD }] }, 's1'],
    ['never', 'limit 2', { nevers: [{}, { never: PASSWORD }] }, 'n2'],
    ['when', 'moment to stop 1', { stops: [{ when: PASSWORD }] }, 'm1'],
  ])('a password in the part "%s" of a row', (part, place, parts, row) =>
    expect(nextStep(ready(parts))).toEqual({
      message: KEY_IN(place),
      action: `Go to ${place}`,
      goTo: { row, part },
    }),
  );
  test('a password in a reason', () => {
    const keeps = rows('keeps', 'k', [
      { finding: 'check', part: 'x', why: PASSWORD },
    ]);
    expect(nextStep({ ...ready(), keeps })).toEqual({
      message: KEY_IN('reason 1'),
      action: 'Go to reason 1',
      goTo: { place: 'kept' },
    });
  });

  test.each([
    ['', 'Use small letters, numbers and hyphens, such as weekly-report.'],
    [
      'Weekly Report',
      'Use small letters, numbers and hyphens, such as weekly-report.',
    ],
    ['my-claude', 'Some agents refuse this name. Choose one without it.'],
    ['con', "Windows can't make a folder with this name. Choose another one."],
  ])('the name "%s"', (name, message) =>
    expect(nextStep(ready({ name }))).toEqual({
      message,
      action: 'Go to "Name"',
      goTo: { part: 'name' },
    }),
  );

  const DELETE = 'Delete the old tickets';
  test.each([
    [{ step: '  ' }, 'Step 2 is empty. What does the agent do?', 'step'],
    [
      { step: DELETE },
      'Does step 2 delete something? If so, say what the agent shows you first.',
      'stop',
    ],
    [
      { step: DELETE, undo: 'no' },
      "Step 2 deletes something, and that can't be undone. What should the agent show you before it does that?",
      'stop',
    ],
    [
      { step: 'Move the stock', undo: 'no' },
      "Step 2 can't be undone. What should the agent show you before it does that?",
      'stop',
    ],
    [
      { step: DELETE, undo: 'agreed', why: 'ok' },
      'What exactly was agreed for step 2?',
      'why',
    ],
  ])('a step: %o', (step, message, part) =>
    expect(nextStep(ready({ steps: [COUNT, step] }))).toEqual({
      message,
      action: 'Go to step 2',
      goTo: { row: 's2', part },
    }),
  );

  const judged = (step) => ({ step, undo: 'no', stop: 'Ask me first' });
  const LOOK = (words) => `Step 1 ${words}. Say which ones, or when to ask.`;
  test.each([
    [
      judged('Delete files as you see fit'),
      LOOK('deletes files "as you see fit"'),
    ],
    [judged('Move the stock as you see fit'), LOOK('says "as you see fit"')],
    [judged('  If needed, delete the old files'), LOOK('says "If needed"')],
    [
      judged('Delete whatever seems right'),
      LOOK('says "whatever seems right"'),
    ],
  ])('left to its own judgment: %o', (step, message) =>
    expect(nextStep(ready({ steps: [step] }))).toEqual({
      message,
      action: 'Go to step 1',
      goTo: { row: 's1', part: 'step' },
    }),
  );
  test('a step that nobody can check', () =>
    expect(nextStep(ready({ steps: [{ step: 'Check everything' }] }))).toEqual({
      message: 'How do you see that step 1 worked?',
      action: 'Go to step 1',
      goTo: { row: 's1', part: 'check' },
    }));
  test('text from others', () =>
    expect(
      nextStep(ready({ outside: 'no', steps: [{ step: 'Read the emails' }] })),
    ).toEqual({
      message: 'Step 1 reads emails. Do others write them? Then choose "Yes".',
      action: 'Go to that question',
      goTo: { part: 'outside' },
    }));
  test('it does not say when', () => {
    const does = 'Writes the weekly report of the support team.';
    expect(nextStep(ready({ does, when: does }))).toEqual({
      message:
        '"When to use it" says the same as "What it does". When should the agent use it?',
      action: 'Go to "When to use it"',
      goTo: { part: 'when' },
    });
  });
  test('very long', () => {
    const item = ready({
      steps: Array.from({ length: 40 }, () => ({ step: 'x'.repeat(400) })),
    });
    expect(nextStep(item)).toEqual({
      message: 'The made file is very long. What does the agent know already?',
      action: 'Go to your files',
      goTo: { place: 'files' },
    });
    const [found] = findingsOf(item);
    expect(found).toMatchObject({ id: 'long', at: '', row: '', key: 'long-' });
    expect(placeOf(item, found)).toBe('your files');
    expect(goToFound(found)).toEqual({ place: 'files' });
  });
  test('what may never be done has the words of the finding', () => {
    const item = ready({
      steps: [COUNT, { ...judged('Delete the old files') }],
      nevers: [{ never: 'Delete files' }],
    });
    expect(nextStep(item)).toEqual({
      message: 'Step 2 deletes the old files, and it may never do that.',
      action: 'Go to step 2',
      goTo: { row: 's2', part: 'step' },
    });
    expect(actionFor(item, findingsOf(item)[0])).toBe('Go to step 2');
  });
});

test('R4: each count has its own name', () => {
  const item = ready({
    steps: [
      COUNT,
      { step: 'Check everything' },
      { step: 'Delete it', undo: 'no' },
      { step: 'Pay it', undo: 'agreed', why: 'ok' },
      { step: 'Send it', undo: 'yes', why: 'It can be taken back' },
    ],
  });
  expect(counts(item)).toEqual([
    { id: 'steps', count: 5, words: 'steps' },
    { id: 'undo', count: 2, words: "marked as can't be undone" },
    { id: 'look', count: 3, words: 'to look at' },
  ]);
  expect(counts(ready({ steps: [{ step: 'Delete it', undo: 'no' }] }))).toEqual(
    [
      { id: 'steps', count: 1, words: 'step' },
      { id: 'undo', count: 1, words: "marked as can't be undone" },
      { id: 'look', count: 1, words: 'to look at' },
    ],
  );
});

describe('a set that holds nothing', () => {
  const { when, words } = sheet.nothing;
  test('a new one', () => {
    expect(when(empty())).toBe(true);
    expect(words).toBe('Nothing here yet.');
  });
  test.each(['steps', 'nevers', 'stops', 'keeps'])(
    'not with a row in %s',
    (table) =>
      expect(when({ ...empty(), [table]: rows(table, 'x', [{}]) })).toBe(false),
  );
  test.each([
    'name',
    'does',
    'when',
    'whenNot',
    'needs',
    'tools',
    'outside',
    'result',
    'example',
  ])('not with words in %s', (part) =>
    expect(when({ ...empty(), [part]: 'no' })).toBe(false),
  );
});

test('the column "found" names each finding without a reason once', () => {
  const { found } = sheet.csv.worked.fields;
  const item = ready({
    steps: [
      { step: 'Check everything' },
      { step: 'Delete it' },
      { step: 'Erase it' },
    ],
  });
  expect(found(item)).toBe('No stop before it; A step that nobody can check');
  expect(found(setReason(item, findingOf(item, 'check'), 'It is fine'))).toBe(
    'No stop before it',
  );
  expect(found(ready())).toBe('');
});

test('each finding has a key of its own', () => {
  const does = 'Writes the weekly report.';
  const item = ready({
    does,
    when: does,
    steps: [{ step: 'Check everything' }, { step: 'Be thorough' }],
  });
  expect(findingsOf(item).map(({ key }) => key)).toEqual([
    'when-when',
    'check-s1',
    'check-s2',
  ]);
  expect(findingsOf(item)).toBe(findingsOf(item));
});

describe('reasons', () => {
  const two = ready({
    steps: [{ step: 'Check everything' }, { step: ' Be thorough ' }],
  });
  const first = setReason(two, findingOf(two, 'check'), 'The list has it');
  const both = setReason(first, findingOf(first, 'check', 1), 'So has this');

  test('a reason has the words that it is about', () => {
    expect(both.keeps).toMatchObject([
      { finding: 'check', part: 'Check everything', why: 'The list has it' },
      { finding: 'check', part: 'Be thorough', why: 'So has this' },
    ]);
    expect(findingsOf(both).map(({ isKept }) => isKept)).toEqual([true, true]);
  });
  test('more spaces and a new line become one space', () => {
    const item = ready({
      outside: 'no',
      steps: [{ step: 'Read   the emails\n of today' }],
    });
    const next = setReason(item, findingOf(item, 'outside'), 'I wrote them');
    expect(next.keeps[0].part).toBe('Read the emails of today');
    expect(findingOf(next, 'outside').isKept).toBe(true);
  });
  test('other words for one leave the other', () => {
    const next = setReason(both, findingOf(both, 'check', 1), 'Ann does it');
    expect(next.keeps.map(({ why }) => why)).toEqual([
      'The list has it',
      'Ann does it',
    ]);
    expect(next.keeps[0]).toBe(both.keeps[0]);
  });
  test('an empty one goes, and the other stays', () =>
    expect(setReason(both, findingOf(both, 'check'), '').keeps).toEqual([
      both.keeps[1],
    ]));
  test('only spaces close nothing', () => {
    const next = setReason(two, findingOf(two, 'check'), '  ');
    expect(findingOf(next, 'check').isKept).toBe(false);
  });
  test('60 fit, and no more', () => {
    const many = (count) => ({
      ...two,
      keeps: rows(
        'keeps',
        'k',
        Array.from({ length: count }, (_, at) => ({
          finding: 'check',
          part: `Part ${at}`,
          why: 'Fine',
        })),
      ),
    });
    expect(isFullOfReasons(many(59))).toBe(false);
    expect(isFullOfReasons(many(60))).toBe(true);
    const found = findingOf(two, 'check');
    expect(setReason(many(59), found, 'It is fine').keeps).toHaveLength(60);
    const full = many(60);
    expect(setReason(full, found, 'It is fine')).toBe(full);
  });
  test('the ones for what is gone are taken out', () => {
    expect(withoutOldReasons(two)).toBe(two);
    expect(withoutOldReasons(both)).toBe(both);
    const less = { ...both, steps: both.steps.slice(1) };
    expect(withoutOldReasons(less)).toEqual({
      ...less,
      keeps: [both.keeps[1]],
    });
  });
});

describe('a reason that says where', () => {
  const keep = (item, id, at) =>
    setReason(item, findingOf(item, id, at), 'It is a made-up one');
  const partsOf = (item) => item.keeps.map(({ part }) => part);

  test('a set without reasons stays the same', () => {
    const item = ready({ needs: PASSWORD });
    expect(follow(item, ready())).toBe(item);
  });
  test('an ordinary reason stays when one for a password goes', () => {
    const item = ready({
      steps: [{ step: PASSWORD }, { step: 'Check everything' }],
    });
    const kept = keep(keep(item, 'check'), 'key');
    expect(partsOf(kept)).toEqual(['Check everything', 'step 1']);
    const next = { ...kept, steps: kept.steps.slice(1) };
    expect(follow(next, kept).keeps).toEqual([kept.keeps[0]]);
  });
  test('the same password in another field is not covered', () => {
    const kept = keep(ready({ needs: PASSWORD, tools: PASSWORD }), 'key', 1);
    expect(partsOf(kept)).toEqual(['tools']);
    expect(follow({ ...kept, tools: '' }, kept).keeps).toEqual([]);
  });
  test('the same password in another step is not covered', () => {
    const steps = [{ step: PASSWORD }, { step: PASSWORD }];
    const kept = keep(ready({ steps }), 'key', 1);
    expect(partsOf(kept)).toEqual(['step 2']);
    const next = { ...kept, steps: kept.steps.slice(0, 1) };
    expect(follow(next, kept).keeps).toEqual([]);
  });

  const JUDGED = `Open the tickets, delete what seems right with ${PASSWORD}`;
  const judged = keep(
    ready({ outside: 'no', steps: [{ step: JUDGED }] }),
    'judgment',
  );
  test('it goes when its finding goes, also when another one stays', () => {
    expect(partsOf(judged)).toEqual(['step 1']);
    const why = 'There is a copy of each';
    const next = {
      ...judged,
      steps: [{ ...judged.steps[0], undo: 'yes', why }],
    };
    expect(findingOf(next, 'outside')).toBeDefined();
    expect(follow(next, judged).keeps).toEqual([]);
  });
  test('it goes when the words around the password are others', () => {
    const next = {
      ...judged,
      steps: [
        { ...judged.steps[0], step: `Delete what looks best with ${PASSWORD}` },
      ],
    };
    expect(findingOf(next, 'judgment')).toBeDefined();
    expect(follow(next, judged).keeps).toEqual([]);
  });
});

describe('Undo brings the reasons of a row back', () => {
  const item = ready({
    steps: [{ step: PASSWORD }, { step: 'Check everything' }],
  });
  const withKey = setReason(item, findingOf(item, 'key'), 'Made up');
  const both = setReason(withKey, findingOf(withKey, 'check'), 'A list');
  const [key, check] = both.keeps;

  test('behind the ones that stayed', () => {
    const after = { ...both, keeps: [check] };
    expect(bringBack(after, both, 's1').keeps).toEqual([check, key]);
  });
  test('only those of that row', () => {
    const after = { ...both, keeps: [] };
    expect(bringBack(after, both, 's1').keeps).toEqual([key]);
    expect(bringBack(after, both, 's2').keeps).toEqual([check]);
    expect(bringBack(after, both, 's3')).toBe(after);
  });
  test('with the place where the row is now', () => {
    const after = { ...both, steps: [...both.steps].reverse(), keeps: [] };
    expect(bringBack(after, both, 's1').keeps).toEqual([
      { ...key, part: 'step 2' },
    ]);
  });
  test('nothing is gone', () => expect(bringBack(both, both, 's1')).toBe(both));
  test('there is another reason already', () => {
    const after = setReason(
      { ...both, keeps: [key] },
      findingOf(item, 'check'),
      'Another one',
    );
    expect(bringBack(after, both, 's2')).toBe(after);
  });
});
