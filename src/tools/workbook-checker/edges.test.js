// What doesn't fit in said.txt: the bytes of a zip, opening a file step by step, and long
// lists.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { makeWorkbook } from '../../../scripts/office/workbook.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { toZip } from '../../lib/zip.js';
import { openWorkbook, PROBLEMS } from './book.js';
import { findIn } from './find.js';
import {
  countsOf,
  firstIn,
  groupsOf,
  inOrder,
  isAnswered,
  nextIn,
  shownOf,
} from './groups.js';
import { sheet as shape } from './logic.js';
import {
  keepFound,
  keepStopped,
  lookInto,
  useFound,
  useStopped,
} from './opened.js';
import { bookFrom } from './testBook.js';
import { partsIn, unpacker } from './unzip.js';
import { looksLikeAnother, withFile, withNewer } from './versions.js';

// The hooks are asked once, without a page around them.
vi.mock('react', async (original) => ({
  ...(await original()),
  useSyncExternalStore: (_, get) => get(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const DAY = new Date('2027-03-04T12:00:00.000Z');
const NOW = DAY.toISOString();
const textOf = (bytes) => new TextDecoder().decode(bytes);
const EMPTY = { sheet: 'A', place: '', count: '', detail: '', value: '' };
const findingOf = (id, parts) =>
  newRow(shape, 'findings', id, { ...EMPTY, kind: 'error', ...parts });

describe('the list at the end of a zip', () => {
  const END = 22;
  // The first part is "a" with "one" in it, and its line in the list is 47 bytes long.
  const zip = () =>
    toZip(
      [
        { path: 'a', text: 'one' },
        { path: 'b', text: 'three' },
      ],
      DAY,
    );
  const firstLine = (bytes) => bytes.length - END - 2 * 47;
  const changed = (change) => {
    const bytes = zip();
    change(new DataView(bytes.buffer), firstLine(bytes), bytes);
    return bytes;
  };
  const read = async (bytes, name = 'a', most = 1000) => {
    const { parts } = partsIn(bytes);
    return textOf(await unpacker(bytes, { most }).read(parts.get(name)));
  };
  const problem = (reading) =>
    reading.then(
      () => 'none',
      (error) => error.problem,
    );

  test('what it says about each part', () => {
    expect([...partsIn(zip()).parts.values()]).toEqual([
      { name: 'a', size: 3, packed: 3, offset: 0, method: 0, isLocked: false },
      { name: 'b', size: 5, packed: 5, offset: 34, method: 0, isLocked: false },
    ]);
  });

  test('a remark behind it, of up to 65,535 bytes', async () => {
    const withRemark = (length) => {
      const all = new Uint8Array(zip().length + length);
      all.set(zip());
      return all;
    };
    expect(await read(withRemark(1))).toBe('one');
    expect(await read(withRemark(65535), 'b')).toBe('three');
    expect(partsIn(withRemark(65537))).toEqual({ problem: 'damaged' });
  });

  test('a zip that starts later in the same bytes', async () => {
    const bytes = new Uint8Array(zip().length + 7);
    bytes.set(zip(), 7);
    expect(await read(bytes.subarray(7), 'b')).toBe('three');
  });

  test('sizes that are in a part of their own, as in a large zip', async () => {
    const parts = [
      [0xffffffff, 0xffffffff, 0xffffffff],
      [3, 0xffffffff, 0xffffffff],
      [3, 3, 0xffffffff],
    ];
    for (const [size, packed, offset] of parts) {
      const plain = zip();
      const at = firstLine(plain);
      const large = [
        [size, 3],
        [packed, 3],
        [offset, 0],
      ].filter(([says]) => says === 0xffffffff);
      // Another extra field comes first, and has to be stepped over.
      const extra = new Uint8Array(6 + 4 + large.length * 8);
      const view = new DataView(extra.buffer);
      view.setUint16(0, 0x5455, true);
      view.setUint16(2, 2, true);
      view.setUint16(6, 1, true);
      view.setUint16(8, large.length * 8, true);
      large.forEach(([, real], index) =>
        view.setBigUint64(10 + index * 8, BigInt(real), true),
      );
      const bytes = new Uint8Array(plain.length + extra.length);
      bytes.set(plain.subarray(0, at + 47));
      bytes.set(extra, at + 47);
      bytes.set(plain.subarray(at + 47), at + 47 + extra.length);
      const own = new DataView(bytes.buffer);
      own.setUint16(at + 30, extra.length, true);
      own.setUint32(at + 24, size, true);
      own.setUint32(at + 20, packed, true);
      own.setUint32(at + 42, offset, true);
      expect(await read(bytes)).toBe('one');
      expect(await read(bytes, 'b')).toBe('three');
      expect(partsIn(bytes).parts.get('a')).toMatchObject({
        size: 3,
        packed: 3,
        offset: 0,
      });
    }
  });

  test('a remark at a part', async () => {
    const plain = zip();
    const at = firstLine(plain);
    const bytes = new Uint8Array(plain.length + 5);
    bytes.set(plain.subarray(0, at + 47));
    bytes.set(plain.subarray(at + 47), at + 52);
    new DataView(bytes.buffer).setUint16(at + 32, 5, true);
    expect(await read(bytes, 'b')).toBe('three');
  });

  test.each([
    ['a line that is no line', (view, at) => view.setUint32(at, 1, true)],
    [
      'a list that starts outside the file',
      (view, at, { length }) => view.setUint32(length - 6, length, true),
    ],
    [
      'more parts than there are lines',
      (view, at, { length }) => view.setUint16(length - 12, 3, true),
    ],
  ])('%s is damaged', (_, change) => {
    expect(partsIn(changed(change))).toEqual({ problem: 'damaged' });
  });

  test.each([
    [
      'a part with a password',
      (view, at) => view.setUint16(at + 8, 0x0801, true),
      'damaged',
    ],
    [
      'a way of packing that nobody uses',
      (view, at) => view.setUint16(at + 10, 9, true),
      'damaged',
    ],
    [
      'a part that is somewhere else',
      (view, at) => view.setUint32(at + 42, 1, true),
      'damaged',
    ],
    [
      'a part that goes on after the end',
      (view, at) => view.setUint32(at + 20, 100000, true),
      'damaged',
    ],
    [
      'a part that says it is too large',
      (view, at) => view.setUint32(at + 24, 1001, true),
      'large',
    ],
    ['nothing wrong', () => {}, 'none'],
  ])('%s', async (_, change, words) => {
    expect(await problem(read(changed(change)))).toBe(words);
  });

  test('a part that is not packed and is larger than the list says', async () => {
    const bytes = changed((view, at) => view.setUint32(at + 24, 0, true));
    expect(await problem(read(bytes, 'a', 3))).toBe('none');
    expect(await problem(read(bytes, 'a', 2))).toBe('large');
  });

  test('of two parts with one name the first counts, and one with .. never', () => {
    const { parts } = partsIn(
      toZip(
        [
          { path: 'a', text: 'one' },
          { path: 'a', text: 'three' },
          { path: 'x/../a', text: 'no' },
          { path: '..', text: 'no' },
          { path: 'x..y', text: 'yes' },
          { path: '//b\\c', text: 'yes' },
        ],
        DAY,
      ),
    );
    expect([...parts].map(([name, { size }]) => [name, size])).toEqual([
      ['a', 3],
      ['x..y', 3],
      ['b/c', 3],
    ]);
  });
});

describe('lookInto: a file that was chosen', () => {
  const FILE = makeWorkbook([
    {
      name: 'Prices',
      cells: { A1: 5, B1: { formula: '=A1*1.07', old: true } },
    },
  ]);
  const always = () => true;

  test('what is in it and what was found', async () => {
    const { book, found } = await lookInto(
      { status: 'ok', name: 'a.xlsx', bytes: FILE },
      always,
    );
    expect(book.sheets.map(({ name }) => name)).toEqual(['Prices']);
    expect(found.findings.map(({ kind, place }) => [kind, place])).toEqual([
      ['fixed', 'B1'],
    ]);
  });

  test.each([
    [{ status: 'large' }, PROBLEMS.file],
    [{ status: 'failed' }, PROBLEMS.damaged],
    [
      { status: 'ok', name: 'a.csv', bytes: new TextEncoder().encode('a,b') },
      PROBLEMS.csv,
    ],
  ])('a file that cannot be read', async (file, problem) => {
    expect(await lookInto(file, always)).toEqual({ problem });
  });

  test('AC-10: stopped while it reads, and while it looks', async () => {
    const file = { status: 'ok', name: 'a.xlsx', bytes: FILE };
    expect(await lookInto(file, () => false)).toBeNull();
    // Wanted until the whole file was read, whatever number of turns that takes.
    let turns = 0;
    await openWorkbook(FILE, {
      isWanted: () => {
        turns += 1;
        return true;
      },
    });
    let left = turns;
    const isWanted = () => {
      left -= 1;
      return left >= 0;
    };
    vi.spyOn(performance, 'now').mockReturnValue(0);
    expect(await lookInto(file, isWanted)).toBeNull();
  });
});

test('while it reads, it says how many cells it has', async () => {
  const cells = Object.fromEntries(
    Array.from({ length: 300 }, (_, at) => [`A${at + 1}`, at]),
  );
  // Every turn is taken when each look at the clock is much later.
  let time = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => (time += 100));
  const counts = [];
  const { book } = await openWorkbook(makeWorkbook([{ name: 'A', cells }]), {
    onTurn: (count) => counts.push(count),
  });
  expect(book.sheets[0].size).toBe(300);
  expect(counts.length).toBeGreaterThan(0);
  expect(counts.every((count) => count > 0 && count <= 300)).toBe(true);
});

test('values that are kept are those of the newer version', () => {
  const opened = (value) => {
    const book = bookFrom({ A: { B1: { formula: '=A1*3', value } } });
    return { book, found: findIn(book), file: 'a.xlsx', size: 10, now: NOW };
  };
  const start = { ...createItem(shape, 'w1', NOW), values: 'yes' };
  const item = withFile(start, opened(6));
  expect(item.findings[0].value).toBe('6');
  expect(withNewer(item, opened(9)).findings[0].value).toBe('9');
});

test('a workbook that came in without names of sheets is like any other', () => {
  const book = bookFrom({ A: {} });
  const item = createItem(shape, 'w1', NOW);
  expect(looksLikeAnother(item, book)).toBe(false);
  const findings = [findingOf('1', { sheet: 'B' })];
  expect(looksLikeAnother({ ...item, findings }, book)).toBe(true);
});

describe('what the page remembers of a file', () => {
  const item = {
    ...createItem(shape, 'kept', NOW),
    file: 'a.xlsx',
    size: '9 KB',
    ends: '4 2',
    formulaCount: '3',
  };

  test('what was found stays with the file that it is from', () => {
    keepFound(item, { findings: [] });
    expect(useFound(item)).toEqual({ findings: [] });
  });

  test.each([
    { file: 'b.xlsx' },
    { size: '8 KB' },
    { ends: '5 2' },
    { formulaCount: '4' },
    { id: 'other' },
  ])('and not with another one: %j', (other) => {
    keepFound(item, { findings: [] });
    expect(useFound({ ...item, ...other })).toBeUndefined();
  });

  test('that the reading stopped', () => {
    expect(useStopped(item)).toBe(false);
    keepStopped(item.id, true);
    expect(useStopped(item)).toBe(true);
    keepStopped(item.id, false);
    expect(useStopped(item)).toBe(false);
  });
});

describe('the findings as the page lists them', () => {
  const ALL = [
    findingOf('1', { kind: 'manual', sheet: '' }),
    findingOf('2', { kind: 'error', answer: 'fine', why: 'Known' }),
    findingOf('3', { kind: 'typed', answer: 'fine', why: ' ' }),
    findingOf('4', { kind: 'error', gone: 'new' }),
    findingOf('5', { kind: 'error', sheet: 'B', answer: 'fix' }),
    findingOf('6', { kind: 'typed', gone: 'new' }),
    findingOf('7', { kind: 'typed', gone: 'lost' }),
    findingOf('8', { kind: 'text', gone: 'gone' }),
  ];
  const ids = (all) => all.map(({ id }) => id).join('');
  const NONE = { kind: '', sheet: '' };

  test('the new ones first, and then by kind', () => {
    expect(
      groupsOf(ALL, NONE).map(({ id, kind, isNew, findings }) => [
        id,
        kind,
        isNew,
        ids(findings),
      ]),
    ).toEqual([
      ['new typed', 'typed', true, '6'],
      ['new error', 'error', true, '4'],
      ['typed', 'typed', false, '37'],
      ['error', 'error', false, '25'],
      ['text', 'text', false, '8'],
      ['manual', 'manual', false, '1'],
    ]);
    expect(ids(inOrder(ALL, NONE))).toBe('64372581');
  });

  test('only of one kind or one sheet', () => {
    expect(ids(inOrder(ALL, { kind: 'error', sheet: '' }))).toBe('425');
    expect(ids(inOrder(ALL, { kind: '', sheet: 'B' }))).toBe('5');
    expect(ids(inOrder(ALL, { kind: 'typed', sheet: 'B' }))).toBe('');
  });

  test('those that are gone are apart', () => {
    expect(ids(shownOf({ findings: ALL }))).toBe('1234567');
  });

  test('an answer is there with a reason, or when it has to be fixed', () => {
    expect(ids(ALL.filter(isAnswered))).toBe('25');
  });

  test('the one to open first', () => {
    expect(firstIn(ALL).id).toBe('1');
    expect(firstIn(ALL.slice(1, 3)).id).toBe('3');
    expect(firstIn(ALL.slice(1, 2)).id).toBe('2');
    expect(firstIn([])).toBeUndefined();
  });

  test('the next one without an answer, and then from the top', () => {
    expect(nextIn(ALL, '1').id).toBe('4');
    expect(nextIn(ALL, '4').id).toBe('6');
    expect(nextIn(ALL, '7').id).toBe('1');
    expect(nextIn(ALL, 'none').id).toBe('1');
    expect(nextIn(ALL, '1', ({ id }) => id === '4').id).toBe('6');
    expect(nextIn(ALL.slice(0, 1), '1')).toBeUndefined();
  });

  test('how many are new, gone and not found again', () => {
    expect(countsOf({ findings: ALL })).toBe(
      'Since the version before: 2 new, 1 gone and 1 not found again.',
    );
    expect(countsOf({ findings: ALL.slice(0, 3) })).toBeNull();
    expect(countsOf({ findings: ALL.slice(7) })).toBe(
      'Since the version before: 0 new and 1 gone.',
    );
  });
});

describe('long lists', () => {
  // Cells apart from each other, each with a finding of its own.
  const apart = (count, make, column = 'B') =>
    Object.fromEntries(
      Array.from({ length: count }, (_, at) => [
        `${column}${at * 2 + 1}`,
        make(at),
      ]),
    );
  const fixed = (at) => `=A1*3.${at + 1001}`;
  const kinds = ({ findings }) => {
    const all = {};
    for (const { kind } of findings) all[kind] = (all[kind] ?? 0) + 1;
    return all;
  };

  test('60 of a kind are kept, in the order of the sheets', () => {
    const exact = findIn(bookFrom({ A: apart(60, fixed) }));
    expect([kinds(exact), exact.more]).toEqual([{ fixed: 60 }, {}]);
    const { findings, more } = findIn(
      bookFrom({ A: apart(40, fixed), B: apart(70, fixed) }),
    );
    expect(findings.filter(({ sheet }) => sheet === 'A')).toHaveLength(40);
    expect(findings.filter(({ sheet }) => sheet === 'B')).toHaveLength(20);
    expect(findings.at(-1).place).toBe('B39');
    expect(more).toEqual({ fixed: 50 });
  });

  test('300 of all kinds are kept', () => {
    const rows = Array.from({ length: 70 }, (_, at) => [
      at * 2 + 1,
      at * 2 + 1,
    ]);
    const sheets = Object.fromEntries(
      Array.from({ length: 65 }, (_, at) => [`S${at}`, { A1: 'a' }]),
    );
    const found = findIn(
      bookFrom(
        {
          ...sheets,
          A: {
            ...apart(70, () => ({ error: '#N/A' })),
            ...apart(70, () => '=C1*3', 'D'),
            ...apart(70, () => '=[A.xlsx]A!A1', 'F'),
            ...apart(70, () => '=TODAY()', 'H'),
          },
        },
        {
          isManual: true,
          hasMacros: true,
          sheets: {
            ...Object.fromEntries(
              Object.keys(sheets).map((name) => [name, { state: 'hidden' }]),
            ),
            A: { hiddenRows: rows },
          },
        },
      ),
    );
    expect(kinds(found)).toEqual({
      error: 60,
      fixed: 60,
      link: 60,
      sheet: 60,
      rows: 60,
    });
    expect(found.more).toEqual({
      error: 10,
      fixed: 10,
      link: 10,
      sheet: 5,
      rows: 10,
      volatile: 70,
      macros: 1,
      manual: 1,
    });
  });

  const opened = (sheets, more) => {
    const book = bookFrom(sheets, more);
    return { book, found: findIn(book), file: 'a.xlsx', size: 10, now: NOW };
  };
  test('after a newer version the new ones go before those that are gone', () => {
    const start = createItem(shape, 'w1', NOW);
    const item = withFile(start, opened({ A: apart(60, fixed) }));
    const old = [
      ...item.findings.map((one) => ({ ...one, answer: 'fix' })),
      ...Array.from({ length: 220 }, (_, at) =>
        findingOf(`gone${at}`, { place: `Z${at + 1}`, gone: 'gone' }),
      ),
      findingOf('open', { sheet: 'Other', place: 'A1' }),
    ];
    const now = withNewer(
      { ...item, findings: old },
      opened({
        A: {
          ...apart(60, fixed),
          ...apart(30, () => ({ error: '#N/A' }), 'E'),
        },
      }),
    );
    expect(now.findings).toHaveLength(300);
    const count = (gone) =>
      now.findings.filter((one) => one.gone === gone).length;
    expect([count('new'), count(''), count('lost'), count('gone')]).toEqual([
      30, 60, 1, 209,
    ]);
    expect(now.findings.slice(0, 30).every(({ gone }) => gone === 'new')).toBe(
      true,
    );
    expect(now.more).toBe('');
  });

  test('new ones that do not fit are counted', () => {
    const start = createItem(shape, 'w1', NOW);
    const item = {
      ...withFile(start, opened({ A: { A1: 5 } })),
      findings: Array.from({ length: 280 }, (_, at) =>
        findingOf(`f${at}`, { place: `Z${at + 1}`, sheet: 'B', answer: 'fix' }),
      ),
    };
    const now = withNewer(item, opened({ A: apart(65, fixed) }));
    expect(now.findings).toHaveLength(300);
    expect(now.findings.filter(({ gone }) => gone === 'new')).toHaveLength(20);
    expect(now.more).toBe('fixed 45');
  });
});
