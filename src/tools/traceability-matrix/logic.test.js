import { describe, expect, test } from 'vitest';
import sample from './sample.json';
import {
  addImported,
  addMatrix,
  addRow,
  addSeveral,
  backupName,
  changeReference,
  copyMatrix,
  countLabels,
  createMatrix,
  CSV_COLUMNS,
  csvRows,
  deleteMatrix,
  deleteRows,
  EMPTY,
  isSameWork,
  isSavedWork,
  KINDS,
  matrixCells,
  matrixStatus,
  nextReference,
  nextStep,
  pickRows,
  readBackup,
  readLinks,
  renameMatrix,
  restoreMatrix,
  restoreQuestion,
  restoreRow,
  selectMatrix,
  STATUS,
  toBackup,
  toCopiedTable,
  toMarkdown,
  trace,
  undoImport,
  updateMatrix,
  updateRow,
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
describe('R6. Adding rows', () => {
  const ids = () => {
    let count = 0;
    return () => `new-${(count += 1)}`;
  };
  const paste = (matrix, kind, text, held) =>
    addSeveral(matrix, kind, text, ids(), held);
  const pasted = (matrix, kind, text) => {
    const { list, extra } = KINDS[kind];
    return paste(matrix, kind, text).matrix[list].map((row) => [
      row.reference,
      row.text,
      row[extra],
    ]);
  };

  test('one at a time, at the end of its list', () => {
    const after = addRow(READY, 'story', 'new', { links: 'R1' });
    expect(after.stories[1]).toEqual({
      id: 'new',
      reference: 'S2',
      text: '',
      links: 'R1',
    });
    expect(addRow(READY, 'requirement', 'new').requirements[1]).toEqual({
      id: 'new',
      reference: 'R2',
      text: '',
      leftOut: '',
    });
  });

  test('text is cut at its limit', () => {
    const { text } = updateRow(READY, 'id-R1', 'text', 'x'.repeat(241))
      .requirements[0];
    expect(text).toHaveLength(240);
  });

  test('a plain list, without its marks and empty lines', () => {
    const text =
      '- First\r\n\r\n* Second\n\u2022 Third\n-5 degrees\n"a" and "b"\n"Quoted"\n';
    expect(pasted(make(['R1']), 'requirement', text)).toEqual([
      ['R1', 'x', ''],
      ['R2', 'First', ''],
      ['R3', 'Second', ''],
      ['R4', 'Third', ''],
      ['R5', '-5 degrees', ''],
      ['R6', '"a" and "b"', ''],
      ['R7', '"Quoted"', ''],
    ]);
  });

  test('a list copied from Word', () => {
    expect(pasted(make(), 'test', '\u2022\tFirst\n\u2022\tSecond\n')).toEqual([
      ['T1', 'First', ''],
      ['T2', 'Second', ''],
    ]);
  });

  test('spreadsheet columns, with a line break and quotes in a cell', () => {
    const text =
      'REQ-1\tPlain\r\nREQ-2\t"Two\nlines and ""quotes"""\t"Later\non"\r\n';
    expect(pasted(make(), 'requirement', text)).toEqual([
      ['REQ-1', 'Plain', ''],
      ['REQ-2', 'Two lines and "quotes"', 'Later on'],
    ]);
    expect(pasted(make(), 'story', 'S7\tText\t"R1\nR2"')).toEqual([
      ['S7', 'Text', 'R1, R2'],
    ]);
  });

  test('rows without a reference are numbered after the ones that have one', () => {
    expect(pasted(make(), 'story', '\tA\nS4\tB\n\tC\tR1\nD')).toEqual([
      ['S5', 'A', ''],
      ['S4', 'B', ''],
      ['S6', 'C', 'R1'],
      ['S7', 'D', ''],
    ]);
  });

  test('a deleted row that can still come back keeps its number', () => {
    const held = [{ reference: 'R2' }];
    const { matrix } = paste(make(['R1']), 'requirement', 'New', held);
    expect(matrix.requirements[1].reference).toBe('R3');
  });

  test.each([
    ['One\nr1\tTwo', 'Line 2: R1 is already used.'],
    ['A\tOne\n\na\tTwo', 'Line 3: A is already used.'],
    ['R5\t"a\nb"\nR5\tTwo', 'Line 3: R5 is already used.'],
    ['R8, R9\tOne', "Line 1: A reference can't have a comma or semicolon."],
    ['a\tb\tc\td', 'Line 1: There are more than three cells.'],
    ['x'.repeat(241), 'Line 1: The text is 241 characters. The limit is 240.'],
    [
      `${'x'.repeat(21)}\tOne`,
      'Line 1: The reference is 21 characters. The limit is 20.',
    ],
    [
      `R8\tOne\t${'x'.repeat(241)}`,
      'Line 1: The reason is 241 characters. The limit is 240.',
    ],
  ])('%j adds nothing and says why', (text, problem) => {
    expect(paste(make(['R1']), 'requirement', text)).toEqual({
      problem: `${problem} Nothing was added.`,
    });
  });

  test('nothing pasted is said too', () => {
    expect(paste(make(), 'test', ' \n\t\n- ').problem).toBe(
      'There is nothing to add yet.',
    );
  });

  test('thousands of rows are quick', () => {
    const many = Array.from({ length: 5000 }, (_, i) => `Row ${i}`).join('\n');
    const { matrix } = paste(READY, 'story', many);
    const started = performance.now();
    expect(countLabels(matrix)[1].count).toBe(5001);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
describe('R7. The callout', () => {
  const two = make(['R1', 'R2'], ['S1', 'S2'], ['T1']);
  test.each([
    [
      make(),
      {
        message: 'Start with what was asked for.',
        action: 'Add a requirement',
        kind: 'requirement',
      },
    ],
    [
      make(['R1'], [['S2', { text: '' }]]),
      {
        message: 'S2 has no text yet.',
        action: 'Go to S2',
        fieldId: 'id-S2-text',
      },
    ],
    [
      make(['R1'], [['S3', to('R1, R9')]]),
      {
        message: 'S3 points to R9, which is not in this matrix.',
        action: 'Go to the link',
        fieldId: 'id-S3-links',
      },
    ],
    [
      two,
      {
        message: 'Nothing covers R1 yet.',
        action: 'Add a story for R1',
        kind: 'story',
        links: 'R1',
      },
    ],
    [
      make(['R1'], [['S1', to('R1')], 'S4']),
      {
        message: 'S4 has no requirement. Who asked for it?',
        action: 'Go to the link',
        fieldId: 'id-S4-links',
      },
    ],
    [
      make(['R1'], [['S2', to('R1')]]),
      {
        message: 'S2 has no test.',
        action: 'Add a test for S2',
        kind: 'test',
        links: 'S2',
      },
    ],
    [
      make(['R1'], [], [['T1', to('R1')], 'T6']),
      {
        message: 'T6 checks nothing yet.',
        action: 'Go to the link',
        fieldId: 'id-T6-links',
      },
    ],
    [READY, null],
  ])('%#', (matrix, step) => {
    expect(nextStep(matrix)).toEqual(step);
  });

  test('requirements come before stories, and stories before tests', () => {
    const empty = { text: '' };
    const all = make([['R1', empty]], [['S1', empty]], [['T1', empty]]);
    expect(nextStep(all).fieldId).toBe('id-R1-text');
    expect(nextStep(deleteRows(all, ['id-R1'])).kind).toBe('requirement');
    const rest = make(['R1'], [['S1', empty]], [['T1', empty]]);
    expect(nextStep(rest).fieldId).toBe('id-S1-text');
  });
});
test('R2. A duplicate is "Copy of" its title, with ids of its own', () => {
  let count = 0;
  const copy = copyMatrix(
    { ...READY, title: 'x'.repeat(80) },
    () => `new-${(count += 1)}`,
    'later',
  );
  expect(copy.title).toBe(`Copy of ${'x'.repeat(72)}`);
  expect(count).toBe(4);
  expect(matrixStatus(copy)).toBe('Ready');
  expect(isSavedWork({ matrices: [READY, copy], selectedId: null })).toBe(true);
});
describe('R9. Deleting', () => {
  test('a matrix comes back in its place, also after a new one', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) =>
      createMatrix(id, 'now'),
    );
    const before = { matrices: [a, b, c], selectedId: 'b' };
    const after = deleteMatrix(before, 'b');
    expect(after).toEqual({ matrices: [a, c], selectedId: 'c' });
    expect(restoreMatrix(after, before, 'b')).toEqual(before);
    expect(restoreMatrix(addMatrix(after, d), before, 'b')).toEqual({
      matrices: [d, a, b, c],
      selectedId: 'b',
    });
    expect(deleteMatrix(before, 'c').selectedId).toBe('b');
    expect(deleteMatrix({ matrices: [a], selectedId: 'a' }, 'a')).toEqual(
      EMPTY,
    );
    expect(deleteMatrix(before, 'gone')).toBe(before);
  });

  const held = {
    kind: 'requirement',
    row: make(['R2']).requirements[0],
    index: 1,
  };
  const matrix = make(['R1', 'R2', 'R3'], [['S1', to('R2')]]);

  test('a row leaves its links, and Undo makes them work again', () => {
    const after = deleteRows(matrix, ['id-R2']);
    expect(after.stories[0].links).toBe('R2');
    expect(matrixStatus(after)).toBe(STATUS.brokenLink);
    expect(restoreRow(after, held)).toEqual(matrix);
    expect(restoreRow(matrix, held)).toBe(matrix);
  });

  test('a row whose reference is used by now gets the next one', () => {
    const after = make(['R1', 'r2', 'R3']);
    after.requirements[1].id = 'other';
    expect(
      restoreRow(after, held).requirements.map(({ reference }) => reference),
    ).toEqual(['R1', 'R4', 'r2', 'R3']);
  });
});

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

describe('Exports', () => {
  const all = {
    ...make(
      [
        ['R1', { text: 'Reset | by email' }],
        ['1.10', { text: 'Dark mode.', leftOut: 'Moved to release 2.' }],
      ],
      [
        ['S1', { text: 'Ask for: a link', links: 'r1\n1.10,,R1' }],
        ['S2', { text: ' ', links: 'R9' }],
      ],
      [['T1', { text: '(No text yet)', links: 'S1' }], 'T2'],
    ),
    title: 'Release *1*',
  };

  test('Markdown has a line for each row, then the matrix', () => {
    expect(toMarkdown(all)).toBe(`## Release \\*1\\*

- **Requirement R1.** Reset | by email.
- **Requirement 1.10.** Dark mode\\. Left out because: Moved to release 2\\.
- **Story S1.** Ask for\\: a link. For: r1, 1.10
- **Story S2.** (no text yet) For: R9
- **Test T1.** \\(No text yet). Checks: S1
- **Test T2.** x.

| Requirement | Stories | Tests | Gap |
|---|---|---|---|
| R1 Reset \\| by email | S1 | T1 | None |
| 1.10 Dark mode. | S1 | T1 | Left out: Moved to release 2. |
| No requirement | S2 |  | S2 has no text. S2 points to R9, which is not in this matrix. S2 has no test |
| No requirement |  | T2 | T2 checks nothing |
`);
    expect(toMarkdown(make())).toBe('## Untitled matrix\n');
    const untested = make([['R1', { leftOut: 'Later.' }]], [['S1', to('R1')]]);
    expect(toMarkdown(untested)).toContain(
      '| Left out: Later. S1 has no test |',
    );
  });

  test('the copied table has a cell for each column', () => {
    const rows = toCopiedTable(all).split('\n');
    expect(rows).toHaveLength(5);
    expect(rows[1].split('\t')).toEqual([
      'R1 Reset | by email',
      'S1',
      'T1',
      'None',
    ]);
    expect(rows[2]).toMatch(/^'1\.10 Dark mode\.\t/);
  });

  test('the CSV has a row for each item, and one for an empty matrix', () => {
    const rows = csvRows({ matrices: [all, make()] });
    expect(rows).toHaveLength(7);
    expect(rows[1]).toEqual({
      matrix: 'Release *1*',
      kind: 'requirement',
      reference: '1.10',
      text: 'Dark mode.',
      'links to': undefined,
      'left out because': 'Moved to release 2.',
      gap: 'None',
      'matrix number': 1,
    });
    expect(rows[3].gap).toBe(
      'S2 has no text. S2 points to R9, which is not in this matrix. S2 has no test',
    );
    expect(rows[6]).toEqual({ matrix: 'Untitled matrix', 'matrix number': 2 });
  });

  test('a backup comes back, and nothing else does', () => {
    const data = { matrices: [all], selectedId: null };
    expect(readBackup(toBackup(data))).toEqual(data);
    expect(readBackup('no')).toBeNull();
    expect(readBackup('{"sets":[]}')).toBeNull();
    expect(backupName(new Date(2026, 0, 5))).toBe(
      'matrices-backup-2026-01-05.json',
    );
    expect(restoreQuestion(1, 3)).toBe(
      'Replace your matrix with the 3 in this backup?',
    );
    expect(restoreQuestion(2, 1)).toBe(
      'Replace your 2 matrices with the one in this backup?',
    );
  });
});

test('R12. An import goes to the end, and Undo takes only that out', () => {
  let count = 0;
  const makeId = () => `new-${(count += 1)}`;
  const mine = { ...READY, id: 'mine' };
  const before = { matrices: [mine], selectedId: 'mine' };
  const after = addImported(before, [READY, make()], makeId, 'now');
  expect(after.matrices[0]).toBe(mine);
  expect(isSavedWork(after)).toBe(true);
  const ids = after.matrices.slice(1).map(({ id }) => id);
  expect(after.selectedId).toBe(ids[0]);
  expect(undoImport(after, before, ids)).toEqual(before);
  const newer = addMatrix(after, createMatrix('newer', 'now'));
  expect(undoImport(newer, before, ids)).toEqual({
    matrices: [newer.matrices[0], mine],
    selectedId: 'newer',
  });
  const first = addImported(EMPTY, [READY], makeId, 'now');
  expect(undoImport(first, EMPTY, [first.selectedId])).toEqual(EMPTY);
});

describe('One row and not the others', () => {
  const matrix = make(['R1', 'R2'], [['S1', to('R1, R2')]]);

  test('a new reference or text reaches only its own row', () => {
    const { matrix: after } = changeReference(matrix, 'id-R2', 'R7');
    expect(after.requirements.map((row) => row.reference)).toEqual([
      'R1',
      'R7',
    ]);
    expect(after.stories[0].links).toBe('R1, R7');
    const { requirements } = updateRow(matrix, 'id-R2', 'text', 'New');
    expect(requirements.map(({ text }) => text)).toEqual(['x', 'New']);
  });

  test('the same reference again changes nothing', () => {
    const held = [{ reference: 'S9', links: 'R1' }];
    expect(changeReference(matrix, 'id-R1', ' R1 ', held)).toEqual({
      matrix,
      held,
    });
    expect(changeReference(matrix, 'id-R1', 'R9').held).toEqual([]);
  });

  test('rows are found by their ids', () => {
    expect(pickRows(matrix, ['id-S1', 'id-R2'])).toEqual([
      matrix.requirements[1],
      matrix.stories[0],
    ]);
  });
});

describe('At the limits of a paste', () => {
  const paste = (kind, text, matrix = make()) => {
    let count = 0;
    return addSeveral(matrix, kind, text, () => `new-${(count += 1)}`);
  };

  test('each part can be as long as its limit', () => {
    const parts = ['S'.repeat(20), 'x'.repeat(240), 'R'.repeat(240)];
    const { matrix, ids } = paste('story', parts.join('\t'));
    expect(matrix.stories).toEqual([
      { id: 'new-1', reference: parts[0], text: parts[1], links: parts[2] },
    ]);
    expect(ids).toEqual(['new-1']);
    expect(paste('story', `S1\tx\t${'R'.repeat(241)}`).problem).toBe(
      'Line 1: The list of links is 241 characters. The limit is 240. Nothing was added.',
    );
  });

  test('spaces and line breaks in a cell', () => {
    const { matrix } = paste('test', '"REQ\n7"\t  Two words  \t R1 ');
    expect(matrix.tests).toMatchObject([
      { reference: 'REQ 7', text: 'Two words', links: 'R1' },
    ]);
  });

  test('after the highest number there is, each gets a free one', () => {
    const highest = make([`R${'9'.repeat(15)}`, 'R2']);
    const { matrix } = paste('requirement', 'One\nTwo', highest);
    expect(
      matrix.requirements.slice(2).map(({ reference }) => reference),
    ).toEqual(['R1', 'R3']);
  });
});

test('R2. Spaces at the place where a title is cut are left out', () => {
  const { title } = renameMatrix(READY, `${'x'.repeat(79)} y`);
  expect(title).toBe('x'.repeat(79));
});

test('R5. Tests are in the order of their list, however they are linked', () => {
  const matrix = make(
    ['R1'],
    [['S1', to('R1')]],
    [
      ['T1', to('S1')],
      ['T2', to('R1')],
      ['T3', to('S1')],
    ],
  );
  expect(trace(matrix).table[0].tests).toEqual(['T1', 'T2', 'T3']);
});

test('R8. The words fit one gap, and what is left out', () => {
  const words = (matrix) =>
    countLabels(matrix).map((one) => `${one.count} ${one.words}`);
  expect(words(make(['R1', ['R2', { leftOut: 'Later' }]]))).toEqual([
    '2 requirements',
    '0 stories',
    '0 tests',
    '1 left out',
    '1 gap',
  ]);
  expect(words(make())[3]).toBe('0 left out');
});

describe('What is open after an undo', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => createMatrix(id, 'now'));
  const data = { matrices: [a, b, c], selectedId: 'c' };

  test('a matrix that is there does not come back twice', () => {
    expect(restoreMatrix(data, data, 'b')).toBe(data);
  });

  test('what was open before the import, or else the first', () => {
    const opens = (selectedId) =>
      undoImport(data, { ...data, selectedId }, ['c']).selectedId;
    expect(opens('b')).toBe('b');
    expect(opens('gone')).toBe('a');
  });
});

test('R10. Damaged work is not opened', () => {
  const saved = (matrix) =>
    isSavedWork({ matrices: [matrix], selectedId: null });
  expect(saved(READY)).toBe(true);
  expect(saved(null)).toBe(false);
  expect(saved({ ...READY, title: undefined })).toBe(false);
  expect(saved({ ...READY, updatedAt: 5 })).toBe(false);
  expect(saved({ ...READY, stories: [null] })).toBe(false);
  expect(isSavedWork({ matrices: [READY], selectedId: 5 })).toBe(false);
});

describe('Text that is hard to write as Markdown', () => {
  const first = (text) => toMarkdown(make([['R1', { text }]])).split('\n')[2];

  test.each([
    ['  Book  ', 'Book.'],
    ['a # b - c', 'a # b - c.'],
    ['a  *b*', 'a  \\*b\\*.'],
    ['Why? To book', 'Why? To book.'],
    ['Why?', 'Why?'],
  ])('%j is written as %j', (text, words) => {
    expect(first(text)).toBe(`- **Requirement R1.** ${words}`);
  });

  test('the table has a comma between references, and no space for no text', () => {
    const matrix = make(
      [['R1', { text: '' }]],
      [
        ['S1', to('R1')],
        ['S2', to('R1')],
      ],
      [
        ['T1', to('S1')],
        ['T2', to('S2')],
      ],
    );
    expect(matrixCells(matrix)[1]).toEqual([
      'R1',
      'S1, S2',
      'T1, T2',
      'R1 has no text',
    ]);
  });
});
