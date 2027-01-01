import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { convert } from './convert.js';
import { changed, counts, nextStep, sheet, STATUS } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const start = (parts = {}) => ({
  ...createItem(sheet, 'c1', NOW),
  table: 'sales',
  ...parts,
});
// A conversion as the visitor makes it, with every cell a whole number that is never
// empty. Nothing differs for =B2*C2 then.
function filled(formula, to = 'postgresql', parts = {}) {
  const item = changed(start(), { formula, to });
  return {
    ...item,
    refs: item.refs.map((row, index) => ({
      ...row,
      table: 'sales',
      column: `amount_${index + 1}`,
      kind: 'whole',
      empties: 'no',
    })),
    ...parts,
  };
}
const withRow = (item, ref, parts) => ({
  ...item,
  refs: item.refs.map((row) => (row.ref === ref ? { ...row, ...parts } : row)),
});
const wordsOf = (item) =>
  counts(item).map(({ count, words }) => `${count} ${words}`);

describe('the conversion', () => {
  test('R1, R2: the sheet has the names and limits of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'conversions',
      item: 'conversion',
      items: 'conversions',
      untitled: 'Untitled conversion',
      ready: 'Converted',
      fields: {
        formula: { limit: 8192 },
        table: { limit: 80 },
        testedNote: { limit: 200 },
        keep: { limit: 300 },
      },
      tables: {
        refs: {
          limit: 40,
          parts: {
            ref: { limit: 120 },
            table: { limit: 80 },
            column: { limit: 80 },
            value: { limit: 80 },
          },
        },
      },
    });
  });

  test('a new one starts as in "Data"', () => {
    expect(createItem(sheet, 'c1', NOW)).toEqual({
      id: 'c1',
      title: 'Untitled conversion',
      from: 'excel',
      to: '',
      formula: '',
      table: '',
      tested: 'no',
      testedNote: '',
      keep: '',
      refs: [],
      updatedAt: NOW,
    });
  });

  test('R7: only a sheet can be where it comes from', () => {
    const { from, to } = sheet.fields;
    expect(Object.keys(from.choices).sort()).toEqual(['excel', 'sheets']);
    expect(Object.keys(to.choices).sort()).toEqual([
      'dax',
      'excel',
      'mysql',
      'postgresql',
      'sheets',
      'sqlserver',
    ]);
  });

  test('R1: the statuses, in the order of the spec', () => {
    expect(STATUS).toEqual({
      formula: 'Paste a formula',
      to: 'Choose where it goes',
      read: "Find what isn't closed",
      no: "Can't be converted",
      cells: 'Say what each cell is',
      differs: 'Look at what differs',
      tried: 'Try it',
      ready: 'Converted',
    });
    expect(Object.keys(STATUS)).toEqual([
      ...['formula', 'to', 'read', 'no', 'cells', 'differs', 'tried', 'ready'],
    ]);
  });
});

describe('AC-23, R1, R3: the status and the callout', () => {
  const see = (item) => {
    const step = nextStep(item);
    expect(step.goTo).toBeTruthy();
    return [sheet.status(item), step.message, step.action];
  };

  test.each([
    ['a new one', start()],
    ['only spaces', start({ formula: ' \n ', to: 'mysql' })],
  ])('no formula: %s', (_, item) => {
    expect(see(item)).toEqual([
      'Paste a formula',
      'Paste the formula you want to take somewhere else.',
      'Go to "Formula"',
    ]);
  });

  test.each([
    ['a good formula', '=B2*C2'],
    ['one that is not closed', '=SUM(B2'],
    ['one that is refused', '=OFFSET(B2,1,0)'],
  ])('it is not chosen where it goes: %s', (_, formula) => {
    expect(see(start({ formula }))).toEqual([
      'Choose where it goes',
      'Where do you want to use it?',
      'Go to "To"',
    ]);
  });

  test.each(['sheets', 'postgresql', 'dax'])(
    'AC-7: it can not be read, to %s',
    (to) => {
      const [status, message, action] = see(
        changed(start(), { formula: '=OFFSET(B2,1+(3,0', to }),
      );
      expect(status).toBe("Find what isn't closed");
      expect(message).toMatch(/^The parenthesis at character \d+ is never/);
      expect(action).toBe('Show it');
    },
  );

  test('AC-7: the place that is named', () => {
    const item = changed(start(), { formula: '=ROUND(SUM(B2,1', to: 'mysql' });
    // =ROUND( has 7 characters, and SUM( ends at 11.
    expect(nextStep(item).message).toMatch(
      /^The parenthesis at character 11 is never closed/,
    );
  });

  test("it can't be converted, also without the columns", () => {
    expect(
      see(changed(start(), { formula: '=OFFSET(B2,1,0)', to: 'postgresql' })),
    ).toEqual([
      "Can't be converted",
      'OFFSET is about the place of a cell. A table in a database has no places, so there is no equal.',
      'Show it',
    ]);
  });

  test('a refusal names its part', () => {
    const [status, message, action] = see(filled('=MEDIAN(B2:B9)', 'dax'));
    expect(status).toBe("Can't be converted");
    expect(message).toContain('MEDIAN');
    expect(action).toBe('Show it');
  });

  test.each(['postgresql', 'sqlserver', 'mysql', 'dax'])(
    'a cell has no column, to %s',
    (to) => {
      const item = changed(start(), { formula: '=SUM(B2:B500)', to });
      expect(see(item)).toEqual([
        'Say what each cell is',
        'Which column is B2:B500?',
        'Go to B2:B500',
      ]);
      expect(convert(item)).toMatchObject({
        missing: 'B2:B500',
        text: '',
        result: '',
      });
    },
  );

  test.each([
    ['no column', { column: '' }],
    ['a column of only spaces', { column: '  ' }],
    ['no kind', { kind: '' }],
  ])('the second cell has %s', (_, parts) => {
    const item = withRow(filled('=B2*C2'), 'C2', parts);
    expect(sheet.status(item)).toBe('Say what each cell is');
    expect(nextStep(item).action).toBe('Go to C2');
    expect(convert(item)).toMatchObject({ missing: 'C2', text: '' });
  });

  test('the first one that misses something is named', () => {
    const item = changed(start(), { formula: '=C2*B2', to: 'mysql' });
    expect(nextStep(item).message).toBe('Which column is C2?');
    expect(convert(item).missing).toBe('C2');
  });

  test('one value that is not filled in', () => {
    const item = filled('=B2*$F$2');
    const value = { table: '', column: '', kind: 'value', value: '' };
    const open = withRow(item, '$F$2', value);
    expect(sheet.status(open)).toBe('Say what each cell is');
    expect(nextStep(open).action).toBe('Go to $F$2');
    expect(convert(open).missing).toBe('$F$2');
    const given = withRow(item, '$F$2', { ...value, value: '0' });
    expect(sheet.status(given)).toBe('Try it');
  });

  test('whether it can be empty is no reason to wait', () => {
    const item = withRow(filled('=B2*C2'), 'C2', { empties: '' });
    expect(convert(item).missing).toBe('');
    expect(sheet.status(item)).toBe('Look at what differs');
  });

  test('between the two sheets no cell is asked for', () => {
    const item = changed(start(), { formula: '=SUM(B2:B9)', to: 'sheets' });
    expect(convert(item)).toMatchObject({ missing: '', text: '=SUM(B2:B9)' });
    expect(['Look at what differs', 'Try it']).toContain(sheet.status(item));
  });

  test.each(['', '   '])('AC-21: differences wait for a reason: %j', (keep) => {
    const [status, message, action] = see(
      filled('=B2/C2', 'postgresql', { keep, tested: 'yes' }),
    );
    expect(status).toBe('Look at what differs');
    expect(message).toMatch(/ Read what differs before you use it\.$/);
    expect(action).toBe('Go to "What differs"');
  });

  test('R3: dividing two whole numbers', () => {
    expect(nextStep(filled('=B2/2', 'postgresql')).message).toBe(
      'The result keeps the decimals when it divides whole numbers. Read what differs before you use it.',
    );
  });

  test.each([
    ['nothing differs', filled('=B2*C2')],
    [
      'AC-21: with a reason',
      filled('=B2/C2', 'postgresql', { keep: 'C is never 0' }),
    ],
    [
      'a note, but no check mark',
      filled('=B2*C2', 'dax', { testedNote: 'On ten rows' }),
    ],
  ])('it was not tried: %s', (_, item) => {
    expect(see(item)).toEqual([
      'Try it',
      'Run it on a few rows where you know the answer, and check "I tried it".',
      'Go to "I tried it"',
    ]);
  });
});

describe('AC-24: everything that is needed', () => {
  test.each([
    ['nothing differs', filled('=B2*C2', 'postgresql', { tested: 'yes' })],
    ['to DAX', filled('=B2*C2', 'dax', { tested: 'yes' })],
    [
      'with a reason',
      filled('=B2/C2', 'sqlserver', { tested: 'yes', keep: 'It is fine' }),
    ],
    [
      'between the two sheets',
      changed(start(), { formula: '=SUM(B2:B9)', to: 'sheets' }),
    ],
  ])('%s', (_, item) => {
    const ready = { ...item, tested: 'yes', keep: item.keep || 'Fine' };
    expect(sheet.status(ready)).toBe('Converted');
    expect(nextStep(ready)).toBeNull();
  });

  test('without a difference, no reason is needed', () => {
    const item = filled('=B2*C2', 'postgresql', { tested: 'yes', keep: '' });
    expect(sheet.status(item)).toBe('Converted');
    expect(nextStep(item)).toBeNull();
  });
});

describe('R4: the counts', () => {
  test('two of three columns, and no differences', () => {
    const item = withRow(filled('=B2*C2*D2'), 'D2', { column: '' });
    expect(wordsOf(item)[0]).toBe('2 of 3 columns named');
    expect(wordsOf(filled('=B2*C2'))).toEqual([
      '2 of 2 columns named',
      '0 differences',
    ]);
  });

  test('zero of them', () => {
    const item = changed(start(), { formula: '=B2*C2', to: 'mysql' });
    expect(wordsOf(item)[0]).toBe('0 of 2 columns named');
  });

  test('as many differences as there are lines', () => {
    const item = filled('=B2/C2', 'postgresql');
    // Dividing by zero, and whole numbers.
    expect(convert(item).differs.map(({ id }) => id)).toEqual([
      'zero',
      'whole',
    ]);
    expect(wordsOf(item)[1]).toBe('2 differences');
  });

  test('a reason does not make them fewer', () => {
    const item = filled('=B2/C2', 'postgresql', { keep: 'Fine' });
    expect(wordsOf(item)[1]).toBe('2 differences');
  });

  test('between the two sheets only the differences', () => {
    const item = changed(start(), { formula: '=SUM(B2:B9)', to: 'sheets' });
    const found = wordsOf(item);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/^\d+ differences?$/);
  });
});

describe('AC-17, R13: "I tried it" is cleared by a change', () => {
  const tried = () =>
    filled('=B2*C2', 'postgresql', {
      tested: 'yes',
      testedNote: 'On the rows of March',
    });
  const CLEARED = { tested: 'no', testedNote: '' };

  test.each([
    ['the formula', { formula: '=B2*C2*2' }],
    ['where it goes', { to: 'mysql' }],
    ['where it goes, to a sheet', { to: 'sheets' }],
  ])('%s', (_, parts) => {
    expect(changed(tried(), parts)).toMatchObject({ ...parts, ...CLEARED });
  });

  test.each([
    ['column', { column: 'price' }],
    ['table', { table: 'orders' }],
    ['kind', { kind: 'number' }],
    ['answer about empty cells', { empties: 'yes' }],
    ['value', { kind: 'value', value: '5' }],
  ])('the %s of a cell', (_, parts) => {
    const item = tried();
    const { refs } = withRow(item, 'C2', parts);
    const next = changed(item, { refs });
    expect(next).toMatchObject(CLEARED);
    expect(next.refs).toEqual(refs);
  });

  test('the same formula again is no change', () => {
    const item = tried();
    expect(changed(item, { formula: '=B2*C2' })).toMatchObject({
      tested: 'yes',
      testedNote: 'On the rows of March',
    });
  });

  test('the item it gets stays as it is', () => {
    const item = tried();
    const before = structuredClone(item);
    changed(item, { formula: '=D2', to: 'dax' });
    expect(item).toEqual(before);
  });
});

describe('R7, R8: the cells after a change', () => {
  test('a formula that is pasted brings its cells', () => {
    const { refs } = changed(start({ to: 'mysql' }), { formula: '=B2*C2' });
    expect(refs.map(({ ref }) => ref)).toEqual(['B2', 'C2']);
  });

  test('so does choosing where it goes', () => {
    const { refs } = changed(start({ formula: '=B2*C2' }), { to: 'dax' });
    expect(refs.map(({ ref }) => ref)).toEqual(['B2', 'C2']);
  });

  test('another formula keeps the columns of the cells that are still in it', () => {
    const item = filled('=B2*C2');
    const { refs } = changed(item, { formula: '=C2+D2' });
    expect(refs.map(({ ref }) => ref)).toEqual(['C2', 'D2']);
    expect(refs[0]).toEqual(item.refs[1]);
    expect(refs[1].column).toBe('');
  });

  test('changing where it goes keeps the columns', () => {
    const item = filled('=B2*C2');
    for (const to of ['sqlserver', 'mysql', 'dax']) {
      expect(changed(item, { to }).refs).toEqual(item.refs);
    }
  });

  test('they are still there after a while to a sheet', () => {
    const item = filled('=B2*C2');
    const away = changed(item, { to: 'sheets' });
    expect(changed(away, { to: 'mysql' }).refs).toEqual(item.refs);
  });
});
