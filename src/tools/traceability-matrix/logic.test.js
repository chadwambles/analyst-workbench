import { describe, expect, test } from 'vitest';
import sample from './sample.json';
import {
  addMatrix,
  changeReference,
  countLabels,
  createMatrix,
  CSV_COLUMNS,
  EMPTY,
  isSameWork,
  isSavedWork,
  matrixStatus,
  nextReference,
  readLinks,
  renameMatrix,
  selectMatrix,
  STATUS,
  trace,
  updateMatrix,
} from './logic.js';

// A matrix from short lists: 'R1' or ['R1', { leftOut: 'Later' }].
function make(requirements = [], stories = [], tests = []) {
  const row = (extra) => (one) => {
    const [reference, more] = [one].flat();
    return {
      id: `id-${reference}`,
      reference,
      text: 'x',
      [extra]: '',
      ...more,
    };
  };
  return {
    ...createMatrix('m', 'now'),
    requirements: requirements.map(row('leftOut')),
    stories: stories.map(row('links')),
    tests: tests.map(row('links')),
  };
}
const to = (links) => ({ links });
const gapsOf = (matrix) => trace(matrix).table.map(({ gaps }) => gaps);
const counts = (matrix) =>
  Object.fromEntries(countLabels(matrix).map(({ id, count }) => [id, count]));
const READY = make(['R1'], [['S1', to('R1')]], [['T1', to('S1')]]);

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  const statuses = Object.values(STATUS);
  expect(new Set(statuses).size).toBe(statuses.length);
  expect(statuses.at(-1)).toBe('Ready');
});

describe('R1. Status of a matrix', () => {
  test.each([
    ['No requirements yet', make()],
    ['No requirements yet', make([], [['S1', to('R9')]])],
    ['Finish the rows', make([['R1', { text: ' ' }]])],
    ['Finish the rows', make(['R1'], [['S1', { text: '', links: 'R9' }]])],
    ['Fix a link', make(['R1', 'R2'], [['S1', to('R1, R9')]])],
    ['Fix a link', make(['R1'], [['S1', to('R1')]], [['T1', to('T1')]])],
    ['Requirement not covered', make(['R1'], ['S1'])],
    [
      'Story with no requirement',
      make(['R1'], [['S1', to('R1')], 'S2'], [['T1', to('S2')]]),
    ],
    ['Story with no test', make(['R1'], [['S1', to('R1')]], ['T1'])],
    [
      'Test that checks nothing',
      make(['R1'], [['S1', to('R1')]], [['T1', to('S1')], 'T2']),
    ],
    ['Ready', READY],
    ['Ready', make(['R1'], [], [['T1', to('R1')]])],
    ['Ready', make([['R1', { leftOut: 'Later' }]])],
  ])('%s', (status, matrix) => {
    expect(matrixStatus(matrix)).toBe(status);
  });

  test('a reason of only spaces does not leave a requirement out', () => {
    const matrix = make([['R1', { leftOut: ' ' }]]);
    expect(matrixStatus(matrix)).toBe(STATUS.notCovered);
    expect(counts(matrix).leftOut).toBe(0);
  });
});

describe('R2. Title', () => {
  test('new matrices go on top and are selected', () => {
    const first = createMatrix('a', 'now');
    const data = addMatrix(addMatrix(EMPTY, first), createMatrix('b', 'now'));
    expect(data.matrices.map(({ id }) => id)).toEqual(['b', 'a']);
    expect(data.selectedId).toBe('b');
    expect(selectMatrix(data, 'a').selectedId).toBe('a');
    expect(selectMatrix(data, 'gone')).toBe(data);
    expect(first.title).toBe('Untitled matrix');
  });

  test('a title is cut at 80, and an empty one goes back', () => {
    const long = renameMatrix(READY, ` ${'x'.repeat(81)}`);
    expect(long.title).toBe('x'.repeat(80));
    expect(renameMatrix(long, '  ').title).toBe('Untitled matrix');
  });

  test('a change reaches one matrix and sets its time', () => {
    const data = { matrices: [READY, { ...READY, id: 'n' }], selectedId: 'm' };
    const after = updateMatrix(
      data,
      'n',
      (matrix) => renameMatrix(matrix, 'New'),
      'later',
    );
    expect(after.matrices[0]).toBe(READY);
    expect(after.matrices[1]).toMatchObject({
      title: 'New',
      updatedAt: 'later',
    });
  });
});

describe('R3. References', () => {
  test('the next one is one more than the highest of its letter', () => {
    expect(nextReference(make(), 'requirement')).toBe('R1');
    const matrix = make(['R1', 'r7', 'REQ-90'], ['S2'], ['T10']);
    expect(nextReference(matrix, 'requirement')).toBe('R8');
    expect(nextReference(matrix, 'story')).toBe('S3');
    expect(nextReference(matrix, 'test')).toBe('T11');
  });

  test('numbers in links and in a deleted row count too', () => {
    expect(nextReference(make(['R1'], [['S1', to('R3')]]), 'requirement')).toBe(
      'R4',
    );
    const held = [{ reference: 'R5', links: undefined }];
    expect(nextReference(make(['R1']), 'requirement', held)).toBe('R6');
    const heldLinks = [{ reference: 'S1', links: 'R9' }];
    expect(nextReference(make(['R1']), 'requirement', heldLinks)).toBe('R10');
  });

  test('a very long number does not break the next one', () => {
    const matrix = make([`R${'9'.repeat(19)}`, 'R2']);
    expect(nextReference(matrix, 'requirement')).toBe('R3');
    const highest = make([`R${'9'.repeat(15)}`, 'R1']);
    expect(nextReference(highest, 'requirement')).toBe('R2');
  });

  test('every link follows a new reference, and keeps its form', () => {
    const matrix = make(
      ['R1', 'R10'],
      [['S1', to('R10; r1 ,R1')]],
      [['T1', to('R1')]],
    );
    const held = [{ reference: 'S9', links: 'R1' }];
    const after = changeReference(matrix, 'id-R1', ' REQ-$& ', held);
    expect(after.matrix.requirements[0].reference).toBe('REQ-$&');
    expect(after.matrix.stories[0].links).toBe('R10; REQ-$& ,REQ-$&');
    expect(after.matrix.tests[0].links).toBe('REQ-$&');
    expect(after.held[0].links).toBe('REQ-$&');
  });

  test('only the letter case can change', () => {
    const { matrix } = changeReference(READY, 'id-R1', 'r1');
    expect(matrix.requirements[0].reference).toBe('r1');
    expect(matrixStatus(matrix)).toBe('Ready');
  });

  test.each([
    ['', "can't be empty"],
    ['  ', "can't be empty"],
    ['R1, R2', 'comma or semicolon'],
    ['a;b', 'comma or semicolon'],
    ['s1', 'S1 is already used'],
  ])('%j is refused', (text, words) => {
    const { matrix, problem } = changeReference(READY, 'id-R1', text);
    expect(matrix).toBeUndefined();
    expect(problem).toContain(words);
    expect(problem).toContain('still R1');
  });

  test('a reference that makes the links too long is refused', () => {
    const links = `${'x'.repeat(230)}, R1`;
    const matrix = make(['R1'], [['S1', to(links)]]);
    const held = [{ reference: 'S1', links }];
    expect(
      changeReference(make(['R1']), 'id-R1', 'R23456789', held).problem,
    ).toContain('too long');
    expect(changeReference(matrix, 'id-R1', 'R23456789').problem).toContain(
      'too long',
    );
    expect(changeReference(matrix, 'id-R1', 'R2345678').problem).toBe(
      undefined,
    );
  });
});

describe('R4. Links', () => {
  test('are split at commas, semicolons and line breaks, each one once', () => {
    expect(readLinks('r1; R2 ,R1\nREQ 3,,')).toEqual(['r1', 'R2', 'REQ 3']);
    expect(readLinks(' ; ')).toEqual([]);
    expect(readLinks(undefined)).toEqual([]);
  });

  test('to a missing row or the wrong kind are named', () => {
    const matrix = make(
      ['R1'],
      [
        ['S1', to('r9')],
        ['S3', to('s1')],
      ],
      [
        ['T1', to('T2')],
        ['T2', to('S1')],
      ],
    );
    const messages = trace(matrix).rows.flatMap(({ gaps }) =>
      gaps
        .filter(({ problem }) => problem === 'brokenLink')
        .map(({ message }) => message),
    );
    expect(messages).toEqual([
      'S1 points to r9, which is not in this matrix',
      'S3 points to S1, which is not a requirement',
      'T1 points to T2, which is not a story or a requirement',
    ]);
  });
});

describe('R5. The matrix', () => {
  test('has one row for a requirement, with its stories and tests', () => {
    expect(trace(READY).table).toEqual([
      {
        id: 'id-R1',
        requirement: { reference: 'R1', text: 'x' },
        stories: ['S1'],
        tests: ['T1'],
        leftOut: '',
        gaps: [],
      },
    ]);
  });

  test('a story for two requirements shows once in each', () => {
    const matrix = make(['R1', 'R2'], [['S1', to('r1; R2 ,R1')]]);
    expect(trace(matrix).table.map(({ stories }) => stories)).toEqual([
      ['S1'],
      ['S1'],
    ]);
  });

  test('tests of the stories and direct tests are there once, in order', () => {
    const matrix = make(
      ['R1'],
      [['S1', to('R1')]],
      [
        ['T1', to('R1')],
        ['T2', to('S1, R1')],
      ],
    );
    expect(trace(matrix).table[0].tests).toEqual(['T1', 'T2']);
  });

  test('stories and then tests without a working link come last', () => {
    const matrix = make(
      ['R1'],
      ['S1', ['S2', to('R9')]],
      [['T1', to('S1')], 'T2', ['T3', to('S9')]],
    );
    expect(
      trace(matrix).table.map(({ requirement, stories, tests, gaps }) => [
        requirement?.reference ?? null,
        stories,
        tests,
        gaps,
      ]),
    ).toEqual([
      ['R1', [], [], ['No story or test']],
      [null, ['S1'], ['T1'], ['S1 has no requirement']],
      [
        null,
        ['S2'],
        [],
        ['S2 points to R9, which is not in this matrix', 'S2 has no test'],
      ],
      [null, [], ['T2'], ['T2 checks nothing']],
      [null, [], ['T3'], ['T3 points to S9, which is not in this matrix']],
    ]);
  });

  test('names the story that is not tested', () => {
    const matrix = make(
      ['R1'],
      [
        ['S1', to('R1')],
        ['S2', to('R1')],
      ],
      [['T1', to('S1')]],
    );
    expect(gapsOf(matrix)).toEqual([['S2 has no test']]);
  });

  test('a test alone covers a requirement, but not a story for it', () => {
    expect(gapsOf(make(['R1'], [], [['T1', to('R1')]]))).toEqual([[]]);
    const both = make(['R1'], [['S1', to('R1')]], [['T1', to('R1')]]);
    expect(gapsOf(both)).toEqual([['S1 has no test']]);
  });

  test('a requirement left out has its reason and no gap for being uncovered', () => {
    const later = { leftOut: ' Next year ' };
    const [row] = trace(make([['R1', later]])).table;
    expect(row).toMatchObject({ leftOut: 'Next year', gaps: [] });
    // Missing text and its stories are still named.
    const matrix = make([['R1', { ...later, text: '' }]], [['S1', to('R1')]]);
    expect(gapsOf(matrix)).toEqual([['R1 has no text', 'S1 has no test']]);
  });
});

describe('R8. Counts', () => {
  test('a row with two problems is one gap', () => {
    const matrix = make(['R1', ['R2', { leftOut: 'Later' }]], ['S1'], ['T1']);
    expect(counts(matrix)).toEqual({
      requirements: 2,
      stories: 1,
      tests: 1,
      leftOut: 1,
      gaps: 3,
    });
    expect(counts(READY).gaps).toBe(0);
  });

  test('say one or many', () => {
    const words = (matrix) => countLabels(matrix).map((one) => one.words);
    expect(words(READY)).toEqual([
      'requirement',
      'story',
      'test',
      'left out',
      'gaps',
    ]);
    expect(words(make(['R1', 'R2']))[0]).toBe('requirements');
  });
});

// Written in the steps that build them.
test.todo('R6. Adding rows');
test.todo('R7. The callout');
test.todo('R2. A duplicate is "Copy of" its title');
test.todo('R9. Deleting');

describe('R10. Saving', () => {
  const work = (matrix) => ({ matrices: [matrix], selectedId: null });

  test('knows its own work', () => {
    expect(isSavedWork(EMPTY)).toBe(true);
    expect(isSavedWork(work(READY))).toBe(true);
    expect(isSavedWork(sample)).toBe(true);
  });

  test.each([
    ['nothing', null],
    ['no list', { selectedId: null }],
    ['the same matrix twice', { ...EMPTY, matrices: [READY, READY] }],
    ['no selection', { matrices: [] }],
    ['a list that is missing', work({ ...READY, tests: undefined })],
    ['a part that is missing', work(make([['R1', { leftOut: undefined }]]))],
    ['a reference used twice', work(make(['R1'], ['r1']))],
    ['an empty reference', work(make([' ']))],
    ['a reference no link can reach', work(make(['R1, R2']))],
    ['an id used twice', work(make(['R1', ['R2', { id: 'id-R1' }]]))],
  ])('refuses %s', (_, data) => {
    expect(isSavedWork(data)).toBe(false);
  });

  test('opening another matrix is not a change', () => {
    const data = work(READY);
    expect(isSameWork(data, { ...data, selectedId: 'm' })).toBe(true);
    expect(isSameWork(data, EMPTY)).toBe(false);
  });
});

test('R11. The samples show every status, and one of them is long', () => {
  const statuses = sample.matrices.map(matrixStatus);
  expect(sample.matrices).toHaveLength(12);
  expect(new Set(statuses)).toEqual(new Set(Object.values(STATUS)));
  expect(
    Math.max(...sample.matrices.map((one) => one.requirements.length)),
  ).toBeGreaterThanOrEqual(10);
});
