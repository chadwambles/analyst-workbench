import { describe, expect, test } from 'vitest';
import sample from './sample.json';
import {
  addCase,
  addImported,
  addSet,
  backupName,
  canDraft,
  copiedMessage,
  countCases,
  copySet,
  countLabels,
  createSet,
  CSV_COLUMNS,
  csvRows,
  DATA_LIMIT,
  deleteCase,
  deleteSet,
  draftCases,
  draftMessage,
  draftNeeds,
  EMPTY,
  EMPTY_CHECK,
  isCaseComplete,
  isSameWork,
  isSavedWork,
  limitProblem,
  limitValues,
  nextStep,
  outdatedCases,
  outdatedMessage,
  readBackup,
  removeLimit,
  renameSet,
  restoreCase,
  restoreLimit,
  restoreQuestion,
  restoreSet,
  selectSet,
  setRule,
  setStatus,
  STATUS,
  stillOutdated,
  TITLE_LIMIT,
  toBackup,
  toMarkdown,
  undoDraft,
  undoImport,
  updateCase,
  updateSet,
  casePrompt,
} from './logic.js';

// Frozen, so a function that changes the work it was given fails the test.
const freeze = (value) => {
  Object.values(value).forEach((part) => {
    if (part && typeof part === 'object') freeze(part);
  });
  return Object.freeze(value);
};

const item = (kind, changes) => ({
  id: kind,
  kind,
  setup: 'a',
  steps: 'b',
  data: '',
  expected: 'c',
  ...changes,
});
const makeSet = (changes) =>
  freeze({
    id: 'set',
    title: 'Untitled test set',
    renamed: false,
    rule: 'Members can borrow 1 to 5 books',
    check: EMPTY_CHECK,
    drafted: null,
    cases: [],
    updatedAt: '',
    ...changes,
  });
const withCases = (...cases) => makeSet({ cases });

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  const statuses = Object.values(STATUS);
  expect(new Set(statuses).size).toBe(statuses.length);
  expect(statuses.at(-1)).toBe('Ready');
});

describe('R1. Status of a test set', () => {
  const all = [item('positive'), item('negative'), item('boundary')];

  test.each([
    ['Say what you are testing', makeSet({ rule: '', cases: all })],
    ['Say what you are testing', makeSet({ rule: ' \n ' })],
    ['No cases yet', withCases()],
    ['No negative case yet', withCases(item('positive'))],
    ['No negative case yet', withCases(item('boundary'))],
    ['No positive case yet', withCases(item('negative'))],
    ['No positive case yet', withCases(item('negative'), item('boundary'))],
    ['No boundary case yet', withCases(item('positive'), item('negative'))],
    [
      'Finish the cases',
      withCases(...all, item('boundary', { id: 'x', expected: '' })),
    ],
    ['Ready', withCases(...all)],
  ])('%s', (status, set) => {
    expect(setStatus(set)).toBe(status);
  });

  test('an unfinished case counts toward its kind', () => {
    const set = withCases(
      item('positive'),
      item('negative', { setup: '', expected: '' }),
    );
    expect(setStatus(set)).toBe('No boundary case yet');
  });

  test.each(['setup', 'steps', 'expected'])('a case needs its %s', (part) => {
    expect(isCaseComplete(item('positive', { [part]: '  ' }))).toBe(false);
  });

  test('test data is optional', () => {
    expect(isCaseComplete(item('positive', { data: '' }))).toBe(true);
  });
});

describe('R2. Title', () => {
  test('follows the first six words of the rule', () => {
    const set = setRule(makeSet(), ' one two  three four five six seven');
    expect(set.title).toBe('one two three four five six');
    expect(setRule(set, 'other').title).toBe('other');
    expect(setRule(set, ' ').title).toBe('Untitled test set');
  });

  test('is cut at the limit, and the rule at its own', () => {
    const set = setRule(makeSet(), 'x'.repeat(300));
    expect(set.title).toHaveLength(TITLE_LIMIT);
    expect(set.rule).toHaveLength(240);
  });

  test('has no spaces around it, also where it is cut', () => {
    const titleOf = (text) => renameSet(makeSet(), text).title;
    expect(titleOf(` ${'x'.repeat(80)}`)).toBe('x'.repeat(80));
    expect(titleOf(`${'x'.repeat(79)} y`)).toBe('x'.repeat(79));
  });

  test('stays once renamed, until it is cleared', () => {
    const named = renameSet(makeSet(), '  My title ');
    expect(named).toMatchObject({ title: 'My title', renamed: true });
    expect(setRule(named, 'other').title).toBe('My title');
    expect(renameSet(named, ' ')).toMatchObject({
      title: 'Members can borrow 1 to 5',
      renamed: false,
    });
  });
});

describe('The list of sets', () => {
  const data = freeze({
    sets: [createSet('a', 'then'), createSet('b', 'then')],
    selectedId: 'a',
  });
  const idsOf = ({ sets }) => sets.map(({ id }) => id);

  test('R2. a new set is untitled, goes on top and is selected', () => {
    const next = addSet(data, createSet('c', 'now'));
    expect(idsOf(next)).toEqual(['c', 'a', 'b']);
    expect(next.selectedId).toBe('c');
    expect(next.sets[0].title).toBe('Untitled test set');
    expect(setStatus(next.sets[0])).toBe('Say what you are testing');
  });

  test('R2. a new set has no cases, and its title follows the rule', () => {
    const set = createSet('c', 'now');
    expect(set).toEqual({
      id: 'c',
      title: 'Untitled test set',
      renamed: false,
      rule: '',
      check: EMPTY_CHECK,
      drafted: null,
      cases: [],
      updatedAt: 'now',
    });
    expect(setRule(set, 'Late fees').title).toBe('Late fees');
  });

  test('selects a set that is there, and no other', () => {
    expect(selectSet(data, 'b').selectedId).toBe('b');
    expect(selectSet(data, 'x')).toBe(data);
  });

  test('an edit changes one set and says when', () => {
    const next = updateSet(data, 'b', (set) => setRule(set, 'x'), 'now');
    expect(next.sets[1]).toMatchObject({ rule: 'x', updatedAt: 'now' });
    expect(next.sets[0]).toBe(data.sets[0]);
    expect(idsOf(next)).toEqual(['a', 'b']);
  });
});

test('the sample sets show every status', () => {
  const { sets, selectedId } = sample;
  expect(isSavedWork(sample)).toBe(true);
  expect(sets).toHaveLength(12);
  expect(new Set(sets.map(setStatus))).toEqual(new Set(Object.values(STATUS)));
  const ids = sets.flatMap(({ id, cases }) => [id, ...cases.map((c) => c.id)]);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toContain(selectedId);
  // The titles are the ones the tool would give.
  for (const set of sets) {
    if (!set.renamed) expect(setRule(set, set.rule).title).toBe(set.title);
  }
});

const CHECK = {
  ...EMPTY_CHECK,
  setup: 'a member with no late books',
  steps: 'they borrow books',
  expected: 'the loan is recorded',
};
const LIMIT = {
  ...CHECK,
  limitName: 'number of books',
  lowest: '1',
  highest: '5',
};

// A draft from the check, with ids in order.
function draft(check, cases = []) {
  let id = 0;
  return draftCases(makeSet({ check, cases }), () => `new-${(id += 1)}`);
}
const dataOf = ({ set }) =>
  set.cases.filter(({ kind }) => kind === 'boundary').map(({ data }) => data);

test.each([
  ['positive', 'setup', 'set up?'],
  ['negative', 'setup', 'what should make it fail?'],
  ['boundary', 'setup', 'set up?'],
  ['positive', 'steps', 'steps?'],
  ['negative', 'steps', 'steps?'],
  ['positive', 'data', 'optional'],
  ['boundary', 'data', 'optional'],
  ['positive', 'expected', 'what should happen?'],
  ['negative', 'expected', 'what should happen instead?'],
  ['boundary', 'expected', 'what should happen instead?'],
])('R3. an empty cell of a %s case, %s, asks %j', (kind, part, words) => {
  expect(casePrompt(kind, part)).toBe(words);
});

describe('R3. Drafting cases', () => {
  test('needs set up, steps and expected result', () => {
    expect(canDraft(CHECK)).toBe(true);
    for (const part of ['setup', 'steps', 'expected']) {
      expect(canDraft({ ...CHECK, [part]: ' ' })).toBe(false);
    }
  });

  test('without a limit: the check as written, and a refusal to finish', () => {
    const { set, added, skipped } = draft(CHECK);
    expect({ added, skipped }).toEqual({ added: 2, skipped: 0 });
    expect(set.cases).toEqual([
      {
        id: 'new-1',
        kind: 'positive',
        setup: CHECK.setup,
        steps: CHECK.steps,
        data: '',
        expected: CHECK.expected,
      },
      {
        id: 'new-2',
        kind: 'negative',
        setup: '',
        steps: CHECK.steps,
        data: '',
        expected: '',
      },
    ]);
    expect(setStatus(set)).toBe('No boundary case yet');
  });

  test('with a limit: also the values at it and just outside it', () => {
    const { set, added } = draft(LIMIT);
    expect(added).toBe(6);
    const rows = set.cases.slice(2);
    expect(rows.map(({ data, expected }) => [data, expected])).toEqual([
      ['number of books: 1', CHECK.expected],
      ['number of books: 0', ''],
      ['number of books: 5', CHECK.expected],
      ['number of books: 6', ''],
    ]);
    for (const { kind, setup, steps } of rows) {
      expect([kind, setup, steps]).toEqual([
        'boundary',
        CHECK.setup,
        CHECK.steps,
      ]);
    }
    expect(setStatus(set)).toBe('Finish the cases');
  });

  test('goes after the cases already there, and keeps the check', () => {
    const mine = item('positive');
    const { set } = draft(LIMIT, [mine]);
    expect(set.cases[0]).toEqual(mine);
    expect(set.cases).toHaveLength(7);
    expect(set.check).toEqual(LIMIT);
  });

  test('drafting again adds nothing, even once the cases are finished', () => {
    const finished = draft(LIMIT).set.cases.map((one) => ({
      ...one,
      setup: one.setup || 'a member with a late book',
      expected: one.expected || 'the loan is refused',
    }));
    const { set, added, skipped } = draft(LIMIT, finished);
    expect({ added, skipped }).toEqual({ added: 0, skipped: 6 });
    expect(set.cases).toEqual(finished);
  });

  test('spaces around the words do not make another case', () => {
    const pad = (one) =>
      Object.fromEntries(
        Object.entries(one).map(([key, text]) => [
          key,
          ['id', 'kind'].includes(key) ? text : `  ${text} `,
        ]),
      );
    const { cases } = draft(LIMIT).set;
    const none = { added: 0, skipped: 6 };
    expect(draft(LIMIT, cases.map(pad))).toMatchObject(none);
    expect(draft(pad(LIMIT), cases)).toMatchObject(none);
    // The refusal, with its set up filled in.
    const mine = item('negative', { steps: ` ${CHECK.steps} ` });
    expect(draft(CHECK, [mine])).toMatchObject({ added: 1, skipped: 1 });
    const spaced = { ...CHECK, steps: ` ${CHECK.steps} ` };
    const other = item('negative', { steps: CHECK.steps });
    expect(draft(spaced, [other])).toMatchObject({ added: 1, skipped: 1 });
  });

  test('spaces around the name of the limit are not in the test data', () => {
    expect(dataOf(draft({ ...LIMIT, limitName: ' books ' }))[0]).toBe(
      'books: 1',
    );
  });

  test('a new limit adds only its own values', () => {
    const { cases } = draft(LIMIT).set;
    const { set, added, skipped } = draft({ ...LIMIT, highest: '10' }, cases);
    expect({ added, skipped }).toEqual({ added: 2, skipped: 4 });
    expect(set.cases.slice(-2).map(({ data }) => data)).toEqual([
      'number of books: 10',
      'number of books: 11',
    ]);
  });

  test.each(['', 'abc', '0'])(
    'without a limit, a step of %j is ignored',
    (step) => {
      expect(draft({ ...CHECK, step })).toMatchObject({
        added: 2,
        problem: null,
      });
    },
  );

  test('a new set up gets its own cases, but no second refusal', () => {
    const { cases } = draft(LIMIT).set;
    const { added, skipped } = draft({ ...LIMIT, setup: 'a guest' }, cases);
    expect({ added, skipped }).toEqual({ added: 5, skipped: 1 });
  });

  test.each(['positive', 'boundary'])(
    'a %s case with the same steps does not stop the refusal',
    (kind) => {
      const { set } = draft(CHECK, [item(kind, { steps: CHECK.steps })]);
      expect(set.cases.map((one) => one.kind)).toEqual([
        kind,
        'positive',
        'negative',
      ]);
    },
  );

  test('the same words under another kind are another case', () => {
    const { setup, steps } = CHECK;
    const { added } = draft(CHECK, [item('boundary', { setup, steps })]);
    expect(added).toBe(2);
  });

  test('other steps get a refusal of their own', () => {
    const { cases } = draft(CHECK).set;
    expect(draft({ ...CHECK, steps: 'they renew' }, cases).added).toBe(2);
  });

  test.each([
    [1, 0, 'Added 1 case.'],
    [6, 0, 'Added 6 cases.'],
    [4, 2, 'Added 4 cases. 2 were already there.'],
    [2, 1, 'Added 2 cases. 1 was already there.'],
    [0, 6, 'Nothing was added. These cases are already there.'],
  ])('%i added and %i skipped: %s', (added, skipped, message) => {
    expect(draftMessage({ added, skipped })).toBe(message);
  });
});

describe('R3. Taking a draft back', () => {
  test('removes the drafted cases and keeps the others', () => {
    const mine = item('positive');
    const { set, ids } = draft(LIMIT, [mine]);
    const later = item('negative', { id: 'later' });
    const next = undoDraft({ ...set, cases: [...set.cases, later] }, ids, {
      drafted: CHECK,
    });
    expect(set.drafted).toEqual(LIMIT);
    expect(next.cases).toEqual([mine, later]);
    expect(next.drafted).toEqual(CHECK);
  });

  test('a limit goes away and comes back, and the check stays', () => {
    const removed = removeLimit(LIMIT);
    expect(removed).toEqual(CHECK);
    const edited = { ...removed, steps: 'they renew' };
    expect(restoreLimit(edited, LIMIT)).toEqual({
      ...LIMIT,
      steps: 'they renew',
    });
  });

  test.each([
    [{}, null],
    [{ expected: ' ' }, 'Fill in the expected result first.'],
    [
      { setup: '', steps: '', expected: '' },
      'Fill in the set up, the steps and the expected result first.',
    ],
  ])('says what is missing for %j', (changes, words) => {
    expect(draftNeeds({ ...CHECK, ...changes })).toBe(words);
  });
});

describe('R3. Cases that may not fit a new limit', () => {
  const finished = draft(LIMIT).set.cases.map((one) => ({
    ...one,
    expected: one.expected || 'the loan is refused',
  }));
  const namesOf = (check, cases = finished, drafted = LIMIT) =>
    outdatedCases(makeSet({ check, drafted, cases })).map(({ data }) => data);

  test('none while the limit is the same', () => {
    expect(namesOf(LIMIT)).toEqual([]);
    expect(namesOf({ ...LIMIT, highest: ' 5 ' })).toEqual([]);
    expect(namesOf({ ...LIMIT, expected: 'it is saved' })).toEqual([]);
  });

  test('none while the limit is the same, whatever the cases say', () => {
    const changed = finished.map((one) => ({ ...one, expected: 'it depends' }));
    expect(namesOf({ ...LIMIT, highest: '6' }, changed)).not.toEqual([]);
    const spaced = { ...LIMIT, lowest: ' 1 ', highest: ' 5 ' };
    for (const [check, drafted] of [
      [LIMIT, LIMIT],
      [spaced, LIMIT],
      [LIMIT, spaced],
    ]) {
      expect(namesOf(check, changed, drafted)).toEqual([]);
    }
  });

  test('spaces around the words make no difference', () => {
    const pad = (one, ...parts) => ({
      ...one,
      ...Object.fromEntries(parts.map((part) => [part, ` ${one[part]} `])),
    });
    const spaced = finished.map((one) =>
      pad(one, 'setup', 'steps', 'expected'),
    );
    const words = ['setup', 'steps', 'expected'];
    for (const [highest, name] of [
      ['4', 'number of books: 5'],
      ['6', 'number of books: 6'],
    ]) {
      const check = { ...LIMIT, highest };
      expect(namesOf(check, spaced)).toEqual([name]);
      expect(
        namesOf(pad(check, ...words), finished, pad(LIMIT, ...words)),
      ).toEqual([name]);
    }
  });

  test('a limit with a longer name is another one', () => {
    const other = finished.map((one) => ({
      ...one,
      data: one.data.replace('books', 'people'),
    }));
    expect(namesOf({ ...LIMIT, highest: '6' }, other)).toEqual([]);
  });

  test('none before the first draft', () => {
    expect(namesOf({ ...LIMIT, highest: '6' }, finished, null)).toEqual([]);
  });

  test('also when the expected result was reworded', () => {
    const check = { ...LIMIT, highest: '4', expected: 'it is saved' };
    expect(namesOf(check)).toEqual(['number of books: 5']);
  });

  test('a refused value that is now allowed', () => {
    expect(namesOf({ ...LIMIT, highest: '6' })).toEqual(['number of books: 6']);
  });

  test('an allowed value that is now refused', () => {
    const check = { ...LIMIT, lowest: '2', highest: '4' };
    expect(namesOf(check)).toEqual([
      'number of books: 1',
      'number of books: 5',
    ]);
  });

  test('leaves alone what is unfinished or about something else', () => {
    const check = { ...LIMIT, highest: '6' };
    const change = (changes) =>
      finished.map((one) =>
        one.data === 'number of books: 6' ? { ...one, ...changes } : one,
      );
    for (const changes of [
      { expected: ' ' },
      { kind: 'negative' },
      { setup: 'a guest' },
      { steps: 'they renew' },
      { data: 'number of days: 6' },
      { data: 'number of books: six' },
    ]) {
      expect(namesOf(check, change(changes))).toEqual([]);
    }
    expect(namesOf(CHECK)).toEqual([]);
  });

  test('is named until it says something else or goes away', () => {
    const set = withCases(item('boundary'), item('positive'));
    const named = [set.cases[0]];
    const change = (part, value) => updateCase(set, 'boundary', part, value);
    expect(stillOutdated(named, change('expected', 'c'))).toEqual(named);
    for (const part of ['setup', 'steps', 'data', 'expected']) {
      expect(stillOutdated(named, change(part, 'new'))).toEqual([]);
    }
    expect(stillOutdated(named, change('kind', 'negative'))).toEqual([]);
    expect(stillOutdated(named, withCases(item('positive')))).toEqual([]);
  });

  test('the message is about the case it names, not the first one', () => {
    const set = withCases(item('positive'), item('boundary'));
    const named = [set.cases[1]];
    expect(stillOutdated(named, set)).toEqual(named);
    expect(
      stillOutdated(named, updateCase(set, 'positive', 'steps', 'new')),
    ).toEqual(named);
  });

  test('names one or more', () => {
    const cases = [{ data: 'books: 6' }, { data: 'books: 7' }];
    expect(outdatedMessage(cases.slice(0, 1))).toBe(
      'Check this case. It may not fit the new limit: books: 6.',
    );
    expect(outdatedMessage(cases)).toBe(
      'Check these cases. They may not fit the new limit: books: 6, books: 7.',
    );
  });
});

describe('R4. Limits', () => {
  test('a ticked limit with nothing in it is asked about', () => {
    expect(limitProblem(CHECK, true).field).toBe('limitName');
  });

  test.each([
    ['1', '5', '1', ['1', '0', '5', '6']],
    ['3', '3', '1', ['3', '2', '4']],
    ['5', ' 5.0 ', '1', ['5', '4', '6']],
    ['', '5', '0.1', ['5', '5.1']],
    ['5', '', '0.1', ['5', '4.9']],
    ['0.3', '1.1', '0.1', ['0.3', '0.2', '1.1', '1.2']],
    ['0', '', '1', ['0', '-1']],
    ['-10', '-0.5', '0.25', ['-10', '-10.25', '-0.5', '-0.25']],
    ['', '-1', '1', ['-1', '0']],
    ['5.00', '10.500', '1', ['5', '4', '10.5', '11.5']],
    ['.5', '007', '1', ['0.5', '-0.5', '7', '8']],
    ['\u22125', '', '1', ['-5', '-6']],
    [
      '',
      '99999999999999999999',
      '1',
      ['99999999999999999999', '100000000000000000000'],
    ],
  ])('%j to %j in steps of %j', (lowest, highest, step, values) => {
    const check = { ...LIMIT, lowest, highest, step };
    expect(limitProblem(check)).toBeNull();
    expect(limitValues(check).map(({ value }) => value)).toEqual(values);
  });

  test('a check without a limit has no problem and no values', () => {
    expect(limitProblem(CHECK)).toBeNull();
    expect(limitValues(CHECK)).toEqual([]);
  });

  test.each([
    ['limitName', { limitName: ' ' }, 'what is limited'],
    ['lowest', { lowest: '', highest: ' ' }, 'lowest, the highest or both'],
    ['lowest', { lowest: 'five' }, 'has to be a number'],
    ['highest', { highest: '1e3' }, 'has to be a number'],
    ['highest', { highest: '1 000' }, 'has to be a number'],
    ['highest', { highest: '.' }, 'has to be a number'],
    ['highest', { highest: '1,000' }, 'without commas, such as 1000'],
    ['step', { step: '0,1' }, 'without commas'],
    ['step', { step: '' }, 'has to be a number'],
    ['step', { step: '0.0' }, 'more than 0'],
    ['step', { step: '-1' }, 'more than 0'],
    ['lowest', { lowest: '5', highest: '1' }, 'higher than the highest'],
    ['lowest', { lowest: '-1', highest: '-1.1' }, 'higher than the highest'],
    [
      'limitName',
      {
        limitName: 'x'.repeat(80),
        highest: '9'.repeat(20),
        step: `.${'0'.repeat(18)}1`,
      },
      'shorter name',
    ],
  ])('stops at %s with %j', (field, changes, words) => {
    const check = { ...LIMIT, ...changes };
    const problem = limitProblem(check);
    expect(problem.field).toBe(field);
    expect(problem.message).toContain(words);
    const mine = [item('positive')];
    const result = draft(check, mine);
    expect(result).toMatchObject({ added: 0, skipped: 0, problem });
    expect(result.set.cases).toEqual(mine);
  });

  test('a draft that is stopped has no new cases to take back', () => {
    expect(draft({ ...LIMIT, lowest: 'five' }).ids).toEqual([]);
  });

  test('test data of 120 characters fits', () => {
    const check = {
      ...LIMIT,
      limitName: 'x'.repeat(80),
      highest: '9'.repeat(20),
      step: `.${'0'.repeat(16)}1`,
    };
    expect(limitProblem(check)).toBeNull();
    expect(dataOf(draft(check)).at(-1)).toHaveLength(120);
  });

  test('the longest name and plain numbers still fit', () => {
    const check = { ...LIMIT, limitName: 'x'.repeat(80) };
    const all = dataOf(draft(check));
    expect(all).toHaveLength(4);
    for (const data of all) {
      expect(data.length).toBeLessThanOrEqual(DATA_LIMIT);
    }
  });
});

describe('R5. The callout', () => {
  const [good, bad, edge] = ['positive', 'negative', 'boundary'].map((kind) =>
    item(kind),
  );
  const half = item('boundary', { id: 'half', steps: ' ', expected: '' });

  test.each([
    ['Write the rule', makeSet({ rule: ' ' }), 'rule'],
    ['Go to the check', withCases(), 'check-setup'],
    [
      'Go to the check',
      makeSet({ check: { ...CHECK, steps: '' } }),
      'check-steps',
    ],
    ['Go to the check', makeSet({ check: CHECK }), 'check-draft'],
    ['Finish the next case', withCases(good, bad, half), 'half-steps'],
  ])('%s', (action, set, fieldId) => {
    expect(nextStep(set)).toMatchObject({ action, fieldId });
    expect(nextStep(set).kind).toBeUndefined();
  });

  test.each([
    [
      makeSet({ rule: '' }),
      'Say what you are testing, so it is clear what these cases prove.',
    ],
    [
      withCases(),
      'There are no cases yet. Write one check, then draft cases from it.',
    ],
    [withCases(good, edge), 'No case shows what should be refused.'],
    [withCases(bad, edge), 'No case shows the rule working.'],
    [withCases(good, bad), 'No case tests where the line sits.'],
  ])('case %#: %s', (set, message) => {
    expect(nextStep(set).message).toBe(message);
  });

  test.each([
    ['negative', withCases(good, edge)],
    ['positive', withCases(bad, edge)],
    ['boundary', withCases(good, bad)],
  ])('adds the %s case that is missing', (kind, set) => {
    const { fieldId, ...step } = nextStep(set);
    expect(fieldId).toBeUndefined();
    expect(step).toMatchObject({ kind, action: `Add a ${kind} case` });
  });

  test('counts what is unfinished, and is gone once ready', () => {
    expect(nextStep(withCases(good, bad, half)).message).toBe(
      '1 case still needs finishing.',
    );
    const two = withCases({ ...good, setup: '' }, bad, half);
    expect(nextStep(two).message).toBe('2 cases still need finishing.');
    expect(nextStep(withCases(good, bad, edge))).toBeNull();
  });
});

describe('R7. Adding and changing a case by hand', () => {
  test('takes the first kind that is missing, then positive', () => {
    let set = withCases(item('negative'));
    for (const id of ['a', 'b', 'c']) set = freeze(addCase(set, id));
    expect(set.cases.map(({ kind }) => kind)).toEqual([
      'negative',
      'positive',
      'boundary',
      'positive',
    ]);
    expect(addCase(set, 'd', 'boundary').cases.at(-1)).toEqual({
      id: 'd',
      kind: 'boundary',
      setup: '',
      steps: '',
      data: '',
      expected: '',
    });
  });

  test('changes one part of one case, up to its limit', () => {
    const set = withCases(item('positive'), item('negative'));
    const next = updateCase(set, 'negative', 'kind', 'boundary');
    expect(next.cases[1]).toEqual({ ...set.cases[1], kind: 'boundary' });
    expect(next.cases[0]).toBe(set.cases[0]);
    for (const [part, limit] of [
      ['setup', 240],
      ['steps', 240],
      ['data', 120],
      ['expected', 240],
    ]) {
      const long = updateCase(set, 'positive', part, 'x'.repeat(300));
      expect(long.cases[0][part]).toHaveLength(limit);
    }
  });
});

test('R6. Counts every case, and those still to finish', () => {
  const set = withCases(
    item('positive'),
    item('negative', { expected: '' }),
    item('boundary'),
    item('boundary', { setup: ' ' }),
  );
  expect(countCases(set)).toEqual({
    total: 4,
    positive: 1,
    negative: 1,
    boundary: 2,
    unfinished: 2,
  });
  expect(countLabels(set).map(({ id }) => id)).toEqual([
    'total',
    'positive',
    'negative',
    'boundary',
    'unfinished',
  ]);
  const wordsOf = (labels) => labels.map(({ count, words }) => [count, words]);
  expect(wordsOf(countLabels(set))).toEqual([
    [4, 'cases'],
    [1, 'positive'],
    [1, 'negative'],
    [2, 'boundary'],
    [2, 'to finish'],
  ]);
  expect(countLabels(withCases(item('positive')))[0].words).toBe('case');
});

describe('R2. Duplicate', () => {
  const set = makeSet({
    title: 'x'.repeat(80),
    check: LIMIT,
    drafted: LIMIT,
    cases: [item('positive'), item('negative')],
  });
  let made = 0;
  const copy = copySet(set, () => `copy-${(made += 1)}`, 'now');

  test('has its own title and ids, and the same work', () => {
    expect(copy.title).toBe(`Copy of ${'x'.repeat(72)}`);
    expect(copy).toMatchObject({ renamed: true, updatedAt: 'now' });
    expect([copy.id, ...copy.cases.map(({ id }) => id)]).toEqual([
      'copy-1',
      'copy-2',
      'copy-3',
    ]);
    expect(copy.check).toEqual(LIMIT);
    expect(copy.drafted).toEqual(LIMIT);
    const wordsOf = ({ cases }) => cases.map((one) => ({ ...one, id: '' }));
    expect(wordsOf(copy)).toEqual(wordsOf(set));
  });

  test('goes on top', () => {
    const data = addSet({ sets: [set], selectedId: 'set' }, copy);
    expect(data.sets.map(({ id }) => id)).toEqual(['copy-1', 'set']);
    expect(data.selectedId).toBe('copy-1');
  });
});

describe('R8. Deleting', () => {
  const data = freeze({
    sets: ['a', 'b', 'c'].map((id) => createSet(id, 'then')),
    selectedId: 'b',
  });
  const idsOf = ({ sets }) => sets.map(({ id }) => id);

  test.each([
    ['a', ['b', 'c'], 'b'],
    ['b', ['a', 'c'], 'c'],
    ['c', ['a', 'b'], 'b'],
    ['x', ['a', 'b', 'c'], 'b'],
  ])('deleting %s selects a neighbor', (id, left, selected) => {
    const next = deleteSet(data, id);
    expect(idsOf(next)).toEqual(left);
    expect(next.selectedId).toBe(selected);
  });

  test('a set comes back in its place, also under a new one', () => {
    const without = deleteSet(data, 'b');
    expect(idsOf(restoreSet(without, data, 'b'))).toEqual(['a', 'b', 'c']);
    const later = addSet(without, createSet('new', 'now'));
    const next = restoreSet(later, data, 'b');
    expect(idsOf(next)).toEqual(['new', 'a', 'b', 'c']);
    expect(next.selectedId).toBe('b');
    expect(restoreSet(next, data, 'b')).toBe(next);
  });

  test('the last set leaves nothing selected', () => {
    const one = { sets: [createSet('a', '')], selectedId: 'a' };
    expect(deleteSet(one, 'a')).toEqual(EMPTY);
  });

  test('a deleted case is gone, and the others stay', () => {
    const set = withCases(item('positive'), item('negative'), item('boundary'));
    expect(deleteCase(set, 'negative').cases).toEqual([
      set.cases[0],
      set.cases[2],
    ]);
  });

  test('a case comes back in its place, and later edits stay', () => {
    const set = withCases(item('positive'), item('negative'), item('boundary'));
    const later = addCase(
      updateCase(deleteCase(set, 'negative'), 'positive', 'steps', 'new'),
      'later',
    );
    const next = restoreCase(later, set, 'negative');
    expect(next.cases.map(({ id }) => id)).toEqual([
      'positive',
      'negative',
      'boundary',
      'later',
    ]);
    expect(next.cases[0].steps).toBe('new');
    expect(restoreCase(next, set, 'negative')).toBe(next);
  });
});

describe('R9. Saved work', () => {
  const set = withCases(item('positive'), item('negative'));
  const data = { sets: [set], selectedId: 'set' };
  const withSet = (changes) => ({ ...data, sets: [{ ...set, ...changes }] });

  test('accepts the shape in the spec', () => {
    expect(isSavedWork(EMPTY)).toBe(true);
    expect(isSavedWork(data)).toBe(true);
    expect(isSavedWork(withSet({ drafted: LIMIT }))).toBe(true);
  });

  test.each([
    ['nothing', null],
    ['a list', []],
    ['no sets', { selectedId: null }],
    ['a wrong selection', { ...data, selectedId: 4 }],
    ['an empty set', { ...data, sets: [null] }],
    ['a missing rule', withSet({ rule: undefined })],
    ['a missing check', withSet({ check: undefined })],
    ['half a check', withSet({ check: { ...CHECK, step: undefined } })],
    ['a wrong last draft', withSet({ drafted: undefined })],
    ['words for whether it was renamed', withSet({ renamed: 'yes' })],
    ['no cases list', withSet({ cases: undefined })],
    ['two sets with one id', { ...data, sets: [set, set] }],
    ['two cases with one id', withSet({ cases: [set.cases[0], set.cases[0]] })],
    ['an unknown kind', withSet({ cases: [item('maybe')] })],
    ['a kind every object has', withSet({ cases: [item('toString')] })],
    [
      'a cell that is not text',
      withSet({ cases: [item('positive', { data: 5 })] }),
    ],
  ])('refuses %s', (_, value) => {
    expect(isSavedWork(value)).toBe(false);
  });

  test('opening another set is not a change', () => {
    expect(isSameWork(data, { ...data, selectedId: null })).toBe(true);
    expect(isSameWork(data, withSet({ rule: 'other' }))).toBe(false);
  });
});

describe('R10. Import', () => {
  const ids = () => {
    let next = 0;
    return () => `new-${(next += 1)}`;
  };
  const before = freeze({
    sets: [makeSet({ id: 'one' }), makeSet({ id: 'two' })],
    selectedId: 'two',
  });
  const after = freeze(
    addImported(before, [withCases(item('positive')), makeSet()], ids(), 'now'),
  );

  test('sets go to the end with new ids, and the first one opens', () => {
    expect(after.sets.slice(0, 2)).toEqual(before.sets);
    expect(after.sets.slice(2).map(({ id }) => id)).toEqual(['new-1', 'new-3']);
    expect(after.sets[2].cases[0].id).toBe('new-2');
    expect(after.selectedId).toBe('new-1');
    expect(isSavedWork(after)).toBe(true);
  });

  test('Undo removes the import and nothing else', () => {
    expect(undoImport(after, before, after)).toEqual(before);
    const extra = addSet(after, makeSet({ id: 'later' }));
    expect(undoImport(extra, before, after)).toEqual({
      sets: [makeSet({ id: 'later' }), ...before.sets],
      selectedId: 'later',
    });
    const none = { sets: [], selectedId: null };
    expect(undoImport(after, none, after)).toEqual(none);
  });
});

describe('Exports', () => {
  const half = item('boundary', { id: 'half', expected: ' ' });

  test('Markdown has the title, the rule and a line per complete case', () => {
    const set = {
      ...withCases(
        item('positive'),
        half,
        item('boundary', { data: 'books: 5', expected: 'It works!' }),
      ),
      title: 'Loans',
    };
    expect(toMarkdown(set)).toBe(
      `## Loans

Rule: Members can borrow 1 to 5 books

- **Positive.** Set up: a. Steps: b. Expected: c.
- **Boundary.** Set up: a. Steps: b. Test data: books: 5. Expected: It works!
`,
    );
  });

  test('Markdown without a rule or complete cases', () => {
    expect(toMarkdown(makeSet({ rule: ' ', cases: [half] }))).toBe(
      '## Untitled test set\n\nRule: (what are you testing?)\n',
    );
  });

  test('Markdown marks typed labels and symbols', () => {
    const text = toMarkdown(
      withCases(
        item('positive', {
          setup: 'see steps: 1, and Test  data: 2',
          steps: 'type *this*',
          expected: 'Expected\\: x',
        }),
      ),
    );
    expect(text).toContain(
      'Set up: see steps\\: 1, and Test data\\: 2. Steps: type \\*this\\*. Expected: Expected\\\\: x.',
    );
  });

  test.each([
    ['Press Save', 'Press Save.'],
    ['Press Save.', 'Press Save\\.'],
    ['wait...', 'wait..\\.'],
    ['5.', '5\\.'],
    ['a\\.', 'a\\\\\\.'],
    ['Done! Then wait', 'Done! Then wait.'],
    ['Done!', 'Done!'],
  ])('Markdown marks a typed period at the end: %s', (steps, words) => {
    expect(toMarkdown(withCases(item('positive', { steps })))).toContain(
      `Steps: ${words} Expected: c.`,
    );
  });

  test('says how many cases the copy leaves out', () => {
    const say = (...cases) => copiedMessage(withCases(...cases));
    expect(say(item('positive'))).toBe('Copied.');
    expect(say(half)).toBe('Copied. 1 unfinished case was left out.');
    expect(say(half, half)).toBe('Copied. 2 unfinished cases were left out.');
  });

  test('CSV rows: one per case, and one for a set without cases', () => {
    const first = withCases(item('positive', { data: '007' }), half);
    const rows = csvRows({ sets: [first, makeSet({ title: 'Empty' })] });
    expect(rows).toEqual([
      {
        'test set': 'Untitled test set',
        rule: first.rule,
        kind: 'Positive',
        'set up': 'a',
        steps: 'b',
        'test data': '007',
        'expected result': 'c',
        status: 'No negative case yet',
        'set number': 1,
      },
      expect.objectContaining({ kind: 'Boundary', status: 'incomplete' }),
      {
        'test set': 'Empty',
        rule: first.rule,
        status: 'No cases yet',
        'set number': 2,
      },
    ]);
    const keys = CSV_COLUMNS.map(({ key }) => key);
    expect(Object.keys(rows[0]).sort()).toEqual([...keys].sort());
  });

  test('a backup comes back as it was, and nothing else does', () => {
    const data = { sets: [makeSet({ check: LIMIT })], selectedId: 'set' };
    expect(readBackup(toBackup(data))).toEqual(data);
    for (const text of ['', 'x', '{}', '{"stories":[],"selectedId":null}']) {
      expect(readBackup(text)).toBeNull();
    }
    expect(backupName(new Date(2026, 0, 5))).toBe(
      'test-sets-backup-2026-01-05.json',
    );
  });

  test.each([
    [1, 1, 'Replace your test set with the one in this backup?'],
    [12, 3, 'Replace your 12 test sets with the 3 in this backup?'],
  ])('asks about %i and %i', (here, inBackup, words) => {
    expect(restoreQuestion(here, inBackup)).toBe(words);
  });
});
