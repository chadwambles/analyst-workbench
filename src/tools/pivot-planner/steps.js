// The question in words, what goes where, and how to make the pivot table. R8 and R12 in
// specs/pivot-planner.md. The names of the menus are those of the English programs.
import { isFilled } from '../../lib/sheet/work.js';
import { decimalsIn, showCell, showNumber, showShare } from './numbers.js';
import {
  hasFilter,
  isCount,
  isOrderOpen,
  isPeriodOpen,
  isOverTime,
  measureOf,
  missingIn,
  rowsBy,
  sideBySide,
} from './question.js';
import { isRepeated, isUnnamed, letterOf } from './rows.js';

// What the visitor named is between these two signs, so the page can make it stand out.
const [START, END] = ['\uE000', '\uE001'];
const mark = (words) =>
  `${START}${words.replaceAll(START, '').replaceAll(END, '')}${END}`;
const plain = (words) => words.replaceAll(START, '').replaceAll(END, '');
// [{ words, isNamed }]
export const partsOf = (words) =>
  words.split(START).flatMap((part, index) => {
    if (index === 0) return part ? [{ words: part }] : [];
    const [name, rest] = part.split(END);
    return [{ words: name, isNamed: true }, ...(rest ? [{ words: rest }] : [])];
  });

const isShownWhole = (number) =>
  Number(showNumber(number).replaceAll(',', '')) ===
  Number(number.toPrecision(15));

const MEASURED = {
  sum: 'total',
  average: 'average',
  lowest: 'lowest',
  highest: 'highest',
};
export function markedWords(item) {
  const measure = measureOf(item);
  const value = mark(item.value.trim());
  const by = mark(rowsBy(item).trim());
  const what = isCount(item)
    ? 'number of rows'
    : `${MEASURED[measure]} of ${value}`;
  const side = sideBySide(item);
  const start = {
    each: () => `The ${what} for each ${by}`,
    time: () => `The ${what} by ${item.step} of ${by}`,
    share: () => `The share that each ${by} has in the ${what}`,
    different: () =>
      `How many different values of ${value} there are for each ${by}`,
  }[item.kind]();
  const more = [
    isFilled(side) && `side by side for ${mark(side.trim())}`,
    hasFilter(item) &&
      `only where ${mark(item.filter.trim())} is ${mark(item.keepOnly.trim())}`,
  ].filter(Boolean);
  return `${[start, ...more].join(', ')}.`;
}
export const inWords = (item) => plain(markedWords(item));

const IN_EXCEL = {
  sum: 'Sum',
  count: 'Count',
  average: 'Average',
  lowest: 'Min',
  highest: 'Max',
  different: 'Distinct Count',
};
const IN_SHEETS = {
  sum: 'SUM',
  count: 'COUNTA',
  average: 'AVERAGE',
  lowest: 'MIN',
  highest: 'MAX',
  different: 'COUNTUNIQUE',
};
const isExcel = ({ program }) => program === 'excel';
const measureName = (item) =>
  (isExcel(item) ? IN_EXCEL : IN_SHEETS)[measureOf(item)];

// The column that is counted: one without empty cells, and one that has no other place yet
// when there is one. null when every column has some, and undefined when nobody knows.
export function countedColumn(item) {
  const used = [rowsBy(item), sideBySide(item), item.filter];
  const full = item.columns.filter(({ cells }) => cells === 'full');
  const own = full.find(({ name }) => !used.includes(name)) ?? full[0];
  if (own) return own.name;
  return item.columns.every(({ cells }) => cells === 'gaps') ? null : undefined;
}
export const ONES = 'Rows';

// What goes where: [{ place, words }], where words is '' for nothing.
export function planOf(item) {
  const value = isCount(item)
    ? (countedColumn(item) ?? (countedColumn(item) === null ? ONES : ''))
    : item.value;
  const values = `${measureName(item)}${value ? ` of ${value}` : ''}`;
  return [
    {
      place: 'Rows',
      words: isOverTime(item) ? `${item.date}, by ${item.step}` : item.by,
    },
    { place: 'Columns', words: sideBySide(item) },
    {
      place: 'Values',
      words: item.kind === 'share' ? `${values}, as % of the total` : values,
    },
    {
      place: 'Filters',
      words: hasFilter(item) ? `${item.filter} is ${item.keepOnly}` : '',
    },
  ];
}

const DATES = {
  excel: {
    day: 'Days, Months and Years',
    month: 'Months and Years',
    quarter: 'Quarters and Years',
    year: 'Years',
  },
  sheets: {
    day: 'Year-Month-Day',
    month: 'Year-Month',
    quarter: 'Year-Quarter',
    year: 'Year',
  },
};

const isDateColumn = (item, name) =>
  item.columns.find((column) => column.name === name)?.kind === 'date';

const firstSteps = (result) => [
  ...(result?.notes.includes('title')
    ? [
        'Take out what is above your headings first. A pivot table wants the headings in the first row.',
      ]
    : []),
];
function inExcel(item, counted, result) {
  const by = mark(rowsBy(item));
  const side = sideBySide(item);
  const steps = [
    ...firstSteps(result),
    ...(result?.notes.includes('gap')
      ? [
          'Take out the empty rows between your rows first. Excel can stop at one.',
        ]
      : []),
    item.kind === 'different'
      ? 'Click in your rows, and choose Insert, PivotTable. Check "Add this data to the Data Model", and choose OK.'
      : 'Click in your rows. Choose Insert, PivotTable, and then OK.',
    `Drag ${by} to Rows.`,
  ];
  if (isOverTime(item))
    steps.push(
      `Right-click a date in the table and choose Group. Select ${DATES.excel[item.step]}, and nothing else. Excel may already have grouped them when you dragged them.`,
    );
  if (isFilled(side)) steps.push(`Drag ${mark(side)} to Columns.`);
  const others = [isOverTime(item) ? '' : item.by, side].filter((name) =>
    isDateColumn(item, name),
  );
  for (const name of others)
    steps.push(
      `If Excel grouped the dates of ${mark(name)}, right-click one of them and choose Ungroup.`,
    );
  steps.push(
    `Drag ${counted} to Values. Right-click a number there, choose Summarize Values By, and then ${item.kind === 'different' ? 'More Options and Distinct Count' : measureName(item)}.`,
  );
  if (item.kind === 'share')
    steps.push(
      'Right-click a number again, choose Show Values As, and then % of Grand Total.',
    );
  if (hasFilter(item))
    steps.push(
      `Drag ${mark(item.filter)} to Filters. Open it at the top of the table, and choose ${mark(item.keepOnly)}.`,
    );
  if (item.largest === 'yes' && !isOverTime(item))
    steps.push(
      isFilled(side)
        ? 'Right-click a grand total at the end of a row, choose Sort, and then Sort Largest to Smallest.'
        : 'Right-click a number, but not the grand total. Choose Sort, and then Sort Largest to Smallest.',
    );
  return steps;
}
function inSheets(item, counted, result) {
  const side = sideBySide(item);
  const steps = [
    ...firstSteps(result),
    'Select all cells, with the headings. Choose Insert, Pivot table, and then Create.',
    `Next to Rows, choose Add, and then ${mark(rowsBy(item))}.`,
  ];
  if (isOverTime(item))
    steps.push(
      `Right-click a date in the table, choose Create pivot date group, and then ${DATES.sheets[item.step]}.`,
    );
  if (isFilled(side))
    steps.push(`Next to Columns, choose Add, and then ${mark(side)}.`);
  steps.push(
    `Next to Values, choose Add, and then ${counted}. Under "Summarize by", choose ${measureName(item)}.${item.kind === 'share' ? ' Under "Show as", choose % of grand total.' : ''}`,
  );
  if (hasFilter(item))
    steps.push(
      `Next to Filters, choose Add, and then ${mark(item.filter)}. Under "Filter by values", check only ${mark(item.keepOnly)}${result?.notes.includes('filter-case') ? ', in each way that it is written' : ''}.`,
    );
  if (item.largest === 'yes' && !isOverTime(item))
    steps.push(
      `Under ${mark(rowsBy(item))} in Rows, set "Order" to Descending and "Sort by" to the ${measureName(item)}.`,
    );
  return steps;
}

function lastStep(item, result) {
  if (!result && isOrderOpen(item))
    return 'Check the grand total. Say which comes first, and the number to compare it with is here.';
  if (!result && isPeriodOpen(item))
    return 'Check the grand total. Say what the period means, and the number to compare it with is here.';
  if (!result)
    return 'Check the grand total. Open the rows again, and the number to compare it with is here.';
  if (item.kind === 'share') {
    const largest = result.rows.reduce(
      (one, row) => (one && (row.total ?? 0) <= (one.total ?? 0) ? one : row),
      null,
    );
    if (largest?.total == null)
      return result.notes.includes('no-share')
        ? 'The total is zero, so there are no shares to compare with.'
        : 'There is no share to compare with here.';
    return `The share of ${mark(largest.label)} should be ${mark(showShare(largest.total))}. Does yours say the same?`;
  }
  const { total } = result;
  if (total === null)
    return 'Check the grand total. There is no number to compare it with here.';
  // With the decimals of the table, or somebody sees two numbers for one total.
  const said = mark(showCell(total ?? 0, item, decimalsIn(result)));
  if (result.notes.includes('sheets-differ'))
    return `The grand total here is ${said}. Google Sheets can say another number, because it leaves out empty cells and can count capital letters apart.`;
  return `The grand total should be ${isShownWhole(total ?? 0) ? '' : 'about '}${said}. Does yours say the same?`;
}

// A sheet reads 3/4/2027 in the way of its own country, and the grand total is the same.
const DAYS = ['March 4', 'April 3'];
function orderStep(item) {
  if (!isOverTime(item) || item.step === 'year') return [];
  const { order } = item.columns.find(({ name }) => name === item.date) ?? {};
  const own = order === 'open' ? item.order : order;
  if (!['dmy', 'mdy'].includes(own)) return [];
  const [right, wrong] = own === 'mdy' ? DAYS : DAYS.toReversed();
  return [
    `Compare one ${item.step} too, and not only the total. Your sheet has to read 3/4/2027 as ${right}. With the settings of another country it reads ${wrong}.`,
  ];
}

// The steps in words, without numbers in front. result: from pivotOf, or null without rows.
export function markedSteps(item, result) {
  if (missingIn(item)) return [];
  const letters = item.columns.flatMap(({ name }, index) =>
    isUnnamed(name, index) ? [letterOf(index)] : [],
  );
  const own = isCount(item) ? countedColumn(item) : item.value;
  const names = item.columns.map(({ name }) => name);
  const used = [rowsBy(item), sideBySide(item), item.filter, own];
  const repeated = names.flatMap((name, index) =>
    used.includes(name) && isRepeated(name, names) ? [index] : [],
  );
  const counted =
    own === undefined
      ? 'a column without empty cells'
      : mark(own === null ? ONES : own);
  return [
    ...letters.map((letter, nr) =>
      nr === 0
        ? `First give column ${letter} a heading in your sheet. A pivot table needs one for each column.`
        : `Give column ${letter} a heading too.`,
    ),
    ...repeated.map(
      (index) =>
        `Give column ${letterOf(index)} the heading ${mark(names[index])} in your sheet, so no two columns have the same one.`,
    ),
    ...(own === null
      ? [
          `Add a column to your rows with the heading ${mark(ONES)} and a 1 in each row. A pivot table skips empty cells when it counts, and every column has some.`,
        ]
      : []),
    ...(isExcel(item) ? inExcel : inSheets)(item, counted, result),
    ...orderStep(item),
    lastStep(item, result),
  ];
}
// Whether a line of a file is one of these, and no note of somebody.
export const isStep = (text) =>
  /^(?:First give column|Give column|Add a column to your rows|Click in your rows|Select all cells|Drag|Right-click a|If Excel grouped|Next to (?:Rows|Columns|Values|Filters)|Under|Compare one|Take out the empty rows|Check the grand total)\s?\b/.test(
    text,
  );
export const stepsFor = (item, result) => markedSteps(item, result).map(plain);
