import { describe, expect, test } from 'vitest';
import {
  addImported,
  addMap,
  addStep,
  arrowsTo,
  asksForReason,
  changeReason,
  copyMap,
  countLabels,
  createMap,
  CSV_COLUMNS,
  deleteMap,
  deleteSteps,
  EMPTY,
  isFull,
  isSameWork,
  isSavedWork,
  listProblems,
  mapStatus,
  moveStep,
  newStep,
  nextStep,
  renameMap,
  restoreMap,
  restoreStep,
  selectMap,
  STATUS,
  undoImport,
  UNTITLED,
  updateMap,
  updateStep,
} from './logic.js';
import { listArrows, listLanes } from './flow.js';
import sample from './sample.json';
import { stepsOf } from './testSteps.js';

const NOW = '2026-12-23T10:00:00.000Z';
const LATER = '2026-12-23T11:00:00.000Z';
const mapOf = (...lines) => ({
  ...createMap('m1', NOW),
  steps: stepsOf(...lines),
});
const counts = (map) =>
  Object.fromEntries(countLabels(map).map(({ id, count }) => [id, count]));
const ids = ({ steps }) => steps.map(({ id }) => id);

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  const statuses = Object.values(STATUS);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(statuses).size).toBe(statuses.length);
  expect(statuses.at(-1)).toBe('Ready');
});

describe('R1 and R7. The status and what the callout says', () => {
  test.each([
    [[], 'No steps yet', 'What happens first?', 'Add a step', undefined],
    [
      ['A|x', ' |x'],
      'Finish the steps',
      'Step 2 has no name yet.',
      'Go to step 2',
      's2-name',
    ],
    [
      ['A'],
      'Add another step',
      'One step is not a process yet. What happens after it?',
      'Add a step',
      undefined,
    ],
    [
      ['A|x', 'Pack it'],
      'Say who does it',
      'Who does step 2, Pack it?',
      'Go to step 2',
      's2-who',
    ],
    [
      ['A|x', 'Paid?'],
      'Say who does it',
      'Who does step 2, Paid?',
      'Go to step 2',
      's2-who',
    ],
    [
      ['A|x', 'Pack it|x|-'],
      'Say what comes next',
      'What comes after step 2, Pack it?',
      'Go to step 2',
      's2-next',
    ],
    [
      ['A|x', 'Paid?|x|-|1'],
      'Say what comes next',
      'What happens after step 2, Paid?, if the answer is yes?',
      'Go to step 2',
      's2-next',
    ],
    [
      ['Paid?|x', 'B|x'],
      'Finish the questions',
      'What happens after step 1, Paid?, if the answer is no?',
      'Go to step 1',
      's1-ifNo',
    ],
    [
      ['Paid?|x|next|2', 'B|x'],
      'Finish the questions',
      'Both answers to step 1, Paid?, go to the same place. What is different if the answer is no?',
      'Go to step 1',
      's1-ifNo',
    ],
    [
      ['A|x', 'Paid?|x|next|end'],
      'Finish the questions',
      'Both answers to step 2, Paid?, go to the same place. What is different if the answer is no?',
      'Go to step 2',
      's2-ifNo',
    ],
    [
      ['A|x|next|end', 'B|x'],
      'Finish the questions',
      'Step 1, A, has an "If no" but is not a question. End it with a question mark, or empty its "If no".',
      'Go to step 1',
      's1-ifNo',
    ],
    [
      ['A|x|end', 'B|x'],
      'Connect every step',
      'Nothing leads to step 2, B. Which step goes there? It can also be the "If no" of a question further up.',
      'Go to step 1',
      's1-next',
    ],
    [
      ['A|x|2', 'B|x|1'],
      'Give every path an end',
      'After step 2, B, the work goes around and never ends. Where does it stop?',
      'Go to step 2',
      's2-next',
    ],
    [
      ['A|x', 'B|x', 'C?|x|2|1'],
      'Give every path an end',
      'After step 3, C?, the work goes around and never ends. Where does it stop?',
      'Go to step 3',
      's3-ifNo',
    ],
    [
      ['A|x', 'B|x'],
      'Ask what can go wrong',
      'Where can this go another way? Add a question, such as "Is the order complete?". If nothing can go wrong, say why.',
      'Go to the reason',
      'm1-noQuestionReason',
    ],
  ])('case %#: %j', (lines, status, message, action, fieldId) => {
    const map = mapOf(...lines);
    expect(mapStatus(map)).toBe(status);
    expect(nextStep(map)).toEqual({ message, action, fieldId });
  });

  test('a map with nothing missing is ready, also when work goes back', () => {
    for (const lines of [
      ['A|x', 'Paid?|x|next|1', 'C|y'],
      ['A|x', 'Paid?|x|next|end', 'C|y'],
      ['Paid?|x|next|3', 'B|x|end', 'C|y'],
    ]) {
      expect(mapStatus(mapOf(...lines))).toBe('Ready');
      expect(nextStep(mapOf(...lines))).toBeNull();
    }
  });

  test('ending the step it names never cuts another one off', () => {
    // Every way four steps can go, with the first two as questions.
    const places = ['1', '2', '3', '4', 'end'];
    let looked = 0;
    for (const a of places)
      for (const b of places)
        for (const c of places)
          for (const d of places)
            for (const e of places) {
              const map = mapOf(
                `A?|x|${a}|${b}`,
                `B?|x|${c}|${d}`,
                `C|x|${e}`,
                'D|x|3',
              );
              if (mapStatus(map) !== STATUS.noEnd) continue;
              looked += 1;
              // There can be two loops, one after the other.
              let after = map;
              for (
                let i = 0;
                i < 2 && mapStatus(after) === STATUS.noEnd;
                i += 1
              ) {
                const [id, part] = nextStep(after).fieldId.split('-');
                after = updateStep(after, id, part, 'end');
                expect(listProblems(after).steps.flat()).not.toContain(
                  'Nothing leads here',
                );
              }
              expect(mapStatus(after)).not.toBe(STATUS.noEnd);
            }
    expect(looked).toBeGreaterThan(20);
  });

  test('the first status in the list wins', () => {
    const cases = [
      [[''], 'Finish the steps'],
      [['A'], 'Add another step'],
      [['A|x|-', 'B'], 'Say who does it'],
      [['A?|x', 'B|x|-'], 'Say what comes next'],
      [['A|x|end', 'B?|x'], 'Finish the questions'],
      [['A|x|1', 'B|x|3', 'C|x|2'], 'Connect every step'],
    ];
    for (const [lines, status] of cases) {
      expect(mapStatus(mapOf(...lines))).toBe(status);
    }
  });
});

describe('R2. The title', () => {
  const first = createMap('m1', NOW);

  test('is cut at 80, and comes back when it is cleared', () => {
    expect(first.title).toBe(UNTITLED);
    expect(renameMap(first, 'x'.repeat(81)).title).toHaveLength(80);
    expect(renameMap(first, ' New order ').title).toBe('New order');
    expect(renameMap({ ...first, title: 'New order' }, ' ').title).toBe(
      UNTITLED,
    );
  });

  test('spaces around it do not count, also where it is cut', () => {
    expect(renameMap(first, ` ${'x'.repeat(80)}`).title).toBe('x'.repeat(80));
    expect(renameMap(first, `${'x'.repeat(79)} y`).title).toBe('x'.repeat(79));
  });

  test('a copy has its own ids, and its arrows go to its own steps', () => {
    let id = 0;
    const makeId = () => `new-${(id += 1)}`;
    const map = {
      ...mapOf('A?|x|2|end', 'B|x|1'),
      title: 'x'.repeat(80),
      noQuestionReason: 'Why',
    };
    expect(copyMap(map, makeId, LATER)).toEqual({
      id: 'new-1',
      title: `Copy of ${'x'.repeat(72)}`,
      noQuestionReason: 'Why',
      steps: [
        { id: 'new-2', name: 'A?', who: 'x', next: 'new-3', ifNo: 'end' },
        { id: 'new-3', name: 'B', who: 'x', next: 'new-2', ifNo: '' },
      ],
      updatedAt: LATER,
    });
  });
});

test('R7. spaces around a name are not in the callout', () => {
  expect(nextStep(mapOf('A|x', '  Pack it ')).message).toBe(
    'Who does step 2, Pack it?',
  );
});

test('R4. asks why nothing can go wrong once nothing else is missing', () => {
  const map = mapOf('A|x', 'B|x');
  expect(asksForReason(map)).toBe(true);
  for (const lines of [
    [],
    ['A|x'],
    ['A|x', 'B'],
    ['A|x|end', 'B|x'],
    ['A|x', 'B|x|1'],
    ['A?|x|next|end', 'B|x'],
  ]) {
    expect(asksForReason(mapOf(...lines))).toBe(false);
  }
  const answered = changeReason(map, 'A machine does it');
  expect(mapStatus(answered)).toBe('Ready');
  const asked = updateStep(answered, 's1', 'name', 'A?');
  expect(asksForReason(asked)).toBe(false);
  expect(asked.noQuestionReason).toBe('A machine does it');
  expect(changeReason(map, 'x'.repeat(241)).noQuestionReason).toHaveLength(240);
  expect(mapStatus(changeReason(map, '  '))).toBe('Ask what can go wrong');
});

describe('R8. Counts', () => {
  test('steps, lanes and handoffs', () => {
    expect(counts(mapOf('A?|Sales|next|end', 'B|Stock', 'C|Sales'))).toEqual({
      steps: 3,
      lanes: 2,
      handoffs: 2,
      gaps: 0,
    });
    expect(counts(mapOf('A|Sales', 'B')).lanes).toBe(1);
  });

  test.each([
    [0, []],
    [1, ['A|x']],
    [2, ['A']],
    [1, [' ', 'B|x']],
    [2, ['A', 'B?|x']],
    [1, ['A|x|end', 'B|x', 'C|x']],
    [1, ['A|x', 'B|x|1']],
    [2, ['A|x|2', 'B|x|1', 'C|x']],
    [2, ['A|x|end', 'B|x|3', 'C|x|2']],
    [1, ['A|x', 'B| ']],
    [1, ['A|x', 'B|x']],
  ])('%i gaps in %j', (gaps, lines) => {
    expect(counts(mapOf(...lines)).gaps).toBe(gaps);
  });

  test('the words fit the number', () => {
    const words = (map) => countLabels(map).map((one) => one.words);
    expect(words(mapOf('A|x'))).toEqual(['step', 'lane', 'handoffs', 'gap']);
    expect(words(mapOf('A|x', 'B|y'))).toEqual([
      'steps',
      'lanes',
      'handoff',
      'gap',
    ]);
  });

  test.each([
    [0, ['A?|x|next|end', 'B|x']],
    [2, ['A', 'B']],
  ])('%i is "gaps"', (gaps, lines) => {
    expect(countLabels(mapOf(...lines)).at(-1)).toEqual({
      id: 'gaps',
      count: gaps,
      words: 'gaps',
    });
  });

  test('everything missing can be listed in words', () => {
    expect(listProblems(mapOf())).toEqual({
      whole: ['No steps yet'],
      steps: [],
    });
    expect(listProblems(mapOf(' ||-')).steps).toEqual([
      ['No name', 'Nobody does it', 'No next step'],
    ]);
    expect(
      listProblems(mapOf('A?|x', 'B?|x|end|end', 'C|x|next|end')).steps,
    ).toEqual([
      ['No "If no"'],
      ['Both answers go to the same place'],
      ['"If no" without a question'],
    ]);
    expect(listProblems(mapOf('A|x|end', 'B|x|3', 'C|x|2')).steps).toEqual([
      [],
      ['Nothing leads here', 'Never gets to the end'],
      ['Nothing leads here', 'Never gets to the end'],
    ]);
    expect(listProblems(mapOf('A|x', 'B|x')).whole).toEqual([
      'Ask what can go wrong',
    ]);
  });
});

describe('Steps', () => {
  const map = mapOf('A|x|3', 'B?|x|next|3', 'C|x|end');

  test('a new one goes to the next step, at the end', () => {
    expect(addStep(map, 'new').steps.at(-1)).toEqual({
      id: 'new',
      name: '',
      who: '',
      next: 'next',
      ifNo: '',
    });
  });

  test('there are 60 at most', () => {
    const steps = Array.from({ length: 60 }, (_, i) => newStep(`p${i}`));
    const full = { ...map, steps };
    expect(isFull(full)).toBe(true);
    expect(isFull({ ...map, steps: steps.slice(1) })).toBe(false);
    expect(addStep(full, 'new')).toBe(full);
  });

  test('text is cut at its limit, and where it goes is kept', () => {
    const change = (part, value) =>
      updateStep(map, 's1', part, value).steps[0][part];
    expect(change('name', 'x'.repeat(121))).toHaveLength(120);
    expect(change('who', 'x'.repeat(61))).toHaveLength(60);
    expect(change('next', 's2')).toBe('s2');
  });

  test('R3. moves to a place, and chosen arrows stay with their step', () => {
    expect(ids(moveStep(map, 's3', 1))).toEqual(['s3', 's1', 's2']);
    expect(ids(moveStep(map, 's1', 3))).toEqual(['s2', 's3', 's1']);
    expect(ids(moveStep(map, 's2', 2))).toEqual(['s1', 's2', 's3']);
    expect(moveStep(map, 's3', 1).steps[1].next).toBe('s3');
  });

  test('R9. deleting one empties its arrows, and it comes back with them', () => {
    const after = deleteSteps(map, ['s3']);
    expect(after.steps.map(({ next, ifNo }) => [next, ifNo])).toEqual([
      ['', ''],
      ['next', ''],
    ]);
    const held = {
      step: map.steps[2],
      index: 2,
      arrows: arrowsTo(map, ['s3']),
    };
    expect(held.arrows).toEqual([
      { id: 's1', part: 'next' },
      { id: 's2', part: 'ifNo' },
    ]);
    expect(restoreStep(after, held)).toEqual(map);
    expect(restoreStep(map, held)).toBe(map);
    // Not over a newer choice.
    const chosen = updateStep(after, 's1', 'next', 'end');
    expect(restoreStep(chosen, held).steps[0].next).toBe('end');
    expect(restoreStep(chosen, held).steps[1].ifNo).toBe('s3');
  });

  test('R9. one comes back with its own arrow to a step that is there', () => {
    const held = { step: map.steps[0], index: 0, arrows: [] };
    expect(restoreStep(deleteSteps(map, ['s1']), held)).toEqual(map);
  });

  test('R9. a newer choice stays, also when another step has none', () => {
    const before = mapOf('A|x|3', 'B|x|-', 'C|x|end');
    const held = {
      step: before.steps[2],
      index: 2,
      arrows: arrowsTo(before, ['s3']),
    };
    const chosen = updateStep(deleteSteps(before, ['s3']), 's1', 'next', 'end');
    const { steps } = restoreStep(chosen, held);
    expect(steps.map(({ next }) => next)).toEqual(['end', '', 'end']);
  });

  test('R9. arrows between steps that go together are not listed', () => {
    expect(arrowsTo(map, ['s1', 's3'])).toEqual([{ id: 's2', part: 'ifNo' }]);
  });

  test('R9. one comes back without an arrow to a step that is gone', () => {
    const held = { step: map.steps[0], index: 0, arrows: [] };
    const without = deleteSteps(map, ['s1', 's3']);
    expect(restoreStep(without, held).steps[0].next).toBe('');
  });
});

describe('The list of maps', () => {
  const make = (id) => ({
    ...createMap(id, NOW),
    steps: stepsOf('A', 'B|x|1'),
  });
  const data = { maps: ['a', 'b', 'c'].map(make), selectedId: 'b' };
  const ids = (work) => work.maps.map(({ id }) => id);

  test('a new one goes on top', () => {
    const after = addMap(data, make('new'));
    expect(ids(after)).toEqual(['new', 'a', 'b', 'c']);
    expect(after.selectedId).toBe('new');
  });

  test('a new one has no steps', () => {
    expect(createMap('new', NOW)).toEqual({
      id: 'new',
      title: 'Untitled map',
      noQuestionReason: '',
      steps: [],
      updatedAt: NOW,
    });
  });

  test.each([
    ['a', 'b'],
    ['b', 'c'],
    ['c', 'b'],
  ])('after deleting %s, %s is open', (id, next) => {
    expect(deleteMap(data, id).selectedId).toBe(next);
  });

  test('selecting one that is gone changes nothing', () => {
    expect(selectMap(data, 'x')).toBe(data);
    expect(selectMap(data, 'c').selectedId).toBe('c');
  });

  test('R9. a deleted one comes back in its place', () => {
    const after = deleteMap(data, 'b');
    expect(after.selectedId).toBe('c');
    const more = addMap(after, make('new'));
    expect(ids(restoreMap(more, data, 'b'))).toEqual(['new', 'a', 'b', 'c']);
    expect(restoreMap(data, data, 'b')).toBe(data);
    expect(deleteMap(data, 'x')).toBe(data);
    expect(deleteMap({ maps: [make('a')], selectedId: 'a' }, 'a')).toEqual(
      EMPTY,
    );
  });

  test('R12. an import goes at the end, and can be taken back', () => {
    let id = 0;
    const makeId = () => `new-${(id += 1)}`;
    const after = addImported(data, [make('x'), make('y')], makeId, LATER);
    expect(ids(after)).toEqual(['a', 'b', 'c', 'new-1', 'new-4']);
    expect(after.selectedId).toBe('new-1');
    // The arrows go to the new steps.
    expect(after.maps[3].steps[1].next).toBe('new-2');
    expect(undoImport(after, data, ['new-1', 'new-4'])).toEqual(data);
  });

  test('R12. taking an import back keeps the map that is open', () => {
    const makeId = () => 'new';
    const after = addImported(data, [createMap('', '')], makeId, LATER);
    expect(undoImport(selectMap(after, 'c'), data, ['new'])).toEqual({
      ...data,
      selectedId: 'c',
    });
    // The one that was open before the import is gone.
    expect(undoImport(deleteMap(after, 'b'), data, ['new']).selectedId).toBe(
      'c',
    );
    const first = addImported(EMPTY, [createMap('', '')], makeId, LATER);
    expect(undoImport(first, EMPTY, ['new'])).toEqual(EMPTY);
  });

  test('a change has the time it was made', () => {
    const rename = (map) => renameMap(map, 'New rota');
    const after = updateMap(data, 'b', rename, LATER);
    expect(after.maps[1]).toMatchObject({
      title: 'New rota',
      updatedAt: LATER,
    });
    expect(after.maps[0]).toBe(data.maps[0]);
  });
});

describe('R10. Saved work', () => {
  const map = mapOf('A|x|2', 'B|x|end');
  const saved = (parts) =>
    isSavedWork({ maps: [{ ...map, ...parts }], selectedId: 'm1' });

  test('has the shape in the spec', () => {
    expect(saved({})).toBe(true);
    expect(isSavedWork(EMPTY)).toBe(true);
    for (const bad of [null, {}, [], { maps: [{}], selectedId: null }]) {
      expect(isSavedWork(bad)).toBe(false);
    }
    expect(saved({ noQuestionReason: undefined })).toBe(false);
    for (const steps of [
      stepsOf('A|x|9'),
      stepsOf('A|x|1'),
      [newStep('a'), newStep('a')],
      [newStep('end')],
      [newStep('a', { who: 3 })],
      [newStep('a', { next: 'later' })],
    ]) {
      expect(saved({ steps })).toBe(false);
    }
  });

  test.each([
    ['a map that is empty', { maps: [null], selectedId: null }],
    ['no steps', { maps: [{ ...map, steps: undefined }], selectedId: null }],
    ['an empty step', { maps: [{ ...map, steps: [null] }], selectedId: null }],
    ['a number as the open map', { maps: [map], selectedId: 3 }],
    ['nothing about the open map', { maps: [map] }],
  ])('damaged work is refused: %s', (_, data) => {
    expect(isSavedWork(data)).toBe(false);
  });

  test('opening another map is not a change', () => {
    const data = { maps: [map], selectedId: 'm1' };
    expect(isSameWork(data, { ...data, selectedId: null })).toBe(true);
    expect(isSameWork(data, EMPTY)).toBe(false);
  });
});

test('AC-108: the samples are saved work, and show everything', () => {
  expect(isSavedWork(sample)).toBe(true);
  expect(sample.maps).toHaveLength(12);
  const statuses = sample.maps.map(mapStatus);
  expect(new Set(statuses)).toEqual(new Set(Object.values(STATUS)));
  expect(statuses.filter((status) => status === STATUS.ready)).toHaveLength(3);
  // Roles and teams only. Someone new here has to be one too.
  const everyone = sample.maps.flatMap(({ steps }) =>
    steps.map(({ who }) => who).filter(Boolean),
  );
  expect([...new Set(everyone)].sort()).toEqual([
    'Bookkeeper',
    'Canteen desk',
    'Caretaker',
    'City engineer',
    'Customer',
    'Front desk',
    'Garden team',
    'Head baker',
    'Housekeeping',
    'Library desk',
    'Mechanic',
    'Member service',
    'Neighborhood team',
    'Park team',
    'Parts buyer',
    'Reception',
    'Service desk',
    'Shop counter',
    'Shop manager',
    'Volunteers',
    'Workshop helper',
  ]);
  // One goes back to an earlier step, and one is long, with many lanes.
  const goesBack = ({ steps }) =>
    listArrows(steps).some(({ from, to }) => to <= from);
  expect(sample.maps.some(goesBack)).toBe(true);
  const isLong = ({ steps }) =>
    steps.length >= 15 && listLanes(steps).lanes.length >= 4;
  expect(sample.maps.some(isLong)).toBe(true);
});
