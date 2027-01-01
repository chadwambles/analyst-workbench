// What is refused, and in which words. R9 to R11 in specs/formula-converter.md.
const SIZE = 40;

export class Refusal extends Error {
  constructor(from, to, why) {
    super(why);
    this.place = { from, to, why };
  }
}

// name: only the name of the function is marked, and not all of it.
export function refuse(node, why, { name = false } = {}) {
  const to = name ? node.from + (node.written ?? node.name).length : node.to;
  throw new Refusal(node.from, to, why);
}

const oneOf = { number: 0, text: 1, date: 2, yesno: 3 };
const CALLED = {
  number: 'a number',
  text: 'a text',
  date: 'a date',
  yesno: 'a yes or no',
};
const groupOf = (kind) =>
  ({ whole: 'number', datetime: 'date', condition: 'yesno' })[kind] ?? kind;
export const twoKinds = (...kinds) => {
  const [one, two] = kinds
    .map(groupOf)
    .sort((a, b) => oneOf[a] - oneOf[b])
    .map((kind) => CALLED[kind]);
  return `One of these is ${one} and the other is ${two}. Which one should it be?`;
};

export const WHY = {
  place:
    'It is about the place of a cell. A table in a database has no places.',
  near: 'It takes the nearest value below or above. In a database that is a join on a range, and you have to choose what to do with ties.',
  list: 'It gives more than one value. In a database that is a query of its own.',
  search:
    'A database has no first or last row, and reads no signs with a meaning.',
  noEqual: 'There is no equal that gives the same answer.',
  layout:
    'Each program has its own codes for how a number or a date looks. Do that where it is shown.',
  hides:
    'It hides every error, and a database stops at an error. Which one do you expect?',
  unseen: "The tool can't see what it stands for.",
  above:
    'This looks at the row above. A table has no row above, unless you say in which order. The window function builder does that.',
  running: 'This is a running total. The window function builder does that.',
  halfFixed:
    'Only one end of this range has a $, so it is another range in each row. Put a $ in front of both rows.',
  otherwise: 'What should show otherwise? A sheet says FALSE.',
  onlyNumbers: 'These only take numbers, so this is 0 or an error in a sheet.',
  emptyDate: 'An empty date counts as 0 in a sheet. What should it be?',
  joined:
    'A sheet writes 46450 for a date, and a database writes a number with decimals, a date or a yes or no in its own way. Put texts and whole numbers together.',
  joinedWhole:
    'A database can write this whole number with decimals behind it, such as 5.0. Put texts and columns with whole numbers together.',
  times:
    'A sheet gives 1.5 days between two dates with a time, and a database whole ones. Leave the time out of both first.',
  wholeDays:
    'A date can go up or down by a whole number of days. This is something else.',
  dates: 'Dates can be compared or taken from each other, and no more.',
  typedLookup:
    'It looks up one typed value. In a database that is a query of its own, with the value behind WHERE.',
  lookupAndTotal:
    'This has a lookup and a total in one formula. When the lookup finds two rows, the total counts them twice. Take them one at a time.',
  twoTables:
    'These are in two tables. A database has to know which rows belong together. Look one of them up with XLOOKUP, or take them one at a time.',
  bothOnly:
    'For each row, only SUM, AVERAGE, COUNT, COUNTA, MIN and MAX of a column, without conditions, have an equal here.',
  rowCondition:
    'The condition comes from the row. That has an equal only when the cell and the range are the same column, and it is never empty.',
  sizes:
    "These ranges don't start and end at the same row, so a sheet gives an error or takes other rows.",
  otherRows:
    'These ranges have other rows of the same table. A table in a database has no rows 2 to 9, so each of them would be about all rows. Which rows do you mean? Use a condition, such as SUMIFS.',
  // SUM(B2:B9*C2:C9)
  byColumn:
    'This calculates with whole columns first. For the total of two columns, use SUMPRODUCT(B2:B9,C2:C9).',
  emptySwitch:
    'SWITCH doesn\'t see an empty cell as "" or FALSE in a sheet. Use IF for that one.',
  codes:
    'COUNTIF and SUMIFS see 100 and "100" as the same, and 007 and 7 too. In a database a text only equals itself. Is this column a number?',
  typedNumber:
    'This has to be a typed number of 0 or more here, because a database does something else below 0.',
  fewColumns: 'The table has fewer columns than this asks for.',
  tooLarge: 'This number is too large for any of these programs.',
  typedPlace: 'The number of the column has to be a typed one here.',
  yesnoOnly: 'Only something that is true or false can be here.',
  wholeRows:
    'ROWS of a whole column is always 1,048,576 in Excel. Which rows do you want to count?',
  tooLong: 'The result would be too long. Convert it in parts.',
  tooDeep:
    'This has more than 400 steps inside each other. Convert it in parts.',
  tooMany: `This has more than ${SIZE} different cells and ranges. Convert it in parts.`,
};

const PLACE = [
  ...['OFFSET', 'INDIRECT', 'ROW', 'COLUMN', 'COLUMNS', 'ADDRESS', 'CELL'],
  'MATCH',
];
const LIST = [
  ...['FILTER', 'SORT', 'SORTBY', 'UNIQUE', 'SEQUENCE', 'TRANSPOSE'],
  ...['TEXTSPLIT', 'SPLIT', 'ARRAYFORMULA', 'QUERY', 'IMPORTRANGE'],
];

// Why a function has no equal in a database, by its name.
export function reasonOf(name) {
  if (PLACE.includes(name)) return WHY.place;
  if (LIST.includes(name)) return WHY.list;
  if (name === 'TEXT') return WHY.layout;
  if (name === 'LAMBDA') return WHY.unseen;
  if (name === 'LOOKUP') return WHY.near;
  return `There is no rule for ${name} yet.`;
}
