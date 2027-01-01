import { describe, expect, test } from 'vitest';
import { FUNCTIONS, fits, isIn, known, likelyMeant } from './functions.js';

// The table of R9, one line for each group.
const GROUPS = {
  'Adding and rounding':
    'SUM SUMIF SUMIFS SUMPRODUCT SUBTOTAL AGGREGATE PRODUCT ROUND ROUNDUP ROUNDDOWN MROUND INT TRUNC MOD ABS CEILING FLOOR SQRT POWER RAND RANDBETWEEN',
  'Counting and averages':
    'COUNT COUNTA COUNTBLANK COUNTIF COUNTIFS AVERAGE AVERAGEIF AVERAGEIFS MIN MAX MINIFS MAXIFS MEDIAN LARGE SMALL RANK RANK.EQ STDEV.S PERCENTILE.INC COUNTUNIQUE',
  Choosing: 'IF IFS SWITCH AND OR NOT XOR IFERROR IFNA LET LAMBDA CHOOSE',
  'Looking up':
    'VLOOKUP HLOOKUP XLOOKUP LOOKUP INDEX MATCH XMATCH OFFSET INDIRECT ROW ROWS COLUMN COLUMNS FILTER SORT SORTBY UNIQUE SEQUENCE TRANSPOSE',
  Text: 'LEFT RIGHT MID LEN TRIM CLEAN UPPER LOWER PROPER FIND SEARCH SUBSTITUTE REPLACE CONCATENATE CONCAT TEXTJOIN TEXT VALUE NUMBERVALUE REPT EXACT CHAR TEXTBEFORE TEXTAFTER TEXTSPLIT SPLIT REGEXMATCH REGEXEXTRACT REGEXREPLACE',
  Dates:
    'TODAY NOW DATE DATEVALUE TIME YEAR MONTH DAY HOUR MINUTE WEEKDAY WEEKNUM ISOWEEKNUM EDATE EOMONTH DATEDIF DAYS NETWORKDAYS WORKDAY',
  'Checking a cell': 'ISBLANK ISNUMBER ISTEXT ISERROR ISNA N NA',
  'Google Sheets only': 'ARRAYFORMULA QUERY IMPORTRANGE',
};
const NAMES = Object.values(GROUPS).flatMap((names) => names.split(' '));

// The second table of R9: the functions, the first Excel, Google Sheets.
const VERSIONS = [
  ['AGGREGATE', '2010', false],
  ['RANK.EQ STDEV.S PERCENTILE.INC', '2010', true],
  ['XOR IFNA ISOWEEKNUM DAYS', '2013', true],
  ['NUMBERVALUE', '2013', false],
  ['IFS SWITCH MINIFS MAXIFS TEXTJOIN CONCAT', '2019', true],
  ['XLOOKUP XMATCH FILTER SORT UNIQUE SEQUENCE LET', '2021', true],
  ['SORTBY', '2021', false],
  ['LAMBDA', '2024', true],
  ['TEXTBEFORE TEXTAFTER TEXTSPLIT', '2024', false],
  ['REGEXEXTRACT REGEXREPLACE', '365', true],
  ['REGEXMATCH SPLIT COUNTUNIQUE ARRAYFORMULA QUERY IMPORTRANGE', null, true],
].flatMap(([names, excel, sheets]) =>
  names.split(' ').map((name) => [name, excel, sheets]),
);
const LISTED = VERSIONS.map(([name]) => name);

describe('AC-17: the list of R9', () => {
  test('has every name of the table, and nothing else', () => {
    expect(Object.keys(FUNCTIONS).sort()).toEqual([...NAMES].sort());
  });

  test('has a group of its own for each row of the table', () => {
    const groups = Object.values(GROUPS).map((names) => [
      ...new Set(names.split(' ').map((name) => FUNCTIONS[name].group)),
    ]);
    expect(groups.map((found) => found.length)).toEqual(groups.map(() => 1));
    expect(new Set(groups.flat()).size).toBe(8);
  });

  test.each(NAMES)(
    '%s has named parts for each program that has it',
    (name) => {
      const { excel, sheets, parts } = FUNCTIONS[name];
      expect(parts.excel === null).toBe(excel === null);
      expect(parts.sheets === null).toBe(sheets === false);
      for (const part of [...(parts.excel ?? []), ...(parts.sheets ?? [])]) {
        expect(part.name).toMatch(/\S/);
      }
    },
  );

  test.each(['VLOOKUP', 'vlookup', 'VLookup'])('knows %s', (name) => {
    expect(known(name)).toBe(FUNCTIONS.VLOOKUP);
  });

  test.each(['rank.eq', 'Stdev.S'])('knows %s, with its dot', (name) => {
    expect(known(name)).toBe(FUNCTIONS[name.toUpperCase()]);
  });
});

test.each(['MYTAX', '', 'SUM ME', 'SVERWEIS', 'constructor', '__proto__'])(
  'AC-18: does not know "%s"',
  (name) => {
    expect(known(name)).toBeUndefined();
  },
);

describe('AC-24: which program and version has a function', () => {
  test.each(VERSIONS)('%s came with Excel %s', (name, excel, sheets) => {
    expect(FUNCTIONS[name]).toMatchObject({ excel, sheets });
  });

  test('every other function is in all of them', () => {
    const others = NAMES.filter((name) => !LISTED.includes(name));
    const odd = others.filter(
      (name) => FUNCTIONS[name].excel !== 'all' || !FUNCTIONS[name].sheets,
    );
    expect(odd).toEqual([]);
  });

  // In the order 2016, 2019, 2021, 2024, 365, and then Google Sheets.
  test.each([
    ['SUM', 'yes yes yes yes yes', 'yes'],
    ['AGGREGATE', 'yes yes yes yes yes', 'no'],
    ['IFNA', 'yes yes yes yes yes', 'yes'],
    ['NUMBERVALUE', 'yes yes yes yes yes', 'no'],
    ['TEXTJOIN', 'no yes yes yes yes', 'yes'],
    ['XLOOKUP', 'no no yes yes yes', 'yes'],
    ['SORTBY', 'no no yes yes yes', 'no'],
    ['LAMBDA', 'no no no yes yes', 'yes'],
    ['TEXTSPLIT', 'no no no yes yes', 'no'],
    ['REGEXEXTRACT', 'no no no no yes', 'yes'],
    ['QUERY', 'no no no no no', 'yes'],
  ])('%s', (name, excel, sheets) => {
    const say = (program, version) =>
      isIn(name, program, version) ? 'yes' : 'no';
    const versions = ['2016', '2019', '2021', '2024', '365'];
    expect(versions.map((one) => say('excel', one)).join(' ')).toBe(excel);
    // The version is one of Excel, so it changes nothing here.
    expect(say('sheets', '365')).toBe(sheets);
    expect(say('sheets', '2016')).toBe(sheets);
  });
});

// How many parts a function takes: "2" is two, "2-3" is two or three, "1+" is
// one or more, "3/2" is three and then two more each time. A program that
// doesn't have it is "no". What the makers don't write down is "?".
const COUNTS = [
  ['SUM', '1+', '1+'],
  ['SUMIF', '2-3', '2-3'],
  ['SUMIFS', '3/2', '3/2'],
  ['SUMPRODUCT', '1+', '1+'],
  ['SUBTOTAL', '2+', '2+'],
  ['AGGREGATE', '3+', 'no'],
  ['PRODUCT', '1+', '1+'],
  ['ROUND', '2', '1-2'],
  ['ROUNDUP', '2', '1-2'],
  ['ROUNDDOWN', '2', '1-2'],
  ['MROUND', '2', '2'],
  ['INT', '1', '1'],
  ['TRUNC', '1-2', '1-2'],
  ['MOD', '2', '2'],
  ['ABS', '1', '1'],
  ['CEILING', '2', '1-2'],
  ['FLOOR', '2', '1-2'],
  ['SQRT', '1', '1'],
  ['POWER', '2', '2'],
  ['RAND', '0', '0'],
  ['RANDBETWEEN', '2', '2'],
  ['COUNT', '1+', '1+'],
  ['COUNTA', '1+', '1+'],
  ['COUNTBLANK', '1', '?'],
  ['COUNTIF', '2', '2'],
  ['COUNTIFS', '2/2', '2/2'],
  ['AVERAGE', '1+', '1+'],
  ['AVERAGEIF', '2-3', '2-3'],
  ['AVERAGEIFS', '3/2', '3/2'],
  ['MIN', '1+', '1+'],
  ['MAX', '1+', '1+'],
  ['MINIFS', '3/2', '3/2'],
  ['MAXIFS', '3/2', '3/2'],
  ['MEDIAN', '1+', '1+'],
  ['LARGE', '2', '2'],
  ['SMALL', '2', '2'],
  ['RANK', '2-3', '2-3'],
  ['RANK.EQ', '2-3', '2-3'],
  ['STDEV.S', '1+', '1+'],
  ['PERCENTILE.INC', '2', '2'],
  ['COUNTUNIQUE', 'no', '1+'],
  ['IF', '2-3', '2-3'],
  ['IFS', '2/2', '2/2'],
  ['SWITCH', '3+', '3+'],
  ['AND', '1+', '1+'],
  ['OR', '1+', '1+'],
  ['NOT', '1', '1'],
  ['XOR', '1+', '1+'],
  ['IFERROR', '2', '1-2'],
  ['IFNA', '2', '?'],
  ['LET', '3/2', '3/2'],
  ['LAMBDA', '1+', '?'],
  ['CHOOSE', '2+', '2+'],
  ['VLOOKUP', '3-4', '3-4'],
  ['HLOOKUP', '3-4', '3-4'],
  ['XLOOKUP', '3-6', '3-6'],
  ['LOOKUP', '2-3', '2-3'],
  ['INDEX', '2-4', '1-3'],
  ['MATCH', '2-3', '2-3'],
  ['XMATCH', '2-4', '2-4'],
  ['OFFSET', '3-5', '3-5'],
  ['INDIRECT', '1-2', '1-2'],
  ['ROW', '0-1', '0-1'],
  ['ROWS', '1', '1'],
  ['COLUMN', '0-1', '0-1'],
  ['COLUMNS', '1', '1'],
  ['FILTER', '2-3', '2+'],
  ['SORT', '1-4', '?'],
  ['SORTBY', '?', 'no'],
  ['UNIQUE', '1-3', '1-3'],
  ['SEQUENCE', '1-4', '1-4'],
  ['TRANSPOSE', '1', '1'],
  ['LEFT', '1-2', '1-2'],
  ['RIGHT', '1-2', '1-2'],
  ['MID', '3', '3'],
  ['LEN', '1', '1'],
  ['TRIM', '1', '1'],
  ['CLEAN', '1', '1'],
  ['UPPER', '1', '1'],
  ['LOWER', '1', '1'],
  ['PROPER', '1', '1'],
  ['FIND', '2-3', '2-3'],
  ['SEARCH', '2-3', '2-3'],
  ['SUBSTITUTE', '3-4', '3-4'],
  ['REPLACE', '4', '4'],
  ['CONCATENATE', '1+', '1+'],
  ['CONCAT', '1+', '2'],
  ['TEXTJOIN', '3+', '3+'],
  ['TEXT', '2', '2'],
  ['VALUE', '1', '1'],
  ['NUMBERVALUE', '1-3', 'no'],
  ['REPT', '2', '2'],
  ['EXACT', '2', '2'],
  ['CHAR', '1', '1'],
  ['TEXTBEFORE', '2-6', 'no'],
  ['TEXTAFTER', '2-6', 'no'],
  ['TEXTSPLIT', '2-6', 'no'],
  ['SPLIT', 'no', '2-4'],
  ['REGEXMATCH', 'no', '2'],
  ['REGEXEXTRACT', '2-4', '2'],
  ['REGEXREPLACE', '3-5', '3'],
  ['TODAY', '0', '0'],
  ['NOW', '0', '0'],
  ['DATE', '3', '3'],
  ['DATEVALUE', '1', '1'],
  ['TIME', '3', '3'],
  ['YEAR', '1', '1'],
  ['MONTH', '1', '1'],
  ['DAY', '1', '1'],
  ['HOUR', '1', '1'],
  ['MINUTE', '1', '1'],
  ['WEEKDAY', '1-2', '1-2'],
  ['WEEKNUM', '1-2', '1-2'],
  ['ISOWEEKNUM', '1', '1'],
  ['EDATE', '2', '2'],
  ['EOMONTH', '2', '2'],
  ['DATEDIF', '3', '3'],
  ['DAYS', '2', '2'],
  ['NETWORKDAYS', '2-3', '2-3'],
  ['WORKDAY', '2-3', '2-3'],
  ['ISBLANK', '1', '1'],
  ['ISNUMBER', '1', '1'],
  ['ISTEXT', '1', '1'],
  ['ISERROR', '1', '1'],
  ['ISNA', '1', '1'],
  ['N', '1', '1'],
  ['NA', '0', '0'],
  ['ARRAYFORMULA', 'no', '1'],
  ['QUERY', 'no', '?'],
  ['IMPORTRANGE', 'no', '2'],
];

const MOST = 12;
const upTo = (from, to, step = 1) => {
  const counts = [];
  for (let count = from; count <= to; count += step) counts.push(count);
  return counts;
};
// "1-3" becomes 1, 2 and 3. Everything stops at twelve parts.
const countsOf = (words) => {
  if (words.endsWith('+')) return upTo(parseInt(words, 10), MOST);
  if (words.includes('/')) return upTo(parseInt(words, 10), MOST, 2);
  const [from, to = from] = words.split('-').map(Number);
  return upTo(from, to);
};

describe('AC-17: how many parts each function takes', () => {
  test('the list below has every function', () => {
    expect(COUNTS.map(([name]) => name).sort()).toEqual([...NAMES].sort());
  });

  const cases = COUNTS.flatMap(([name, excel, sheets]) => [
    [name, 'excel', excel],
    [name, 'sheets', sheets],
  ]).filter(([, , words]) => words !== 'no' && words !== '?');

  test.each(cases)('%s in %s takes %s', (name, program, words) => {
    const taken = upTo(0, MOST).filter((count) => fits(name, count, program));
    expect(taken).toEqual(countsOf(words));
  });

  // Only what is sure, for those with "?" above.
  test.each([
    ['COUNTBLANK', 'sheets', [1], [0]],
    ['IFNA', 'sheets', [2], [0, 3]],
    ['LAMBDA', 'sheets', [2, 3], [0]],
    ['SORT', 'sheets', [3, 5], [0]],
    ['SORTBY', 'excel', [2, 3, 5], [0, 1]],
    ['QUERY', 'sheets', [2, 3], [0, 4]],
  ])('%s in %s takes %j and not %j', (name, program, good, bad) => {
    expect(good.filter((count) => !fits(name, count, program))).toEqual([]);
    expect(bad.filter((count) => fits(name, count, program))).toEqual([]);
  });

  test.each(['SUM', 'SUMIFS', 'CHOOSE'])('%s takes 255', (name) => {
    expect(fits(name, 255, 'excel')).toBe(true);
    expect(fits(name, 255, 'sheets')).toBe(true);
  });
});

describe('AC-19: the name that was likely meant', () => {
  test.each([
    ['a letter too few', 'VLOKUP', ['VLOOKUP']],
    ['a letter too many', 'AVERRAGE', ['AVERAGE']],
    ['another letter', 'INDEZ', ['INDEX']],
    ['two letters that changed places', 'FLITER', ['FILTER']],
    ['four letters', 'YAER', ['YEAR']],
    ['small letters', 'vlokup', ['VLOOKUP']],
    ['two that are as close', 'COUNTIFF', ['COUNTIF', 'COUNTIFS']],
    ['two more', 'SUMIFX', ['SUMIF', 'SUMIFS']],
    ['three letters', 'MXA', []],
    ['two letters away', 'AVERAGGG', []],
    ['two changed places twice', 'FLITRE', []],
    ['nothing like it', 'MYTAX', []],
    ['nothing at all', '', []],
  ])('%s: %s', (_, name, meant) => {
    expect([...likelyMeant(name)].sort()).toEqual(meant);
  });
});
