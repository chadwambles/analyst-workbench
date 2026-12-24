import { describe, expect, test } from 'vitest';
import sample from './sample.json';
import {
  addCheck,
  addImported,
  addStory,
  backupName,
  copyStory,
  countChecks,
  countLabels,
  createStory,
  CSV_COLUMNS,
  csvRows,
  deleteCheck,
  deleteStory,
  EMPTY,
  importedStory,
  isCheckComplete,
  isSameWork,
  isSavedWork,
  nextStep,
  renameStory,
  restoreCheck,
  restoreQuestion,
  restoreStory,
  PARTS,
  readBackup,
  selectStory,
  setPart,
  setWhat,
  STATUS,
  storyStatus,
  toBackup,
  toMarkdown,
  undoImport,
  updateCheck,
  updateStory,
} from './logic.js';

const check = (kind, changes) => ({
  id: kind,
  kind,
  given: 'a',
  when: 'b',
  then: 'c',
  ...changes,
});

// Frozen, so a function that changes the story it was given fails the test.
const story = (changes) =>
  Object.freeze({
    id: 's1',
    title: 'Untitled story',
    renamed: false,
    who: 'analyst',
    what: 'a clear story',
    why: 'it can be tested',
    checks: [],
    ...changes,
  });

const allow = check('allow');
const refuse = check('refuse');
const edge = check('edge');

describe('storyStatus', () => {
  test('uses the words from the spec', () => {
    expect(Object.values(STATUS)).toEqual([
      'Finish the sentence',
      'No checks yet',
      'Nothing refused yet',
      'Nothing allowed yet',
      'Needs an edge case',
      'Ready',
    ]);
  });

  test.each([
    ['no checks', [], 'No checks yet'],
    ['AC-7: one allow check', [allow], 'Nothing refused yet'],
    ['one edge check', [edge], 'Nothing refused yet'],
    ['allow and edge', [allow, edge], 'Nothing refused yet'],
    ['one refuse check', [refuse], 'Nothing allowed yet'],
    ['refuse and edge', [refuse, edge], 'Nothing allowed yet'],
    ['AC-8: allow and refuse', [allow, refuse], 'Needs an edge case'],
    ['AC-9: one of each kind', [allow, refuse, edge], 'Ready'],
    ['one of each in another order', [edge, refuse, allow], 'Ready'],
  ])('%s', (_, checks, expected) => {
    expect(storyStatus(story({ checks }))).toBe(expected);
  });

  test.each(['who', 'what', 'why'])(
    'AC-6: an empty %s wins over complete checks',
    (part) => {
      for (const empty of ['', '   ', '\n']) {
        const unfinished = story({
          checks: [allow, refuse, edge],
          [part]: empty,
        });
        expect(storyStatus(unfinished)).toBe('Finish the sentence');
      }
    },
  );

  test('an empty sentence wins over no checks', () => {
    expect(storyStatus(story({ who: '' }))).toBe('Finish the sentence');
  });

  test('AC-10: a refuse check with an empty Then does not count', () => {
    const unfinished = check('refuse', { then: '' });
    expect(storyStatus(story({ checks: [unfinished] }))).toBe(
      'Nothing refused yet',
    );
    expect(storyStatus(story({ checks: [allow, unfinished, edge] }))).toBe(
      'Nothing refused yet',
    );
  });

  test.each([
    ['allow', 'Nothing allowed yet'],
    ['edge', 'Needs an edge case'],
  ])('an incomplete %s check does not count', (kind, expected) => {
    const checks = [allow, refuse, edge].map((item) =>
      item.kind === kind ? { ...item, given: ' ' } : item,
    );
    expect(storyStatus(story({ checks }))).toBe(expected);
  });
});

describe('isCheckComplete', () => {
  test('needs Given, When and Then', () => {
    expect(isCheckComplete(allow)).toBe(true);
    for (const part of ['given', 'when', 'then']) {
      expect(isCheckComplete(check('allow', { [part]: '' }))).toBe(false);
      expect(isCheckComplete(check('allow', { [part]: '  ' }))).toBe(false);
    }
  });
});

describe('countChecks', () => {
  test('AC-13: a story with no checks counts nothing', () => {
    expect(countChecks(story())).toEqual({
      total: 0,
      refuse: 0,
      allow: 0,
      edge: 0,
    });
  });

  test('counts complete checks by kind and leaves out incomplete ones', () => {
    const checks = [
      refuse,
      refuse,
      refuse,
      allow,
      allow,
      edge,
      check('edge', { when: '' }),
      check('refuse', { then: ' ' }),
    ];
    expect(countChecks(story({ checks }))).toEqual({
      total: 6,
      refuse: 3,
      allow: 2,
      edge: 1,
    });
  });
});

describe('countLabels', () => {
  const words = (checks) =>
    countLabels(story({ checks })).map((c) => `${c.count} ${c.words}`);

  test('AC-13: a story with no checks reads all zeros', () => {
    expect(words([])).toEqual([
      '0 checks',
      '0 refuse',
      '0 allow',
      '0 edge cases',
    ]);
  });

  test('one and many read as plain English', () => {
    expect(words([allow])).toEqual([
      '1 check',
      '0 refuse',
      '1 allows',
      '0 edge cases',
    ]);
    expect(words([refuse, refuse, edge])).toEqual([
      '3 checks',
      '2 refuse',
      '0 allow',
      '1 edge case',
    ]);
  });
});

describe('nextStep', () => {
  test('AC-9: a ready story has none', () => {
    expect(nextStep(story({ checks: [allow, refuse, edge] }))).toBeNull();
  });

  test.each([
    ['who', { who: ' ', what: '' }],
    ['what', { what: '', why: '' }],
    ['why', { why: '' }],
  ])('the sentence comes first, at its first gap: %s', (fieldId, changes) => {
    const step = nextStep(story({ checks: [allow], ...changes }));
    expect(step).toMatchObject({ action: 'Finish the sentence', fieldId });
    expect(step.kind).toBeUndefined();
  });

  test.each([
    ['allow', 'Add an allowing case', []],
    ['refuse', 'Add a refusing case', [allow]],
    ['allow', 'Add an allowing case', [refuse]],
    ['edge', 'Add an edge case', [allow, refuse]],
  ])('asks for %s: %s', (kind, action, checks) => {
    const step = nextStep(story({ checks }));
    expect(step).toMatchObject({ kind, action });
    expect(step.fieldId).toBeUndefined();
  });

  test.each([
    [
      'Finish the refusing case',
      'refuse-then',
      [allow, check('refuse', { then: ' ' })],
    ],
    [
      'Finish the allowing case',
      'allow-given',
      [refuse, check('allow', { given: '', then: '' })],
    ],
    [
      'Finish the edge case',
      'edge-when',
      [allow, refuse, check('edge', { when: '' })],
    ],
  ])('an unfinished check is finished first: %s', (action, fieldId, checks) => {
    expect(nextStep(story({ checks }))).toMatchObject({ action, fieldId });
  });
});

describe('title', () => {
  test('AC-2: follows the first six words of [what]', () => {
    const next = setWhat(story(), 'one two three four five six seven');
    expect(next.what).toBe('one two three four five six seven');
    expect(next.title).toBe('one two three four five six');
  });

  test('ignores extra spaces and line breaks between words', () => {
    expect(setWhat(story(), '  one \n two  ').title).toBe('one two');
  });

  test('is "Untitled story" while [what] is empty', () => {
    expect(setWhat(story(), '').title).toBe('Untitled story');
    expect(setWhat(story(), '   ').title).toBe('Untitled story');
  });

  test('AC-3: does not change once the story is renamed', () => {
    const renamed = renameStory(story(), 'My title');
    expect(renamed).toMatchObject({ title: 'My title', renamed: true });
    const next = setWhat(renamed, 'something else entirely');
    expect(next.title).toBe('My title');
    expect(next.what).toBe('something else entirely');
  });

  test('AC-5: stops at exactly 80 characters', () => {
    const eighty = 'x'.repeat(80);
    expect(renameStory(story(), eighty).title).toBe(eighty);
    expect(renameStory(story(), `${eighty}y`).title).toBe(eighty);
    expect(setWhat(story(), `${eighty}y`).title).toBe(eighty);
  });

  test('has no spaces around it, even after it is cut', () => {
    expect(renameStory(story(), '  My title ').title).toBe('My title');
    expect(renameStory(story(), `${'x'.repeat(79)} yy`).title).toBe(
      'x'.repeat(79),
    );
  });

  test('follows [what] again when it is cleared', () => {
    const renamed = renameStory(story({ what: 'a clear story' }), 'My title');
    const cleared = renameStory(renamed, '  ');
    expect(cleared).toMatchObject({ title: 'a clear story', renamed: false });
    expect(setWhat(cleared, 'new words').title).toBe('new words');
    expect(renameStory(story({ what: '' }), '').title).toBe('Untitled story');
  });
});

describe('the sentence', () => {
  test('has the prompts from the spec', () => {
    expect(Object.values(PARTS).map(({ prompt }) => prompt)).toEqual([
      'who is this for?',
      'what do they want?',
      'why does it matter?',
    ]);
  });

  test.each([
    ['who', 120],
    ['what', 240],
    ['why', 240],
  ])('%s changes only its own part and stops at %i', (part, limit) => {
    const full = 'x'.repeat(limit);
    const next = setPart(story({ renamed: true }), part, `${full}y`);
    expect(next).toEqual(story({ renamed: true, [part]: full }));
  });

  test('AC-2: changing [what] changes the title too', () => {
    expect(setPart(story(), 'what', 'new words').title).toBe('new words');
    expect(setPart(story(), 'who', 'someone').title).toBe('Untitled story');
  });
});

describe('editing checks', () => {
  test('a new check goes at the end, empty', () => {
    const next = addCheck(story({ checks: [refuse] }), 'new');
    expect(next.checks).toEqual([
      refuse,
      { id: 'new', kind: 'allow', given: '', when: '', then: '' },
    ]);
  });

  test.each([
    [[], 'allow'],
    [[allow], 'refuse'],
    [[allow, refuse], 'edge'],
    [[edge], 'allow'],
    [[allow, edge], 'refuse'],
    [[allow, refuse, edge], 'allow'],
    [[check('allow', { given: '' })], 'refuse'],
  ])('case %#: a new check is the first kind missing', (checks, kind) => {
    expect(addCheck(story({ checks }), 'new').checks.at(-1).kind).toBe(kind);
  });

  test('the callout can choose the kind of a new check', () => {
    const { checks } = addCheck(story(), 'new', 'edge');
    expect(checks).toMatchObject([{ id: 'new', kind: 'edge', given: '' }]);
  });

  test('AC-12: changing the kind changes the status and counts', () => {
    const before = story({ checks: [allow, refuse, edge] });
    const after = updateCheck(before, 'edge', 'kind', 'allow');
    expect(storyStatus(before)).toBe('Ready');
    expect(storyStatus(after)).toBe('Needs an edge case');
    expect(countChecks(after)).toEqual({
      total: 3,
      refuse: 1,
      allow: 2,
      edge: 0,
    });
  });

  test('a cell changes alone and stops at 240 characters', () => {
    const full = 'x'.repeat(240);
    const before = story({ checks: [allow, refuse] });
    const { checks } = updateCheck(before, 'refuse', 'then', `${full}y`);
    expect(checks).toEqual([allow, { ...refuse, then: full }]);
  });

  test('deleting removes only that check', () => {
    const before = story({ checks: [allow, refuse, edge] });
    expect(deleteCheck(before, 'refuse').checks).toEqual([allow, edge]);
  });
});

describe('deleting and undoing', () => {
  const list = (...ids) => ({
    stories: ids.map((id) => story({ id, checks: [allow, refuse, edge] })),
    selectedId: ids[0] ?? null,
  });
  const ids = (data) => data.stories.map(({ id }) => id);

  test.each([
    ['the next one down', 'b', ['a', 'c'], 'c'],
    ['the one above, after the last', 'c', ['a', 'b'], 'b'],
  ])('deleting a story selects %s', (_, id, left, selected) => {
    const after = deleteStory(list('a', 'b', 'c'), id);
    expect(ids(after)).toEqual(left);
    expect(after.selectedId).toBe(selected);
  });

  test('deleting the only story leaves nothing', () => {
    expect(deleteStory(list('a'), 'a')).toEqual(EMPTY);
    const data = list('a');
    expect(deleteStory(data, 'missing')).toBe(data);
  });

  test.each(['a', 'b', 'c'])(
    'AC-4: story %s returns to its place with its checks',
    (id) => {
      const before = list('a', 'b', 'c');
      const after = restoreStory(deleteStory(before, id), before, id);
      expect(after).toEqual({ ...before, selectedId: id });
    },
  );

  test('a story keeps its place when others were added on top', () => {
    const before = list('a', 'b', 'c');
    const later = addStory(deleteStory(before, 'b'), story({ id: 'new' }));
    const after = restoreStory(later, before, 'b');
    expect(ids(after)).toEqual(['new', 'a', 'b', 'c']);
    expect(restoreStory(after, before, 'b')).toBe(after);
  });

  test.each(['allow', 'refuse', 'edge'])(
    'check %s returns to its place, and later edits stay',
    (id) => {
      const before = list('a', 'b');
      const edit = (item) =>
        setPart(addCheck(deleteCheck(item, id), 'new'), 'who', 'edited');
      const later = selectStory(updateStory(before, 'a', edit, 'now'), 'b');
      const after = restoreCheck(later, before.stories[0], id);
      expect(after.stories[0].checks.map((item) => item.id)).toEqual([
        'allow',
        'refuse',
        'edge',
        'new',
      ]);
      expect(after.stories[0].who).toBe('edited');
      expect(after.selectedId).toBe('a');
      expect(restoreCheck(after, before.stories[0], id)).toBe(after);
    },
  );

  test('a check whose story is gone stays deleted', () => {
    const before = list('a', 'b');
    const later = deleteStory(before, 'a');
    expect(restoreCheck(later, before.stories[0], 'edge')).toBe(later);
  });
});

describe('copyStory', () => {
  const makeIds = () => {
    let count = 0;
    return () => `copy-${(count += 1)}`;
  };

  test('copies everything under new ids and a new title', () => {
    const before = story({ title: 'Mine', checks: [allow, edge] });
    expect(copyStory(before, makeIds(), 'now')).toEqual({
      ...before,
      id: 'copy-1',
      title: 'Copy of Mine',
      renamed: true,
      checks: [
        { ...allow, id: 'copy-2' },
        { ...edge, id: 'copy-3' },
      ],
      updatedAt: 'now',
    });
  });

  test('cuts a long title at 80 characters and keeps it', () => {
    const copy = copyStory(story({ title: 'x'.repeat(80) }), makeIds(), 'now');
    expect(copy.title).toBe(`Copy of ${'x'.repeat(72)}`);
    expect(setWhat(copy, 'something else').title).toBe(copy.title);
  });
});

describe('saved work', () => {
  const good = { stories: [story({ updatedAt: 'x', checks: [allow] })] };
  const data = { ...good, selectedId: 's1' };
  const withStory = (changes) => ({
    ...data,
    stories: [{ ...data.stories[0], ...changes }],
  });

  test('accepts the shape in the spec', () => {
    expect(isSavedWork(EMPTY)).toBe(true);
    expect(isSavedWork(data)).toBe(true);
  });

  test.each([
    ['nothing', null],
    ['a list', []],
    ['no stories', { selectedId: null }],
    ['a wrong selection', { ...data, selectedId: 4 }],
    ['an empty story', { ...data, stories: [null] }],
    ['a missing part', withStory({ who: undefined })],
    ['no checks list', withStory({ checks: undefined })],
    [
      'two stories with one id',
      { ...data, stories: [data.stories[0], data.stories[0]] },
    ],
    ['two checks with one id', withStory({ checks: [allow, allow] })],
    ['an unknown kind', withStory({ checks: [check('maybe')] })],
    [
      'a cell that is not text',
      withStory({ checks: [check('edge', { when: 1 })] }),
    ],
  ])('refuses %s', (_, value) => {
    expect(isSavedWork(value)).toBe(false);
  });

  test('the sample stories are valid and show every status', () => {
    expect(isSavedWork(sample)).toBe(true);
    const shown = new Set(sample.stories.map(storyStatus));
    expect([...shown].sort()).toEqual(Object.values(STATUS).sort());
  });

  test('opening another story is not a change', () => {
    expect(isSameWork(data, { ...data, selectedId: null })).toBe(true);
    expect(isSameWork(data, withStory({ who: 'someone' }))).toBe(false);
  });
});

describe('import', () => {
  const parts = importedStory({
    title: 'New',
    who: '',
    what: '',
    why: '',
    checks: [allow],
  });
  const before = {
    stories: [story({ id: 'a' }), story({ id: 'b' })],
    selectedId: 'b',
  };
  let made = 0;
  const makeId = () => `new${(made += 1)}`;
  const after = addImported(before, [parts, parts], makeId, 'now');

  test('AC-26: stories go at the end with new ids, the first one selected', () => {
    expect(after.stories.slice(0, 2)).toEqual(before.stories);
    expect(after.stories).toHaveLength(4);
    expect(after.selectedId).toBe(after.stories[2].id);
    const ids = after.stories
      .slice(2)
      .flatMap(({ id, checks }) => [id, ...checks.map((item) => item.id)]);
    expect(new Set(ids).size).toBe(4);
    expect(ids).not.toContain(allow.id);
    const added = { ...after, stories: after.stories.slice(2) };
    expect(isSavedWork(added)).toBe(true);
  });

  test('AC-31: undoing keeps everything else, with its later changes', () => {
    const later = updateStory(
      addStory(after, story({ id: 'c' })),
      'a',
      (item) => ({ ...item, who: 'changed' }),
      'later',
    );
    const undone = undoImport(later, before, after);
    expect(undone.stories.map(({ id }) => id)).toEqual(['c', 'a', 'b']);
    expect(undone.stories[1].who).toBe('changed');
    expect(undoImport(after, before, after)).toEqual(before);
    expect(
      undoImport(
        addImported(EMPTY, [parts], () => 'x', ''),
        EMPTY,
        {
          stories: [{ id: 'x' }],
        },
      ),
    ).toEqual(EMPTY);
  });
});

describe('exports', () => {
  const full = story({ title: 'Mine', checks: [allow, refuse, edge] });

  test('AC-16: Markdown has the title, the sentence and the checks', () => {
    expect(toMarkdown(full)).toBe(
      [
        '## Mine',
        '',
        'As a analyst, I want a clear story, so that it can be tested.',
        '',
        '- **It allows.** Given a, when b, then c.',
        '- **It refuses.** Given a, when b, then c.',
        '- **Edge case.** Given a, when b, then c.',
        '',
      ].join('\n'),
    );
  });

  test('AC-17: Markdown leaves out an incomplete check', () => {
    const checks = [allow, check('edge', { then: ' ' })];
    expect(toMarkdown(story({ checks }))).not.toContain('Edge case');
    expect(toMarkdown(story())).not.toContain('- ');
  });

  test('Markdown shows gaps, keeps symbols and ends with one period', () => {
    const text = toMarkdown(
      story({
        who: ' ',
        what: '*all*\nof it',
        checks: [check('allow', { then: 'it works.' })],
      }),
    );
    expect(text).toContain('As a (who is this for?), I want \\*all\\* of it,');
    expect(text).toMatch(/then it works\.\n$/);
  });

  test('AC-18: the CSV has one row per check, in the order of the spec', () => {
    expect(CSV_COLUMNS.map(({ label }) => label).join()).toBe(
      'story,who,what,why,kind,given,when,then,status,story number',
    );
    const rows = csvRows({
      stories: [
        full,
        story({ title: 'Half', checks: [check('edge', { when: '' })] }),
        story({ title: 'None' }),
      ],
    });
    expect(rows.map((row) => [row.story, row.kind, row.status])).toEqual([
      ['Mine', 'It allows', 'Ready'],
      ['Mine', 'It refuses', 'Ready'],
      ['Mine', 'Edge case', 'Ready'],
      ['Half', 'Edge case', 'incomplete'],
      ['None', undefined, 'No checks yet'],
    ]);
    expect(rows.map((row) => row['story number'])).toEqual([1, 1, 1, 2, 3]);
    expect(rows[0]).toMatchObject({
      who: 'analyst',
      what: 'a clear story',
      why: 'it can be tested',
      given: 'a',
      when: 'b',
      then: 'c',
    });
  });

  test('a backup comes back as it was', () => {
    const data = {
      stories: [{ ...full, updatedAt: 'now' }],
      selectedId: 's1',
    };
    expect(readBackup(toBackup(data))).toEqual(data);
    expect(backupName(new Date(2026, 0, 5))).toBe(
      'user-stories-backup-2026-01-05.json',
    );
  });

  test.each(['', 'story,who', '{"stories":[{}]}', 'null'])(
    'AC-21: %j is not a backup',
    (text) => {
      expect(readBackup(text)).toBeNull();
    },
  );

  test('the question before a restore says how many', () => {
    expect(restoreQuestion(3, 5)).toBe(
      'Replace your 3 stories with the 5 in this backup?',
    );
    expect(restoreQuestion(1, 1)).toBe(
      'Replace your story with the one in this backup?',
    );
  });
});

describe('the list of stories', () => {
  const NOW = '2026-01-01T10:00:00.000Z';
  const LATER = '2026-01-01T11:00:00.000Z';
  const one = addStory(EMPTY, createStory('one', NOW));
  const two = addStory(one, createStory('two', NOW));

  test('AC-1: a new story is "Untitled story", empty and selected', () => {
    expect(one).toEqual({
      stories: [
        {
          id: 'one',
          title: 'Untitled story',
          renamed: false,
          who: '',
          what: '',
          why: '',
          checks: [],
          updatedAt: NOW,
        },
      ],
      selectedId: 'one',
    });
    expect(EMPTY).toEqual({ stories: [], selectedId: null });
  });

  test('new stories go on top', () => {
    expect(two.stories.map(({ id }) => id)).toEqual(['two', 'one']);
    expect(two.selectedId).toBe('two');
  });

  test('selecting changes only the selection', () => {
    expect(selectStory(two, 'one')).toEqual({ ...two, selectedId: 'one' });
    expect(selectStory(two, 'missing')).toBe(two);
  });

  test('updating changes one story and its date', () => {
    const next = updateStory(
      two,
      'one',
      (item) => renameStory(item, 'Mine'),
      LATER,
    );
    expect(next.stories[0]).toBe(two.stories[0]);
    expect(next.stories[1]).toMatchObject({ title: 'Mine', updatedAt: LATER });
    expect(two.stories[1].title).toBe('Untitled story');
  });
});

test('the callout says what is missing', () => {
  const message = (changes) => nextStep(story(changes)).message;
  expect(message({ who: '' })).toBe(
    'The sentence has a gap. Fill in who, what and why.',
  );
  expect(message({ checks: [check('allow', { then: '' })] })).toBe(
    'None yet. What should be turned away?',
  );
  expect(message({ checks: [allow, check('refuse', { then: '' })] })).toBe(
    'Started, not finished. It needs Given, When and Then.',
  );
});

test('each count has its own id', () => {
  expect(countLabels(story()).map(({ id }) => id)).toEqual([
    'total',
    'refuse',
    'allow',
    'edge',
  ]);
});

test('spaces in front do not use up the words or characters of a title', () => {
  const six = 'one two three four five six';
  expect(setWhat(story(), `  ${six} seven`).title).toBe(six);
  const eighty = 'x'.repeat(80);
  expect(renameStory(story(), `  ${eighty}`).title).toBe(eighty);
});

test('saved work without a true or false for "renamed" is refused', () => {
  const saved = (renamed) => ({
    stories: [story({ updatedAt: 'x', renamed })],
    selectedId: null,
  });
  expect(isSavedWork(saved(true))).toBe(true);
  expect(isSavedWork(saved(undefined))).toBe(false);
  expect(isSavedWork(saved('yes'))).toBe(false);
});

test('Markdown for a story with no checks ends after the sentence', () => {
  expect(toMarkdown(story({ title: 'Mine' }))).toBe(
    '## Mine\n\nAs a analyst, I want a clear story, so that it can be tested.\n',
  );
});

describe('undo touches only what it has to', () => {
  const before = {
    stories: ['a', 'b', 'c'].map((id) => story({ id, checks: [allow, edge] })),
    selectedId: 'a',
  };

  test('a deleted check goes back into its own story', () => {
    const later = updateStory(
      before,
      'b',
      (item) => deleteCheck(item, 'edge'),
      'now',
    );
    const after = restoreCheck(later, before.stories[1], 'edge');
    expect(after.stories[0]).toBe(before.stories[0]);
    expect(after.stories[1].checks).toEqual([allow, edge]);
    expect(after.stories[2]).toBe(before.stories[2]);
    expect(after.selectedId).toBe('b');
  });

  test('AC-26, AC-31: imported checks stay whole, and an open story stays open', () => {
    let made = 0;
    const makeId = () => `new${(made += 1)}`;
    const parts = importedStory({ ...story(), title: 'New', checks: [allow] });
    const after = addImported(before, [parts], makeId, 'now');
    expect(after.stories.slice(0, 3)).toEqual(before.stories);
    expect(after.stories[3]).toMatchObject({
      id: 'new1',
      title: 'New',
      checks: [{ ...allow, id: 'new2' }],
    });
    const undone = undoImport(selectStory(after, 'c'), before, after);
    expect(undone).toEqual({ ...before, selectedId: 'c' });
  });
});

test('one refusing check reads "1 refuses"', () => {
  const [, one] = countLabels(story({ checks: [refuse] }));
  expect([one.count, one.words]).toEqual([1, 'refuses']);
});
