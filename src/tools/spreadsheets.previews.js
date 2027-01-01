// The Spreadsheets group. The product owner hasn't opened it yet, so only previews have
// it: spreadsheets.live.js takes the place of this file on the live site, and
// files.live.js leaves out the tools themselves. See scripts/variants.js. When the first
// tool opens, all of this goes to registry.js and needs.js.
export const tools = [
  {
    id: 'formula-explainer',
    name: 'Formula explainer',
    description:
      'Read in plain words what a formula does, and which traps are in it',
    available: false,
    inPreviews: true,
  },
  {
    id: 'formula-error',
    name: 'Formula error helper',
    description:
      'Find out why a formula shows an error, before you hide the error',
    available: false,
    inPreviews: true,
  },
  {
    id: 'lookup-builder',
    name: 'Lookup builder',
    description:
      'Get the formula that finds a value in another list, and see what has no match',
    available: false,
    inPreviews: true,
  },
  {
    id: 'conditional-formula',
    name: 'Conditional formula builder',
    description:
      'Fill in a small table of rules, and get one formula that covers them all',
    available: false,
    inPreviews: true,
  },
  {
    id: 'column-fixer',
    name: 'Date and number fixer',
    description:
      'Turn a messy column of dates or numbers into clean values, without guessing',
    available: false,
    inPreviews: true,
  },
  {
    id: 'pivot-planner',
    name: 'Pivot planner',
    description:
      'Get from a question to the rows, columns and values of a pivot table',
    available: false,
    inPreviews: true,
  },
  {
    id: 'workbook-checker',
    name: 'Workbook checker',
    description:
      'Open an Excel file and see what could be wrong in it, without changing it',
    available: false,
    inPreviews: true,
  },
  {
    id: 'formula-converter',
    name: 'Formula converter',
    description:
      'Turn a formula into SQL, DAX or Google Sheets, and see what will differ',
    available: false,
    inPreviews: true,
  },
];

export const groups = [
  {
    id: 'spreadsheets',
    name: 'Spreadsheets',
    tools: tools.map(({ id }) => id),
  },
];

export const needs = {
  'formula-explainer':
    'what does this formula do, explain formula, excel formula, google sheets formula, understand a formula, long formula of a colleague, read a formula, formula in plain words, formula somebody else made, inherited spreadsheet, what is this formula doing, formula step by step, nested formula',
  'formula-error':
    'vlookup not working, how to fix #N/A, #REF!, #VALUE!, #NAME?, #DIV/0!, #SPILL!, formula error, circular reference, formula shows as text, formula does not work, formula gives an error, hash signs in a cell, why does my formula fail',
  'lookup-builder':
    'vlookup, xlookup, index match, find a value in another sheet, match two lists, lookup formula, bring a column over from another sheet, look up a price in a list',
  'conditional-formula':
    'if formula, nested if, ifs, sumifs, countifs, if this then that in excel, count rows with a condition, add up rows with a condition, formula with several conditions',
  'column-fixer':
    'convert text to date, text to number, wrong date format, day and month swapped, numbers stored as text, decimal comma, remove currency sign, dates that excel does not see, fix dates in a column',
  'pivot-planner':
    'pivot table, how to make a pivot table, count unique in a pivot table, group by month, percent of total, summarize data, what goes in rows and columns of a pivot',
  'workbook-checker':
    'check an excel file, find errors in excel, hidden sheets, external links in excel, audit a spreadsheet, hard-coded numbers, number typed over a formula, workbook from a colleague',
  'formula-converter':
    'excel to sql, excel formula to google sheets, excel to dax, convert formula, sumifs in sql, vlookup in sql, power bi formula, google sheets formula to excel, formula to a query',
};
