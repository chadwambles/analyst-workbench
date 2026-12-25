import { describe, expect, test } from 'vitest';
import {
  addImported,
  addOption,
  addRanking,
  changeMethod,
  changeMustReason,
  changeReachUnit,
  copyRanking,
  countLabels,
  createRanking,
  CSV_COLUMNS,
  deleteOptions,
  deleteRanking,
  EMPTY,
  isFull,
  isSameWork,
  isSavedWork,
  listProblems,
  newOption,
  nextStep,
  pickOptions,
  rankingStatus,
  renameRanking,
  restoreOption,
  restoreRanking,
  selectRanking,
  STATUS,
  undoImport,
  UNTITLED,
  updateOption,
  updateRanking,
} from './logic.js';
import sample from './sample.json';

const NOW = '2026-12-23T10:00:00.000Z';
const LATER = '2026-12-23T11:00:00.000Z';
const option = (name, parts) =>
  newOption(`o-${name || 'none'}`, { name, why: 'Asked for', ...parts });
const RICE = { reach: '10', impact: '2', confidence: '80', effort: '1' };
const WSJF = { value: '1', urgency: '1', risk: '1', size: '1' };
const rankingOf = (method, options, parts) => ({
  ...createRanking('r1', NOW, method),
  reachUnit: 'customers per quarter',
  options,
  ...parts,
});
const counts = (ranking) =>
  Object.fromEntries(countLabels(ranking).map(({ id, count }) => [id, count]));

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  const statuses = Object.values(STATUS);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(statuses).size).toBe(statuses.length);
  expect(statuses.at(-1)).toBe('Ready');
});

describe('R1 and R10. The status and what the callout says', () => {
  const A = option('A', RICE);
  const B = option('B', RICE);
  const must = option('A', { group: 'must', work: '3' });
  const should = option('B', { group: 'should', work: '1' });
  test.each([
    [
      rankingOf('rice', []),
      'No options yet',
      'What are you choosing between?',
      'Add an option',
      undefined,
    ],
    [
      rankingOf('rice', [A, option('', RICE)]),
      'Finish the options',
      'Option 2 has no name yet.',
      'Go to option 2',
      'o-none-name',
    ],
    [
      rankingOf('rice', [option('A')]),
      'Add another option',
      'One option is not a choice yet. What else could you do?',
      'Add an option',
      undefined,
    ],
    [
      rankingOf('rice', [option('B'), option('A', { ...RICE, effort: '0' })]),
      'Fix a number',
      'A: effort has to be more than 0.',
      'Go to the number',
      'o-A-effort',
    ],
    [
      rankingOf('rice', [A, option('B', { ...RICE, reach: 'lots' })]),
      'Fix a number',
      'B: "lots" is not a number.',
      'Go to the number',
      'o-B-reach',
    ],
    [
      rankingOf('rice', [A, option('B', { ...RICE, impact: '', effort: '' })]),
      'Score every option',
      'B has no impact yet.',
      'Go to B',
      'o-B-impact',
    ],
    [
      rankingOf('rice', [A, B], { reachUnit: ' ' }),
      'Say what reach counts',
      'What does reach count, and over how long?',
      'Go to reach',
      'r1-reachUnit',
    ],
    [
      rankingOf('wsjf', [
        option('A', { ...WSJF, urgency: '2' }),
        option('B', { ...WSJF, urgency: '3', size: '' }),
      ]),
      'Score every option',
      'B has no job size yet.',
      'Go to B',
      'o-B-size',
    ],
    ...[
      ['value', 'value', 'Which option is worth the least?'],
      ['urgency', 'urgency', 'Which option can wait longest?'],
      ['risk', 'risk', 'Which option changes the least about your risks?'],
      ['size', 'job size', 'Which option is the smallest?'],
    ].map(([part, words, question]) => [
      rankingOf('wsjf', [
        option('A', { ...WSJF, [part]: '2' }),
        option('B', { ...WSJF, [part]: '3' }),
      ]),
      'Start each score at 1',
      `Nothing has a 1 for ${words}. ${question}`,
      `Go to ${words}`,
      `o-A-${part}`,
    ]),
    [
      rankingOf('moscow', [
        option('A', { group: 'wont' }),
        option('B', { group: 'wont' }),
      ]),
      'Everything is left out',
      'Every option is left out this time. Which one will you do?',
      'Go to the first option',
      'o-A-group',
    ],
    [
      rankingOf('moscow', [must, should]),
      'Too many Musts',
      'The Musts take 75% of the effort. If time runs short, which could you do without? If none, say why.',
      'Go to the reason',
      'r1-mustReason',
    ],
    [
      rankingOf('rice', [A, { ...B, why: ' ' }]),
      'Score with no reason',
      'Why does B get these scores?',
      'Go to B',
      'o-B-why',
    ],
  ])('%#. %s', (ranking, status, message, action, fieldId) => {
    expect(rankingStatus(ranking)).toBe(status);
    expect(nextStep(ranking)).toEqual({
      message,
      action,
      ...(fieldId && { fieldId }),
    });
  });

  test.each([
    ['rice', rankingOf('rice', [A, B])],
    [
      'wsjf',
      rankingOf('wsjf', [option('A', WSJF), option('B', WSJF)], {
        reachUnit: '',
      }),
    ],
    [
      'moscow',
      rankingOf('moscow', [
        { ...must, work: '3' },
        { ...should, work: '2' },
        option('C', { group: 'wont' }),
      ]),
    ],
    [
      'moscow with a reason',
      rankingOf('moscow', [must, should], { mustReason: 'The law' }),
    ],
  ])('%s with nothing missing is ready', (_, ranking) => {
    expect(rankingStatus(ranking)).toBe('Ready');
    expect(nextStep(ranking)).toBeNull();
    expect(counts(ranking).gaps).toBe(0);
  });

  test('the first rule that fits wins', () => {
    const noWhy = { why: '' };
    const wsjf = { ...WSJF, urgency: '2', ...noWhy };
    const cases = [
      [rankingOf('rice', [option('')]), 'Finish the options'],
      [
        rankingOf('rice', [option('A', { ...RICE, effort: '0' })]),
        'Add another option',
      ],
      [rankingOf('rice', [option('A', noWhy), B]), 'Score every option'],
      [
        rankingOf('rice', [A, option('B')], { reachUnit: '' }),
        'Score every option',
      ],
      [
        rankingOf('rice', [A, { ...B, ...noWhy }], { reachUnit: '' }),
        'Say what reach counts',
      ],
      [
        rankingOf('wsjf', [option('A', wsjf), option('B', wsjf)]),
        'Start each score at 1',
      ],
      [
        rankingOf('moscow', [
          option('A', { group: 'wont', ...noWhy }),
          option('B', { group: 'wont' }),
        ]),
        'Everything is left out',
      ],
      [rankingOf('moscow', [{ ...must, ...noWhy }, should]), 'Too many Musts'],
    ];
    for (const [ranking, status] of cases) {
      expect(rankingStatus(ranking)).toBe(status);
    }
  });

  test('a left out option still needs a reason, and nothing else', () => {
    const out = option('C', { group: 'wont', work: 'lots', why: '' });
    const ranking = rankingOf('moscow', [{ ...must, work: '1' }, should, out]);
    expect(rankingStatus(ranking)).toBe('Score with no reason');
  });

  test('only the chosen method counts', () => {
    const ranking = rankingOf('rice', [
      { ...A, work: 'lots' },
      { ...B, group: '' },
    ]);
    expect(rankingStatus(ranking)).toBe('Ready');
    expect(rankingStatus(changeMethod(ranking, 'moscow'))).toBe('Fix a number');
  });

  test('a long name is cut in the button', () => {
    const long = option('x'.repeat(120), { ...RICE, why: '' });
    const { action, message } = nextStep(rankingOf('rice', [A, long]));
    expect(action).toBe(`Go to ${'x'.repeat(40)}...`);
    expect(message).toContain('x'.repeat(120));
  });
});

describe('R2 and R3. The title and the method', () => {
  const first = createRanking('r1', NOW);

  test('starts untitled, with RICE or the method it is given', () => {
    expect(first).toMatchObject({ title: UNTITLED, method: 'rice' });
    expect(createRanking('r2', NOW, 'wsjf').method).toBe('wsjf');
  });

  test('is cut at 80, and comes back when it is cleared', () => {
    expect(renameRanking(first, 'x'.repeat(81)).title).toHaveLength(80);
    expect(renameRanking(first, ' Ideas ').title).toBe('Ideas');
    expect(renameRanking({ ...first, title: 'Ideas' }, ' ').title).toBe(
      UNTITLED,
    );
  });

  test('another method keeps every score', () => {
    const ranking = rankingOf('rice', [option('A', { ...RICE, work: '15' })]);
    const there = changeMethod(ranking, 'moscow');
    expect(there.options).toBe(ranking.options);
    expect(changeMethod(there, 'rice')).toEqual(ranking);
  });

  test('the two efforts are apart', () => {
    const ranking = rankingOf('moscow', [option('A', RICE)]);
    const [changed] = updateOption(ranking, 'o-A', 'work', '15').options;
    expect(changed).toMatchObject({ work: '15', effort: '1' });
  });

  test('a copy has its own ids', () => {
    let id = 0;
    const makeId = () => `new-${(id += 1)}`;
    const ranking = rankingOf('rice', [option('A', RICE)], {
      title: 'x'.repeat(80),
    });
    const copy = copyRanking(ranking, makeId, LATER);
    expect(copy.title).toBe(`Copy of ${'x'.repeat(72)}`);
    expect(copy).toMatchObject({
      id: 'new-1',
      updatedAt: LATER,
      options: [{ ...ranking.options[0], id: 'new-2' }],
    });
  });

  test('the texts are cut at their limits', () => {
    expect(changeReachUnit(first, 'x'.repeat(61)).reachUnit).toHaveLength(60);
    expect(changeMustReason(first, 'x'.repeat(241)).mustReason).toHaveLength(
      240,
    );
  });
});

describe('R11. Counts', () => {
  test('an option with two problems is one gap', () => {
    const ranking = rankingOf('rice', [
      option('A', RICE),
      option('', { effort: '0', why: '' }),
    ]);
    expect(counts(ranking)).toEqual({ options: 2, scored: 1, gaps: 1 });
  });

  test('the whole ranking has gaps of its own', () => {
    const one = rankingOf('rice', [option('A', RICE)], { reachUnit: '' });
    expect(counts(one)).toEqual({ options: 1, scored: 1, gaps: 2 });
  });

  test('the gaps of each method, also in an empty ranking', () => {
    const gaps = (...args) => counts(rankingOf(...args)).gaps;
    const wsjf = { ...WSJF, urgency: '2' };
    expect(gaps('wsjf', [])).toBe(0);
    expect(gaps('moscow', [])).toBe(0);
    expect(gaps('wsjf', [option('A', wsjf), option('B', wsjf)])).toBe(1);
    const out = option('A', { group: 'wont' });
    expect(gaps('moscow', [out, { ...out, id: 'o2' }])).toBe(1);
    const must = option('A', { group: 'must', work: '1' });
    expect(gaps('moscow', [must, { ...must, id: 'o2' }])).toBe(1);
  });

  test('a left out option is scored, also without a name', () => {
    const ranking = rankingOf('moscow', [
      option('A', { group: 'must', work: '1' }),
      option('', { group: 'wont' }),
    ]);
    expect(counts(ranking)).toEqual({ options: 2, scored: 2, gaps: 2 });
  });

  test('the words fit the number', () => {
    const words = countLabels(rankingOf('rice', [option('A', RICE)]));
    expect(words.map((one) => one.words)).toEqual(['option', 'scored', 'gap']);
  });

  test('everything missing can be listed in words', () => {
    const ranking = rankingOf('rice', [
      option('', { ...RICE, reach: 'lots', impact: '', why: '' }),
    ]);
    expect(listProblems(ranking)).toEqual({
      whole: ['Add another option'],
      options: [
        ['No name', '"lots" is not a number.', 'No impact', 'No reason'],
      ],
    });
  });
});

describe('Options', () => {
  const ranking = rankingOf('rice', [option('A'), option('B'), option('C')]);
  const ids = (item) => item.options.map(({ id }) => id);

  test('a new one is empty, at the end', () => {
    const after = addOption(ranking, 'new');
    expect(after.options.at(-1)).toEqual(newOption('new'));
  });

  test('there are 200 at most', () => {
    const options = Array.from({ length: 200 }, (_, i) => newOption(`o${i}`));
    const full = rankingOf('rice', options);
    expect(isFull(full)).toBe(true);
    expect(addOption(full, 'new')).toBe(full);
  });

  test('text is cut at its limit, and a choice is kept', () => {
    const [changed] = updateOption(
      ranking,
      'o-A',
      'name',
      'x'.repeat(121),
    ).options;
    expect(changed.name).toHaveLength(120);
    expect(
      updateOption(ranking, 'o-A', 'impact', '0.25').options[0].impact,
    ).toBe('0.25');
  });

  test('R12. a deleted one comes back in its place', () => {
    const without = deleteOptions(ranking, ['o-B']);
    const held = { option: ranking.options[1], index: 1 };
    expect(ids(without)).toEqual(['o-A', 'o-C']);
    const back = restoreOption(addOption(without, 'new'), held);
    expect(ids(back)).toEqual(['o-A', 'o-B', 'o-C', 'new']);
    expect(restoreOption(ranking, held)).toBe(ranking);
    expect(pickOptions(ranking, ['o-B'])).toEqual([held.option]);
  });
});

describe('The list of rankings', () => {
  const make = (id) => ({ ...createRanking(id, NOW), options: [option('A')] });
  const data = { rankings: ['a', 'b', 'c'].map(make), selectedId: 'b' };
  const ids = (work) => work.rankings.map(({ id }) => id);

  test('a new one goes on top', () => {
    const after = addRanking(data, make('new'));
    expect(ids(after)).toEqual(['new', 'a', 'b', 'c']);
    expect(after.selectedId).toBe('new');
  });

  test('selecting one that is gone changes nothing', () => {
    expect(selectRanking(data, 'x')).toBe(data);
    expect(selectRanking(data, 'c').selectedId).toBe('c');
  });

  test('R12. a deleted one comes back in its place', () => {
    const after = deleteRanking(data, 'b');
    expect(after.selectedId).toBe('c');
    const more = addRanking(after, make('new'));
    expect(ids(restoreRanking(more, data, 'b'))).toEqual([
      'new',
      'a',
      'b',
      'c',
    ]);
    expect(
      deleteRanking({ rankings: [make('a')], selectedId: 'a' }, 'a'),
    ).toEqual(EMPTY);
  });

  test('R15. an import goes at the end, and can be taken back', () => {
    let id = 0;
    const makeId = () => `new-${(id += 1)}`;
    const after = addImported(data, [make('x'), make('y')], makeId, LATER);
    expect(ids(after)).toEqual(['a', 'b', 'c', 'new-1', 'new-3']);
    expect(after.selectedId).toBe('new-1');
    expect(undoImport(after, data, ['new-1', 'new-3'])).toEqual(data);
  });

  test('a change has the time it was made', () => {
    const after = updateRanking(
      data,
      'b',
      (item) => renameRanking(item, 'Ideas'),
      LATER,
    );
    expect(after.rankings[1]).toMatchObject({
      title: 'Ideas',
      updatedAt: LATER,
    });
    expect(after.rankings[0]).toBe(data.rankings[0]);
  });
});

describe('R13. Saved work', () => {
  const ranking = rankingOf('rice', [option('A', RICE)]);
  const saved = (parts) =>
    isSavedWork({ rankings: [{ ...ranking, ...parts }], selectedId: 'r1' });

  test('has the shape in the spec', () => {
    expect(saved({})).toBe(true);
    expect(isSavedWork(EMPTY)).toBe(true);
    for (const bad of [null, {}, [], { rankings: [{}], selectedId: null }]) {
      expect(isSavedWork(bad)).toBe(false);
    }
    expect(saved({ method: 'ice' })).toBe(false);
    expect(saved({ mustReason: undefined })).toBe(false);
    expect(saved({ options: [option('A', { impact: '4' })] })).toBe(false);
    expect(saved({ options: [option('A', { work: 3 })] })).toBe(false);
    expect(saved({ options: [option('A'), option('A')] })).toBe(false);
  });

  test('opening another ranking is not a change', () => {
    const data = { rankings: [ranking], selectedId: 'r1' };
    expect(isSameWork(data, { ...data, selectedId: null })).toBe(true);
    expect(isSameWork(data, EMPTY)).toBe(false);
  });
});

test('AC-81: the samples are saved work, and show every status', () => {
  expect(isSavedWork(sample)).toBe(true);
  expect(sample.rankings).toHaveLength(12);
  expect(new Set(sample.rankings.map(rankingStatus))).toEqual(
    new Set(Object.values(STATUS)),
  );
  // Every method too, and one that is long.
  expect(new Set(sample.rankings.map(({ method }) => method)).size).toBe(3);
  const sizes = sample.rankings.map(({ options }) => options.length);
  expect(Math.max(...sizes)).toBeGreaterThanOrEqual(10);
});

describe('What is easy to get wrong', () => {
  const A = option('A', RICE);
  const B = option('B', RICE);

  test('groups count only for MoSCoW', () => {
    const must = { ...RICE, group: 'must', work: '1' };
    const out = { ...RICE, group: 'wont' };
    for (const parts of [must, out]) {
      const ranking = rankingOf('rice', [
        option('A', parts),
        option('B', parts),
      ]);
      expect(rankingStatus(ranking)).toBe('Ready');
      expect(counts(ranking)).toEqual({ options: 2, scored: 2, gaps: 0 });
    }
    const empty = rankingOf('rice', [option('A', { group: 'wont' }), B]);
    expect(rankingStatus(empty)).toBe('Score every option');
  });

  test('the words fit any other number', () => {
    const words = (ranking) => countLabels(ranking).map((one) => one.words);
    expect(words(rankingOf('rice', []))).toEqual(['options', 'scored', 'gaps']);
    expect(words(rankingOf('rice', [A, B], { reachUnit: '' }))).toEqual([
      'options',
      'scored',
      'gap',
    ]);
  });

  test('a name of exactly 40 characters is not cut in the button', () => {
    const name = 'x'.repeat(40);
    const step = nextStep(rankingOf('rice', [A, option(name, { why: '' })]));
    expect(step.action).toBe(`Go to ${name}`);
  });

  test('spaces around a title do not count', () => {
    const title = (text) => renameRanking(createRanking('r1', NOW), text).title;
    expect(title(` ${'x'.repeat(80)}`)).toBe('x'.repeat(80));
    expect(title(`${'x'.repeat(79)} y`)).toBe('x'.repeat(79));
  });

  test('a new ranking is RICE and empty, and so is a new option', () => {
    expect(createRanking('r1', NOW)).toEqual({
      id: 'r1',
      title: 'Untitled ranking',
      method: 'rice',
      reachUnit: '',
      mustReason: '',
      options: [],
      updatedAt: NOW,
    });
    const { id, ...parts } = newOption('new');
    expect(id).toBe('new');
    expect(new Set(Object.values(parts))).toEqual(new Set(['']));
  });

  test('a change to one option leaves the others', () => {
    const ranking = rankingOf('rice', [A, B]);
    const after = updateOption(ranking, 'o-B', 'reach', '7');
    expect(after.options).toEqual([A, { ...B, reach: '7' }]);
  });
});

describe('What is open after a delete or an undo', () => {
  const make = (id) => createRanking(id, NOW);
  const data = { rankings: ['a', 'b', 'c'].map(make), selectedId: 'a' };

  test('the one above, when the last one is deleted', () => {
    expect(deleteRanking(data, 'c').selectedId).toBe('b');
    expect(deleteRanking(data, 'x')).toBe(data);
  });

  test('a ranking that is there does not come back twice', () => {
    expect(restoreRanking(data, data, 'b')).toBe(data);
  });

  test('undoing an import leaves another ranking open', () => {
    const other = { ...data, selectedId: 'c' };
    expect(undoImport(data, other, ['b'])).toEqual({
      rankings: [data.rankings[0], data.rankings[2]],
      selectedId: 'a',
    });
    // The one that was open before is gone, or there was none.
    const before = { ...data, selectedId: 'x' };
    expect(undoImport(data, before, ['a']).selectedId).toBe('b');
    expect(undoImport(data, EMPTY, ['a', 'b', 'c'])).toEqual(EMPTY);
  });
});

test('R13. damaged work is not opened', () => {
  const ranking = rankingOf('rice', [option('A', RICE)]);
  const saved = (rankings, selectedId = null) =>
    isSavedWork({ rankings, selectedId });
  expect(saved([ranking])).toBe(true);
  expect(saved([null])).toBe(false);
  expect(saved([{ ...ranking, options: [null] }])).toBe(false);
  expect(saved([ranking], 5)).toBe(false);
  expect(isSavedWork({ rankings: [ranking] })).toBe(false);
});
