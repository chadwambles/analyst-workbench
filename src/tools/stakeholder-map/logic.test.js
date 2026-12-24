import { describe, expect, test } from 'vitest';
import {
  addImported,
  addMap,
  addPerson,
  asksForReason,
  canRestoreResult,
  changeReason,
  clearResult,
  copyMap,
  countLabels,
  createMap,
  CSV_COLUMNS,
  deleteMap,
  deletePeople,
  EMPTY,
  isFull,
  isSameWork,
  isSavedWork,
  listProblems,
  mapStatus,
  newPerson,
  nextStep,
  pickPeople,
  placePeople,
  renameMap,
  restoreMap,
  restorePerson,
  restoreResult,
  selectMap,
  STATUS,
  undoImport,
  UNTITLED,
  updateMap,
  updatePerson,
} from './logic.js';
import sample from './sample.json';
import { groupOf } from './values.js';

const NOW = '2026-12-23T10:00:00.000Z';
const LATER = '2026-12-23T11:00:00.000Z';
const person = (name, influence = '', interest = '', parts = {}) =>
  newPerson(`p-${name || 'none'}`, { name, influence, interest, ...parts });
const BELIEF = { belief: 'They are in favor', test: 'Ask them' };
const mapOf = (people, parts) => ({
  ...createMap('m1', NOW),
  people,
  ...parts,
});
const counts = (map) =>
  Object.fromEntries(countLabels(map).map(({ id, count }) => [id, count]));

const lead = person('Lead', 'high', 'high', BELIEF);
const finance = person('Finance', 'high', 'low', BELIEF);
const team = person('Team', 'low', 'high');
const press = person('Press', 'low', 'low');

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  const statuses = Object.values(STATUS);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(statuses).size).toBe(statuses.length);
  expect(statuses.at(-1)).toBe('Ready');
});

describe('R1 and R6. The status and what the callout says', () => {
  test.each([
    [
      [],
      'No people yet',
      'Who can stop this, and who has to live with it?',
      'Add a person',
      undefined,
    ],
    [
      [lead, person('  ', 'low', 'high')],
      'Finish the people',
      'Person 2 has no name yet.',
      'Go to person 2',
      'p-  -name',
    ],
    [
      [lead],
      'Add another person',
      'One person is not a map yet. Who else does this touch?',
      'Add a person',
      undefined,
    ],
    [
      [team, person('Sponsor')],
      'Place every person',
      'Can Sponsor stop this, or make it happen?',
      'Go to Sponsor',
      'p-Sponsor-influence',
    ],
    [
      [team, person('Sponsor', 'high')],
      'Place every person',
      'How much does Sponsor care, or how much does it change for them?',
      'Go to Sponsor',
      'p-Sponsor-interest',
    ],
    [
      [lead, press],
      'Ask who has no say',
      "Who has to live with this, but can't stop it? Add them. If there is nobody, say why.",
      'Go to the reason',
      'm1-nobodyReason',
    ],
    [
      [team, person('Sponsor', 'high', 'high')],
      'Say what you believe',
      'What do you believe about Sponsor?',
      'Go to Sponsor',
      'p-Sponsor-belief',
    ],
    [
      [team, person('Sponsor', 'high', 'low')],
      'Say what you believe',
      'What do you believe about Sponsor?',
      'Go to Sponsor',
      'p-Sponsor-belief',
    ],
    [
      [team, { ...lead, test: ' ' }],
      'Say how to test it',
      'What would show that you are wrong about Lead?',
      'Go to Lead',
      'p-Lead-test',
    ],
    [
      [lead, { ...team, belief: 'They worry' }],
      'Say how to test it',
      'What would show that you are wrong about Team?',
      'Go to Team',
      'p-Team-test',
    ],
    ...['held', 'wrong', 'unclear'].map((result) => [
      [team, { ...lead, result }],
      'Finish the results',
      'What showed you the result for Lead?',
      'Go to Lead',
      'p-Lead-found',
    ]),
    [
      [team, { ...lead, found: 'They said no' }],
      'Finish the results',
      'Did your belief about Lead hold up?',
      'Go to Lead',
      'p-Lead-result',
    ],
  ])('case %#: %j', (people, status, message, action, fieldId) => {
    const map = mapOf(people);
    expect(mapStatus(map)).toBe(status);
    expect(nextStep(map)).toEqual({ message, action, fieldId });
  });

  test('a map with nothing missing is ready, also when nothing is tested', () => {
    const map = mapOf([lead, finance, team, press]);
    expect(mapStatus(map)).toBe('Ready');
    expect(nextStep(map)).toBeNull();
  });

  test('a test, a result or a finding needs a belief, whoever it is about', () => {
    for (const parts of [
      { test: 'Ask them' },
      { result: 'unclear' },
      { found: 'Nothing yet' },
    ]) {
      const map = mapOf([lead, { ...team, ...parts }]);
      expect(mapStatus(map)).toBe('Say what you believe');
    }
  });

  test('the first status in the list wins', () => {
    const nameless = person('', '', '', { found: 'x' });
    const cases = [
      [[nameless], 'Finish the people'],
      [[person('A')], 'Add another person'],
      [[person('A', 'high', 'high'), person('B', 'low')], 'Place every person'],
      [[person('A', 'high', 'high'), press], 'Ask who has no say'],
      [
        [{ ...lead, test: '' }, person('B', 'high', 'high'), team],
        'Say what you believe',
      ],
      [
        [{ ...lead, result: 'held' }, { ...finance, test: '' }, team],
        'Say how to test it',
      ],
    ];
    for (const [people, status] of cases) {
      expect(mapStatus(mapOf(people))).toBe(status);
    }
  });

  test('a long name is cut in the button only', () => {
    const long = person('x'.repeat(120), 'high', 'high');
    const { action, message } = nextStep(mapOf([team, long]));
    expect(action).toBe(`Go to ${'x'.repeat(40)}...`);
    expect(message).toContain('x'.repeat(120));
  });
});

describe('R2. The title', () => {
  const first = createMap('m1', NOW);

  test('is cut at 80, and comes back when it is cleared', () => {
    expect(first.title).toBe(UNTITLED);
    expect(renameMap(first, 'x'.repeat(81)).title).toHaveLength(80);
    expect(renameMap(first, ' New rota ').title).toBe('New rota');
    expect(renameMap({ ...first, title: 'New rota' }, ' ').title).toBe(
      UNTITLED,
    );
  });

  test('a copy has its own ids', () => {
    let id = 0;
    const makeId = () => `new-${(id += 1)}`;
    const map = mapOf([lead], { title: 'x'.repeat(80), nobodyReason: 'Why' });
    expect(copyMap(map, makeId, LATER)).toEqual({
      id: 'new-1',
      title: `Copy of ${'x'.repeat(72)}`,
      nobodyReason: 'Why',
      people: [{ ...lead, id: 'new-2' }],
      updatedAt: LATER,
    });
  });
});

describe('R4. The map', () => {
  test('puts people in four groups, in the order of the list', () => {
    const other = person('Other team', 'low', 'high');
    const { groups, notPlaced } = placePeople(
      mapOf([press, team, person('', 'high'), lead, other, finance]),
    );
    expect(
      groups.map(({ words, people }) => [
        words,
        people.map(({ label }) => label),
      ]),
    ).toEqual([
      ['Manage closely', ['Lead']],
      ['Keep satisfied', ['Finance']],
      ['Keep informed', ['Team', 'Other team']],
      ['Monitor', ['Press']],
    ]);
    expect(notPlaced.map(({ label }) => label)).toEqual(['Person 3']);
  });

  test('asks why nobody is in "Keep informed" once everyone is placed', () => {
    expect(asksForReason(mapOf([lead, press]))).toBe(true);
    expect(asksForReason(mapOf([lead]))).toBe(false);
    expect(asksForReason(mapOf([lead, press, person('A', 'high')]))).toBe(
      false,
    );
    expect(asksForReason(mapOf([lead, team]))).toBe(false);
  });

  test('a reason answers it, and is kept when it is not needed', () => {
    const map = changeReason(mapOf([lead, press]), 'Only the lead uses it');
    expect(mapStatus(map)).toBe('Ready');
    const more = { ...map, people: [...map.people, team] };
    expect(asksForReason(more)).toBe(false);
    expect(more.nobodyReason).toBe('Only the lead uses it');
    expect(changeReason(map, 'x'.repeat(241)).nobodyReason).toHaveLength(240);
    expect(mapStatus(changeReason(map, '  '))).toBe('Ask who has no say');
  });
});

describe('R7. Counts', () => {
  test('"Can\'t tell yet" is not tested', () => {
    const map = mapOf([
      { ...lead, result: 'held', found: 'x' },
      { ...finance, result: 'wrong', found: 'x' },
      { ...finance, id: 'p3', result: 'unclear', found: 'x' },
      team,
    ]);
    expect(counts(map)).toEqual({ people: 4, beliefs: 3, tested: 2, gaps: 0 });
    expect(mapStatus(map)).toBe('Ready');
  });

  test('a result without a belief is not a tested belief', () => {
    const map = mapOf([lead, { ...team, result: 'held', found: 'x' }]);
    expect(counts(map)).toEqual({ people: 2, beliefs: 1, tested: 0, gaps: 1 });
  });

  test('a person with two problems is one gap', () => {
    expect(counts(mapOf([person(''), team])).gaps).toBe(1);
  });

  test('the whole map has gaps of its own', () => {
    expect(counts(mapOf([])).gaps).toBe(0);
    expect(counts(mapOf([lead])).gaps).toBe(1);
    expect(counts(mapOf([person('A')])).gaps).toBe(2);
    expect(counts(mapOf([lead, press])).gaps).toBe(1);
    expect(counts(mapOf([person('A'), person('B')])).gaps).toBe(2);
    const reason = { nobodyReason: 'Only the lead uses it' };
    expect(counts(mapOf([lead, press], reason)).gaps).toBe(0);
  });

  test('a missing test and an unfinished result are gaps', () => {
    for (const parts of [{ test: '' }, { result: 'held' }, { found: 'x' }]) {
      expect(counts(mapOf([team, { ...lead, ...parts }])).gaps).toBe(1);
    }
  });

  test('the words fit the number', () => {
    const words = (map) => countLabels(map).map((one) => one.words);
    expect(words(mapOf([lead]))).toEqual(['person', 'belief', 'tested', 'gap']);
    expect(words(mapOf([]))).toEqual(['people', 'beliefs', 'tested', 'gaps']);
  });

  test('everything missing can be listed in words', () => {
    expect(listProblems(mapOf([]))).toEqual({
      whole: ['No people yet'],
      people: [],
    });
    expect(listProblems(mapOf([person('', 'high')]))).toEqual({
      whole: ['Add another person'],
      people: [['No name', 'No interest', 'No belief']],
    });
    expect(
      listProblems(
        mapOf([
          { ...lead, test: '', result: 'held' },
          { ...finance, found: 'x' },
        ]),
      ),
    ).toEqual({
      whole: ['Ask who has no say'],
      people: [['No test', 'Nothing found'], ['No result']],
    });
  });
});

describe('People', () => {
  const map = mapOf([lead, finance, team]);
  const ids = (item) => item.people.map(({ id }) => id);

  test('a new one is empty, at the end', () => {
    expect(addPerson(map, 'new').people.at(-1)).toEqual(newPerson('new'));
  });

  test('there are 200 at most', () => {
    const people = Array.from({ length: 200 }, (_, i) => newPerson(`p${i}`));
    const full = mapOf(people);
    expect(isFull(full)).toBe(true);
    expect(isFull(mapOf(people.slice(1)))).toBe(false);
    expect(addPerson(full, 'new')).toBe(full);
  });

  test('text is cut at its limit, and a choice is kept', () => {
    const change = (part, value) =>
      updatePerson(map, lead.id, part, value).people[0][part];
    expect(change('name', 'x'.repeat(121))).toHaveLength(120);
    for (const part of ['belief', 'test', 'found']) {
      expect(change(part, 'x'.repeat(241))).toHaveLength(240);
    }
    expect(change('result', 'unclear')).toBe('unclear');
  });

  test('R3. clearing a result keeps the test, and can be taken back', () => {
    const done = { ...lead, result: 'wrong', found: 'They said no' };
    const before = mapOf([team, done]);
    const cleared = clearResult(before, done.id);
    expect(cleared.people[1]).toEqual(lead);
    expect(restoreResult(cleared, done)).toEqual(before);
    // Not over something newer, and not for someone who is gone.
    const newer = updatePerson(cleared, done.id, 'found', 'They said yes');
    expect(canRestoreResult(newer, done)).toBe(false);
    expect(restoreResult(newer, done)).toBe(newer);
    expect(canRestoreResult(mapOf([team]), done)).toBe(false);
  });

  test('R8. a deleted one comes back in its place', () => {
    const without = deletePeople(map, [finance.id]);
    const held = { person: finance, index: 1 };
    expect(ids(without)).toEqual([lead.id, team.id]);
    const back = restorePerson(addPerson(without, 'new'), held);
    expect(ids(back)).toEqual([lead.id, finance.id, team.id, 'new']);
    expect(restorePerson(map, held)).toBe(map);
    expect(pickPeople(map, [finance.id])).toEqual([finance]);
  });
});

describe('The list of maps', () => {
  const make = (id) => ({ ...createMap(id, NOW), people: [lead] });
  const data = { maps: ['a', 'b', 'c'].map(make), selectedId: 'b' };
  const ids = (work) => work.maps.map(({ id }) => id);

  test('a new one goes on top', () => {
    const after = addMap(data, make('new'));
    expect(ids(after)).toEqual(['new', 'a', 'b', 'c']);
    expect(after.selectedId).toBe('new');
  });

  test('selecting one that is gone changes nothing', () => {
    expect(selectMap(data, 'x')).toBe(data);
    expect(selectMap(data, 'c').selectedId).toBe('c');
  });

  test('R8. a deleted one comes back in its place', () => {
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

  test('R11. an import goes at the end, and can be taken back', () => {
    let id = 0;
    const makeId = () => `new-${(id += 1)}`;
    const after = addImported(data, [make('x'), make('y')], makeId, LATER);
    expect(ids(after)).toEqual(['a', 'b', 'c', 'new-1', 'new-3']);
    expect(after.selectedId).toBe('new-1');
    expect(undoImport(after, data, ['new-1', 'new-3'])).toEqual(data);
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

describe('R9. Saved work', () => {
  const map = mapOf([lead]);
  const saved = (parts) =>
    isSavedWork({ maps: [{ ...map, ...parts }], selectedId: 'm1' });

  test('has the shape in the spec', () => {
    expect(saved({})).toBe(true);
    expect(isSavedWork(EMPTY)).toBe(true);
    for (const bad of [null, {}, [], { maps: [{}], selectedId: null }]) {
      expect(isSavedWork(bad)).toBe(false);
    }
    expect(saved({ nobodyReason: undefined })).toBe(false);
    expect(saved({ people: [person('A', 'medium')] })).toBe(false);
    expect(saved({ people: [person('A', '', '', { found: 3 })] })).toBe(false);
    expect(saved({ people: [lead, lead] })).toBe(false);
  });

  test('opening another map is not a change', () => {
    const data = { maps: [map], selectedId: 'm1' };
    expect(isSameWork(data, { ...data, selectedId: null })).toBe(true);
    expect(isSameWork(data, EMPTY)).toBe(false);
  });
});

test('AC-80: the samples are saved work, and show everything', () => {
  expect(isSavedWork(sample)).toBe(true);
  expect(sample.maps).toHaveLength(12);
  const statuses = sample.maps.map(mapStatus);
  expect(new Set(statuses)).toEqual(new Set(Object.values(STATUS)));
  expect(statuses.filter((status) => status === STATUS.ready)).toHaveLength(4);
  const everyone = sample.maps.flatMap(({ people }) => people);
  expect(new Set(everyone.map(groupOf).filter(Boolean)).size).toBe(4);
  expect(new Set(everyone.map(({ result }) => result))).toEqual(
    new Set(['', 'held', 'wrong', 'unclear']),
  );
  // One that is long, too.
  const sizes = sample.maps.map(({ people }) => people.length);
  expect(Math.max(...sizes)).toBeGreaterThanOrEqual(10);
});

describe('What is easy to get wrong', () => {
  test('spaces around a title or a name do not count', () => {
    const title = (text) => renameMap(createMap('m1', NOW), text).title;
    expect(title(` ${'x'.repeat(80)}`)).toBe('x'.repeat(80));
    expect(title(`${'x'.repeat(79)} y`)).toBe('x'.repeat(79));
    const { notPlaced } = placePeople(mapOf([person('  Lead  ')]));
    expect(notPlaced[0].label).toBe('Lead');
  });

  test('a new map and a new person are empty', () => {
    expect(createMap('m1', NOW)).toEqual({
      id: 'm1',
      title: 'Untitled map',
      nobodyReason: '',
      people: [],
      updatedAt: NOW,
    });
    const { id, ...parts } = newPerson('new');
    expect(id).toBe('new');
    expect(new Set(Object.values(parts))).toEqual(new Set(['']));
  });

  test('a name of exactly 40 characters is not cut in the button', () => {
    const name = 'x'.repeat(40);
    const step = nextStep(mapOf([team, person(name, 'high', 'high')]));
    expect(step.action).toBe(`Go to ${name}`);
  });

  test('a missing influence is listed, next to a missing interest', () => {
    expect(listProblems(mapOf([team, person('A')])).people).toEqual([
      [],
      ['No influence', 'No interest'],
    ]);
  });

  test('one tested belief has its own words', () => {
    const map = mapOf([team, { ...lead, result: 'held', found: 'x' }]);
    const words = countLabels(map).map((one) => `${one.count} ${one.words}`);
    expect(words).toEqual(['2 people', '1 belief', '1 tested', '0 gaps']);
  });

  test('R3. a cleared result does not replace a newer one', () => {
    const newer = mapOf([{ ...lead, result: 'held' }]);
    const cleared = { id: lead.id, result: 'wrong', found: 'They said no' };
    expect(canRestoreResult(newer, cleared)).toBe(false);
    expect(restoreResult(newer, cleared)).toBe(newer);
  });
});

describe('What is open after a delete or an undo', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => createMap(id, NOW));
  const data = { maps: [a, b, c], selectedId: 'c' };

  test('the one above, when the last one is deleted', () => {
    expect(deleteMap(data, 'c')).toEqual({ maps: [a, b], selectedId: 'b' });
  });

  test('undoing an import opens what was open before, or else the first', () => {
    const undo = (selectedId, ids) =>
      undoImport(data, { ...data, selectedId }, ids);
    // Another map was opened after the import.
    expect(undo('a', ['b'])).toEqual({ maps: [a, c], selectedId: 'c' });
    expect(undo('b', ['c']).selectedId).toBe('b');
    expect(undo('gone', ['c']).selectedId).toBe('a');
    expect(undo(null, ['a', 'b', 'c'])).toEqual(EMPTY);
  });
});

test('R9. damaged work is not opened', () => {
  const saved = (maps, selectedId = null) => isSavedWork({ maps, selectedId });
  expect(saved([mapOf([lead])])).toBe(true);
  expect(saved([null])).toBe(false);
  expect(saved([mapOf([null])])).toBe(false);
  expect(saved([mapOf([lead])], 5)).toBe(false);
  expect(isSavedWork({ maps: [mapOf([lead])] })).toBe(false);
});
