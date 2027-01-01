// The tools for spreadsheets that the product owner hasn't opened yet, so only previews
// have them: spreadsheets.live.js takes the place of this file on the live site, and
// files.live.js leaves out the tools themselves. See scripts/variants.js. When one opens,
// its parts here go to registry.js and needs.js, and its folder leaves files.live.js.
export const tools = [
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

export const needs = {
  'column-fixer':
    'convert text to date, text to number, wrong date format, day and month swapped, numbers stored as text, decimal comma, remove currency sign, dates that excel does not see, fix dates in a column',
  'pivot-planner':
    'pivot table, how to make a pivot table, count unique in a pivot table, group by month, percent of total, summarize data, what goes in rows and columns of a pivot',
  'workbook-checker':
    'check an excel file, find errors in excel, hidden sheets, external links in excel, audit a spreadsheet, hard-coded numbers, number typed over a formula, workbook from a colleague',
  'formula-converter':
    'excel to sql, excel formula to google sheets, excel to dax, convert formula, sumifs in sql, vlookup in sql, power bi formula, google sheets formula to excel, formula to a query',
};
