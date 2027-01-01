import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { withCells } from './cells.js';
import { convert } from './convert.js';
import { sheet } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
// What each column of the sheet stands for: its column in "sales", and its kind.
const COLUMNS = {
  A: ['region', 'text'],
  B: ['quantity', 'whole'],
  C: ['price', 'number'],
  D: ['discount', 'number'],
  E: ['ordered', 'date'],
  F: ['delivered', 'date'],
  G: ['paid', 'yesno'],
  H: ['note', 'text'],
  I: ['weight', 'whole'],
  J: ['shipped', 'datetime'],
  K: ['received', 'datetime'],
  L: ['code', 'text'],
};
const second = (column, kind) => ({ table: 'products', column, kind });
const PRODUCTS = {
  'Products!A:A': second('code', 'text'),
  'Products!B:B': second('name', 'text'),
  'Products!C:C': second('weight', 'whole'),
  'The first column of Products!A:C': second('code', 'text'),
  'The second column of Products!A:C': second('name', 'text'),
  'The third column of Products!A:C': second('weight', 'whole'),
};
// Every cell is filled in. cells: { [ref]: what is different for it }.
function itemFor(formula, to, { empties = 'no', from, cells = {} } = {}) {
  const item = withCells({
    ...createItem(sheet, 'c1', NOW),
    from: from ?? 'excel',
    to,
    table: 'sales',
    formula,
  });
  return {
    ...item,
    refs: item.refs.map((row) => {
      const [column, kind] = COLUMNS[row.ref.match(/[A-Z]/)?.[0]] ?? ['', ''];
      return {
        ...row,
        ...{ table: 'sales', column, kind, empties },
        ...PRODUCTS[row.ref],
        ...cells[row.ref],
      };
    }),
  };
}
// A cell that is one value for all rows.
const one = (value) => ({ table: '', column: '', kind: 'value', value });

// The table of R12: the id, the name and the words, without its backticks.
const LINES = [
  [
    'case',
    'Capital letters',
    'Excel and Google Sheets see "north" and "North" as the same, also when they count or look up. UNIQUE and COUNTUNIQUE of Google Sheets may see two. PostgreSQL always sees two. SQL Server and MySQL usually see them as the same, depending on how the database was set up, and MySQL can also see é and e as the same. DAX sees them as the same',
  ],
  [
    'empty',
    'Empty cells',
    "In a sheet an empty cell counts as 0 or as an empty text. In SQL it is NULL, and anything added to it is NULL. In DAX it is BLANK, and a calculation with only BLANKs stays BLANK. The tool wrote COALESCE to get the answer of the sheet. Take it off when an empty value shouldn't count as 0. When an empty text is the whole answer, a sheet shows 0",
  ],
  [
    'zero',
    'Dividing by zero',
    'A sheet shows #DIV/0!, and so does everything that uses it. This gives NULL, or BLANK in DAX. In a longer formula BLANK counts as 0, and an IF goes on, often to its last answer',
  ],
  [
    'decimals',
    'Decimals',
    'A sheet keeps 0.3 as a hair less, so =MOD(0.3,0.1) is 0.1 there. A database can say 0',
  ],
  [
    'badrow',
    'One bad row',
    'A sheet shows an error in that cell. A database stops the whole query',
  ],
  [
    'whole',
    'Whole numbers',
    '5/2 is 2 there with whole numbers, so the tool made the first one a number with decimals',
  ],
  [
    'weekday',
    'The number of a weekday',
    'Each program starts at another day. The result was made to start as in the sheet',
  ],
  [
    'rounding',
    'Rounding',
    '2.5 becomes 3 in all of them, because the tool makes an exact number of it first. That keeps 10 decimals in SQL Server and MySQL',
  ],
  [
    'norows',
    'A total without rows',
    'A sheet gives #DIV/0!. This gives NULL, or BLANK in DAX. A sum or a count gives 0, as in a sheet. In a longer formula an IF then goes on, often to its last answer, and a text or a sum can go on without it, where a sheet shows the error',
  ],
  [
    'norule',
    'No rule fits',
    'A sheet gives #N/A. This gives NULL, or BLANK in DAX. In a longer formula an IF then goes on, often to its last answer, and a text or a sum can go on without it, where a sheet shows the error',
  ],
  [
    'rows',
    'Which rows',
    'A range has the rows that you typed, such as 2 to 500. This takes all rows of the table. ROWS(A2:A500) is 499, also when only 300 are filled in',
  ],
  [
    'signs',
    'Signs with a meaning',
    "In a sheet, a cell to find with *, ? or ~ finds more than itself. Here it doesn't. The tool can't see your cells",
  ],
  [
    'patterns',
    'Patterns',
    'They use two kinds of patterns. Simple ones are the same',
  ],
  [
    'twice',
    'A lookup that finds two',
    'A sheet takes the first one. A JOIN gives two rows, so totals can double. LOOKUPVALUE gives an error when they differ, or your text for "not found" when there is one. The join checker shows how to count them',
  ],
  [
    'nothing',
    'A lookup that finds nothing',
    'A sheet gives #N/A. This gives NULL, or BLANK in DAX. In a longer formula an IF then goes on, often to its last answer, and a text or a sum can go on without it, where a sheet shows the error',
  ],
  [
    'spaces',
    'Spaces at the end',
    '"North " and "North" are the same in SQL Server, and in many MySQL databases. Power BI takes them off when it loads the data',
  ],
  [
    'olddates',
    'Dates before March 1900',
    'Excel thinks that 1900 was a leap year, so older dates are one day apart',
  ],
  [
    'today',
    'Today',
    'A server can be in another time zone. In a calculated column of Power BI it is the day of the last refresh',
  ],
  [
    'filters',
    'Filters in the report',
    "A measure changes with the filters of the report, and a cell in a sheet doesn't. The conditions of this one come on top of those filters. Because it gives 0 and not BLANK, a table in the report can show every name, also those without rows",
  ],
];

const SQL = ['postgresql', 'sqlserver', 'mysql'];
const ALL = [...SQL, 'dax'];
const differsOf = (formula, to, options) => {
  const { problem, refused, missing, differs } = convert(
    itemFor(formula, to, {
      from: to === 'excel' ? 'sheets' : 'excel',
      ...options,
    }),
  );
  expect({ problem, refused, missing }).toEqual({
    problem: null,
    refused: null,
    missing: '',
  });
  return differs;
};
const idsOf = (...given) => differsOf(...given).map(({ id }) => id);

// A row is the id, where it goes, the formulas that show it and those that don't.
const inEach = (rows) =>
  rows.flatMap(([id, targets, shown, hidden]) =>
    targets.flatMap((to) => [
      ...shown.map((formula) => [id, 'shows', to, formula]),
      ...hidden.map((formula) => [id, 'does not show', to, formula]),
    ]),
  );

const LOOKUP = '=VLOOKUP(L2,Products!A:C,2,FALSE)';
const LOOKUPS = [
  LOOKUP,
  '=XLOOKUP(L2,Products!A:A,Products!B:B)',
  '=INDEX(Products!B:B,MATCH(L2,Products!A:A,0))',
];

describe('R12, AC-18: each line shows when it applies, and not when it does not', () => {
  test.each(
    inEach([
      [
        'case',
        ALL,
        ['=IF(A2="North",1,0)', '=COUNTIF(A:A,"North")', LOOKUP],
        ['=B2*C2', '=IF(B2>1,1,0)', '=COUNTIF(B:B,">1")', '=UPPER(A2)'],
      ],
      ['case', ['sqlserver'], [], ['=SUBSTITUTE(A2,"a","b")']],
      [
        'zero',
        ALL,
        ['=B2/C2', '=B2/0', '=MOD(B2,I2)', '=MOD(B2,2)', '=C2/SUM(C:C)'],
        ['=B2/2', '=B2*C2', '=IFERROR(B2/C2,0)', '=SUM(C:C)'],
      ],
      [
        'decimals',
        ALL,
        ['=MOD(C2,D2)', '=INT(C2)'],
        ['=MOD(B2,I2)', '=INT(B2)', '=C2*D2', '=ROUND(C2,1)'],
      ],
      ['badrow', SQL, ['=C2^2'], ['=C2*2', '=ABS(C2)']],
      ['badrow', ['postgresql', 'sqlserver'], ['=SQRT(C2)'], []],
      ['badrow', ['dax'], [], ['=SQRT(C2)', '=C2^2']],
      ['root', ['mysql', 'dax'], ['=SQRT(C2)'], ['=C2^2', '=ABS(C2)']],
      ['root', ['postgresql', 'sqlserver'], [], ['=SQRT(C2)']],
      [
        'whole',
        ['postgresql', 'sqlserver'],
        ['=B2/I2'],
        ['=B2*I2', '=ROUND(C2,1)'],
      ],
      ['whole', ['mysql', 'dax'], [], ['=B2/I2']],
      ['weekday', ALL, ['=WEEKDAY(E2)', '=WEEKDAY(E2,2)'], ['=YEAR(E2)']],
      ['rounding', ALL, ['=ROUND(C2,2)'], ['=INT(C2)', '=C2*2']],
      [
        'norows',
        ALL,
        ['=AVERAGE(C:C)', '=AVERAGEIFS(C:C,A:A,"North")'],
        ['=SUM(C:C)', '=COUNT(C:C)', '=B2*C2'],
      ],
      [
        'norule',
        ALL,
        ['=IFS(B2>1,"a")', '=SWITCH(B2,1,"a")'],
        ['=IFS(B2>1,"a",TRUE,"b")', '=SWITCH(B2,1,"a","b")', '=IF(B2>1,1,0)'],
      ],
      [
        'rows',
        ALL,
        ['=SUM(C2:C500)', '=COUNTIF(A2:A500,"x")', '=ROWS(A2:A500)'],
        ['=B2*C2', LOOKUP],
      ],
      [
        'signs',
        ALL,
        [LOOKUP, LOOKUPS[2]],
        [LOOKUPS[1], '=B2*C2', '=SUM(C2:C500)'],
      ],
      ['twice', ALL, LOOKUPS, ['=B2*C2', '=SUM(C2:C500)']],
      [
        'nothing',
        ALL,
        LOOKUPS,
        [
          '=XLOOKUP(L2,Products!A:A,Products!B:B,"none")',
          '=IFNA(VLOOKUP(L2,Products!A:C,2,FALSE),"none")',
          '=B2*C2',
        ],
      ],
      [
        'spaces',
        ['sqlserver', 'mysql', 'dax'],
        ['=IF(A2="North",1,0)'],
        ['=IF(B2>1,1,0)', '=B2*C2'],
      ],
      ['spaces', ['postgresql'], [], ['=IF(A2="North",1,0)']],
      ['today', ALL, ['=TODAY()-E2'], ['=F2-E2']],
      [
        'filters',
        ['dax'],
        ['=SUM(C:C)', '=SUMIFS(C:C,A:A,"North")'],
        ['=B2*C2', '=C2/SUM(C:C)'],
      ],
      ['filters', SQL, [], ['=SUM(C:C)']],
      [
        'truth',
        ['sqlserver', 'mysql'],
        ['=B2>1', '=ISBLANK(B2)', '=AND(B2>1,C2>1)', '=NOT(B2>1)'],
        ['=IF(B2>1,1,0)', '=B2*C2'],
      ],
      ['truth', ['postgresql', 'dax'], [], ['=B2>1']],
      [
        'moving',
        ALL,
        ['=C2/SUM(C2:C5)', '=VLOOKUP(L2,A2:D500,1,FALSE)'],
        [
          '=C2/SUM(C:C)',
          '=C2/SUM($C$2:$C$5)',
          '=C2/SUM(C$2:C$5)',
          '=SUM(C2:C5)',
          LOOKUP,
        ],
      ],
      ['patterns', ALL, [], ['=IF(A2="North",1,0)']],
      ['olddates', ALL, [], ['=YEAR(E2)', '=E2+30']],
    ]),
  )('%s %s, to %s: %s', (id, shows, to, formula) => {
    const cells = {
      'The first column of A2:D500': { column: 'code', kind: 'text' },
    };
    const ids = idsOf(formula, to, { cells });
    if (shows === 'shows') expect(ids).toContain(id);
    else expect(ids).not.toContain(id);
  });

  test.each(ALL)('empty: only when a cell can be empty, %s', (to) => {
    expect(idsOf('=B2*C2', to, { empties: 'yes' })).toContain('empty');
    expect(idsOf('=B2*C2', to, { empties: '' })).toContain('empty');
    expect(idsOf('=B2*C2', to, { empties: 'no' })).not.toContain('empty');
    const cells = { C2: { empties: 'yes' } };
    expect(idsOf('=B2*C2', to, { cells })).toContain('empty');
  });

  test('zero: dividing by one value that is 0 or not', () => {
    const cells = { $M$1: one('0') };
    expect(idsOf('=B2/$M$1', 'postgresql', { cells })).toContain('zero');
  });
});

describe('R12, AC-18: between Excel and Google Sheets', () => {
  test.each(
    inEach([
      [
        'case',
        ['excel'],
        ['=UNIQUE(A2:A9)', '=COUNTUNIQUE(A2:A9)'],
        ['=IF(A2="North",1,0)', '=COUNTIF(A:A,"North")'],
      ],
      [
        'case',
        ['sheets'],
        ['=UNIQUE(A2:A9)'],
        ['=IF(A2="North",1,0)', '=COUNTIF(A:A,"North")'],
      ],
      ['patterns', ['excel'], ['=REGEXMATCH(A2,"^a")'], ['=UPPER(A2)']],
      ['patterns', ['sheets'], ['=REGEXEXTRACT(A2,"a+")'], ['=UPPER(A2)']],
      ['olddates', ['excel', 'sheets'], ['=DATE(1900,1,31)'], []],
      ['slow', ['excel'], ['=COUNTUNIQUE(A2:A9)'], ['=COUNTUNIQUE(A:A)']],
      [
        'likehidden',
        ['sheets'],
        ['=FILTER(A2:B9,A2:A9="x","none")'],
        ['=FILTER(A2:B9,A2:A9="x")'],
      ],
      ['texts', ['sheets'], ['=TEXTSPLIT(A2,",")'], ['=LEFT(A2,1)']],
      ['texts', ['excel'], ['=SPLIT(A2,",")'], ['=LEFT(A2,1)']],
      ['version', ['excel'], ['=XLOOKUP(A2,B2:B9,C2:C9)'], ['=SUM(A2:A9)']],
      ['version', ['sheets'], [], ['=XLOOKUP(A2,B2:B9,C2:C9)']],
    ]),
  )('%s %s, to %s: %s', (id, shows, to, formula) => {
    const ids = idsOf(formula, to);
    if (shows === 'shows') expect(ids).toContain(id);
    else expect(ids).not.toContain(id);
  });

  test.each(['excel', 'sheets'])('nothing about a database, to %s', (to) => {
    const database = [
      ...['empty', 'zero', 'badrow', 'whole', 'rounding', 'norows', 'norule'],
      ...['rows', 'twice', 'nothing', 'filters', 'truth', 'moving'],
    ];
    const ids = [
      '=ROUND(B2/C2,2)+SQRT(D2)',
      '=AVERAGE(C2:C9)',
      '=IFS(B2>1,"a")',
      '=VLOOKUP(A2,A2:D9,2,FALSE)',
      '=B2>1',
    ].flatMap((formula) => idsOf(formula, to));
    expect(ids.filter((id) => database.includes(id))).toEqual([]);
  });

  test.each(ALL)('nothing about the other sheet, to %s', (to) => {
    const ids = [LOOKUP, '=SUM(C2:C500)', '=UPPER(A2)'].flatMap((formula) =>
      idsOf(formula, to),
    );
    for (const id of ['version', 'signsbetween', 'slow', 'likehidden']) {
      expect(ids).not.toContain(id);
    }
  });
});

describe('R12: what a line says', () => {
  // A formula that shows it, and where that goes.
  const SHOWN = {
    case: ['=IF(A2="North",1,0)', 'mysql'],
    empty: ['=B2*C2', 'mysql'],
    zero: ['=B2/C2', 'mysql'],
    decimals: ['=INT(C2)', 'mysql'],
    badrow: ['=C2^2', 'mysql'],
    whole: ['=B2/C2', 'postgresql'],
    weekday: ['=WEEKDAY(E2)', 'mysql'],
    rounding: ['=ROUND(C2,2)', 'mysql'],
    norows: ['=AVERAGE(C:C)', 'mysql'],
    norule: ['=IFS(B2>1,"a")', 'mysql'],
    rows: ['=SUM(C2:C500)', 'mysql'],
    signs: [LOOKUP, 'mysql'],
    patterns: ['=REGEXMATCH(A2,"a")', 'excel'],
    twice: [LOOKUP, 'mysql'],
    nothing: [LOOKUP, 'mysql'],
    spaces: ['=IF(A2="North",1,0)', 'mysql'],
    olddates: ['=DATE(1900,1,31)', 'sheets'],
    today: ['=TODAY()-E2', 'mysql'],
    filters: ['=SUM(C:C)', 'dax'],
  };
  const lineOf = (id, formula, to, options) =>
    differsOf(formula, to, options).find((line) => line.id === id);

  test.each(LINES)('%s: %s', (id, name, words) => {
    const options = { empties: id === 'empty' ? 'yes' : 'no' };
    const line = lineOf(id, ...SHOWN[id], options);
    expect(line?.name).toBe(name);
    expect(line.words.replaceAll('`', '')).toBe(words);
    expect(line.example.trim()).not.toBe('');
  });

  test('a range that moves along', () => {
    expect(lineOf('moving', '=C2/SUM(C2:C5)', 'postgresql')?.words).toBe(
      'This range moves along when the formula is copied down. The result here takes all rows of the table',
    );
  });

  test.each(['sqlserver', 'mysql'])('TRUE and FALSE, %s', (to) => {
    expect(lineOf('truth', '=B2>1', to)?.words).toBe(
      'This gives 1 for TRUE and 0 for FALSE',
    );
  });
});

describe('R12: the list', () => {
  test('is in the order of the table, and has each line once', () => {
    const formula =
      '=IF(A2="North",ROUND(SQRT(B2/C2)/D2,2),INT(C2)/WEEKDAY(E2))';
    const order = LINES.map(([id]) => id);
    const found = idsOf(formula, 'sqlserver', {
      cells: { C2: { empties: 'yes' } },
    }).filter((id) => order.includes(id));
    expect(found).toEqual([
      ...['case', 'empty', 'zero', 'decimals', 'badrow', 'whole', 'weekday'],
      ...['rounding', 'spaces'],
    ]);
  });

  test.each(ALL)('is empty when no line applies, %s', (to) => {
    expect(differsOf('=B2*C2', to)).toEqual([]);
  });
});
