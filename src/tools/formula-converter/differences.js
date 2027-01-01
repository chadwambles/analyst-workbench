// What will behave differently: R12 in specs/formula-converter.md. In the order in which
// they show. says: the short sentence of the bottom bar.
// What goes on without an error in the rest of the formula.
const LONGER =
  'In a longer formula an IF then goes on, often to its last answer, and a text or a sum can go on without it, where a sheet shows the error';
const LINES = [
  {
    id: 'hidden',
    name: 'A hidden sign',
    words:
      "The formula or a name has a sign that you can't see, and the result has it too. It can also show letters in another order than they are in. Type that part again",
    example: 'A text that came along with a copied web page often has one.',
    says: "There is a sign in it that you can't see.",
  },
  {
    id: 'case',
    name: 'Capital letters',
    words:
      'Excel and Google Sheets see "north" and "North" as the same, also when they count or look up. UNIQUE and COUNTUNIQUE of Google Sheets may see two. PostgreSQL always sees two. SQL Server and MySQL usually see them as the same, depending on how the database was set up, and MySQL can also see é and e as the same. DAX sees them as the same',
    example: '"north" = "North" is TRUE in a sheet, and false in PostgreSQL.',
    says: 'Capital letters can count in a text here.',
    // The bar doesn't say it there.
    sameIn: 'dax',
  },
  {
    id: 'empty',
    name: 'Empty cells',
    words:
      "In a sheet an empty cell counts as 0 or as an empty text. In SQL it is `NULL`, and anything added to it is `NULL`. In DAX it is `BLANK`, and a calculation with only `BLANK`s stays `BLANK`. The tool wrote `COALESCE` to get the answer of the sheet. Take it off when an empty value shouldn't count as 0. When an empty text is the whole answer, a sheet shows 0",
    example: '5 plus an empty cell is 5 in a sheet. 5 + NULL is NULL.',
    says: 'Empty cells count here as they do in the sheet.',
  },
  {
    id: 'slow',
    name: 'Many rows',
    words:
      'This works in every version of Excel, also with empty cells, but it is slow for more than some thousands of rows',
    example:
      'In Excel 2021 or newer you can use ROWS(UNIQUE(FILTER(range,range<>""))). Do that also when a cell can have *, ? or ~, starts with < or >, is a code such as 007 or has more than 15 digits.',
    says: 'This gets slow with thousands of rows.',
  },
  {
    id: 'likehidden',
    name: 'More is hidden',
    words:
      'IFNA shows your text when nothing is found, and also when there is a #N/A inside the range',
    example: 'A range with 5, #N/A and 7 gives the text there too.',
    says: 'IFNA also hides #N/A inside the range.',
  },
  {
    id: 'zero',
    name: 'Dividing by zero',
    words:
      'A sheet shows #DIV/0!, and so does everything that uses it. This gives `NULL`, or `BLANK` in DAX. In a longer formula `BLANK` counts as 0, and an IF goes on, often to its last answer',
    example: '5/0 is #DIV/0! in a sheet, and an empty value here.',
    says: 'Dividing by zero gives an empty value here, and no error.',
  },
  {
    id: 'decimals',
    name: 'Decimals',
    words:
      'A sheet keeps 0.3 as a hair less, so `=MOD(0.3,0.1)` is 0.1 there. A database can say 0',
    example: '0.3 divided by 0.1 leaves 0.1 in a sheet, and 0 in PostgreSQL.',
    says: 'MOD and INT of decimals can give another number here.',
  },
  {
    id: 'badrow',
    name: 'One bad row',
    words:
      'A sheet shows an error in that cell. A database stops the whole query',
    example: 'SQRT of -1 in one row, and no row has an answer.',
    says: 'One row with an error stops the whole query here.',
  },
  {
    id: 'root',
    name: 'The root of less than 0',
    words:
      'A sheet shows #NUM!. MySQL gives `NULL`, and an IF then goes on, often to its last answer. In DAX it is an error',
    example: 'SQRT of -1 is #NUM! in a sheet, and an empty value in MySQL.',
    says: 'The root of less than 0 gives something else here.',
  },
  {
    id: 'onlyempty',
    name: 'AND and OR of empty cells',
    words:
      'When all of the cells are empty, a sheet shows #VALUE!. Here AND is true then, and OR is false',
    example: 'AND of two empty cells is #VALUE! in a sheet.',
    says: 'AND of only empty cells is true here, and an error in a sheet.',
  },
  {
    id: 'whole',
    name: 'Whole numbers',
    words:
      '5/2 is 2 there with whole numbers, so the tool made the first one a number with decimals',
    example: '5/2 is 2, and 5::numeric/2 or CAST(5 AS float)/2 is 2.5.',
    says: 'The result keeps the decimals when it divides whole numbers.',
  },
  {
    id: 'weekday',
    name: 'The number of a weekday',
    words:
      'Each program starts at another day. The result was made to start as in the sheet',
    example: 'Sunday is 1 in WEEKDAY of a sheet, and 0 in PostgreSQL.',
    says: 'The number of a weekday was made to start as in the sheet.',
  },
  {
    id: 'rounding',
    name: 'Rounding',
    words:
      '2.5 becomes 3 in all of them, because the tool makes an exact number of it first. That keeps 10 decimals in SQL Server and MySQL',
    example: 'Without that, 2.5 can become 2.',
    says: 'The result makes an exact number before it rounds.',
  },
  {
    id: 'norows',
    name: 'A total without rows',
    words: `A sheet gives #DIV/0!. This gives \`NULL\`, or \`BLANK\` in DAX. A sum or a count gives 0, as in a sheet. ${LONGER}`,
    example: 'The average of no rows is an empty value here.',
    says: 'An average without rows gives an empty value here, and no error.',
  },
  {
    id: 'nodate',
    name: 'A date without rows',
    words:
      'The first or last date of no rows is 0 in a sheet, and that is before every other date. This gives `NULL`, or `BLANK` in DAX. In a longer formula an IF can then take its last answer',
    example: 'MAXIFS of a region without orders shows 0 in a sheet.',
    says: 'A date without rows is an empty value here, and 0 in a sheet.',
  },
  {
    id: 'norule',
    name: 'No rule fits',
    words: `A sheet gives #N/A. This gives \`NULL\`, or \`BLANK\` in DAX. ${LONGER}`,
    example: 'IFS(B2>100,"big") for 5 is an empty value here.',
    says: 'When no rule fits, you get an empty value here, and no error.',
  },
  {
    id: 'truth',
    name: 'TRUE and FALSE',
    words: 'This gives 1 for TRUE and 0 for FALSE',
    example: '5 > 3 is TRUE in a sheet, and 1 here.',
    says: 'TRUE and FALSE are 1 and 0 here.',
  },
  {
    id: 'rows',
    name: 'Which rows',
    words:
      'A range has the rows that you typed, such as 2 to 500. This takes all rows of the table. `ROWS(A2:A500)` is 499, also when only 300 are filled in',
    example: 'Row 501 counts here, and not in SUM(B2:B500).',
    says: 'This takes all rows of the table.',
  },
  {
    id: 'heading',
    name: 'The heading',
    words:
      'This range starts in the first row, so a sheet can count the heading too, and with a whole column also every empty cell under the list. Here only the rows of the table count. Was there a "-1" for the heading? Take it off',
    example: '=COUNTA(A:A)-1 is 8 for 8 orders in a sheet, and 7 here.',
    says: 'A sheet can count the heading here, and a table has none.',
  },
  {
    id: 'moving',
    name: 'A range that moves',
    words:
      'This range moves along when the formula is copied down. The result here takes all rows of the table',
    example: 'SUM(B2:B5) is SUM(B3:B6) one row lower. $B$2:$B$5 stays.',
    says: 'This range moves along in the sheet, and not here.',
  },
  {
    id: 'signs',
    name: 'Signs with a meaning',
    words:
      "In a sheet, a cell to find with `*`, `?` or `~` finds more than itself. Here it doesn't. The tool can't see your cells",
    example: 'A cell with P* finds P-01 in a sheet, and only P* here.',
    says: 'A cell with * or ? finds only itself here.',
  },
  {
    id: 'codes',
    name: 'Codes that look like numbers',
    words:
      'COUNTIF and SUMIFS see 007 and 7 as the same, and two numbers that differ after 15 digits too. A cell with `*`, `?` or `~`, or one that starts with `<`, `>` or `=`, counts others than itself. Here each text only counts itself',
    example:
      '007 and 7 are counted as two of the same in a sheet, and not here.',
    says: 'Codes such as 007 and 7 are the same in a sheet, and not here.',
  },
  {
    id: 'patterns',
    name: 'Patterns',
    words: 'They use two kinds of patterns. Simple ones are the same',
    example: '[0-9]+ is the same in both. (?=a) is only in Excel.',
    says: 'The two programs read some patterns differently.',
  },
  {
    id: 'texts',
    name: 'Numbers in the parts',
    words:
      'The parts of TEXTSPLIT are texts. SPLIT may make a number of them, so "007" becomes 7',
    example: 'SUM of the parts is 0 after TEXTSPLIT, and adds up after SPLIT.',
    says: 'TEXTSPLIT gives texts, and SPLIT may make numbers of them.',
  },
  {
    id: 'twice',
    name: 'A lookup that finds two',
    words:
      'A sheet takes the first one. A `JOIN` gives two rows, so totals can double. `LOOKUPVALUE` gives an error when they differ, or your text for "not found" when there is one. The join checker shows how to count them',
    example: 'The product P-01 is there twice, so each of its orders is too.',
    says: 'A lookup that finds two rows gives something else here.',
  },
  {
    id: 'nothing',
    name: 'A lookup that finds nothing',
    words: `A sheet gives #N/A. This gives \`NULL\`, or \`BLANK\` in DAX. ${LONGER}`,
    example: 'A product that is not in the list has an empty value here.',
    says: 'A lookup that finds nothing gives an empty value here.',
  },
  {
    id: 'foundempty',
    name: 'A lookup that finds an empty cell',
    words:
      'In a sheet it counts as 0, or as an empty text behind &. This gives `BLANK`, the same as when nothing is found, and a calculation with only `BLANK`s stays `BLANK`',
    example:
      'With no price for a product, 2 times its price is 0 in a sheet, and empty in Power BI.',
    says: 'A lookup that finds an empty cell gives an empty value here.',
  },
  {
    id: 'spaces',
    name: 'Spaces at the end',
    words:
      '"North " and "North" are the same in SQL Server, and in many MySQL databases. Power BI takes them off when it loads the data',
    example: '"North " = "North" is FALSE in a sheet.',
    says: 'Spaces at the end of a text may not count here.',
  },
  {
    id: 'olddates',
    name: 'Dates before March 1900',
    words:
      'Excel thinks that 1900 was a leap year, so older dates are one day apart',
    example:
      'The number 60 is February 29, 1900 in Excel, a day that never was.',
    says: 'Dates before March 1900 are one day apart.',
  },
  {
    id: 'emptydate',
    name: 'Empty dates',
    words:
      'An empty cell counts as day 0. That is in January 1900 in Excel, and December 30, 1899 in Google Sheets. So rows without a date count in another month and year. Leave them out with a condition such as A2:A9<>""',
    example: 'MONTH of an empty cell is 1 in Excel, and 12 in Google Sheets.',
    says: 'An empty date is in January in Excel, and in December in Google Sheets.',
  },
  {
    id: 'trues',
    name: 'TRUE in SUMPRODUCT',
    words:
      'Excel counts TRUE as 0 there, and Google Sheets as 1. Write `--` in front of that part, so that both count it as 1',
    example:
      'SUMPRODUCT(A1:A9="x") is 0 in Excel. SUMPRODUCT(--(A1:A9="x")) counts them in both.',
    says: 'SUMPRODUCT counts TRUE as 0 in Excel, and as 1 in Google Sheets.',
  },
  {
    id: 'searchsigns',
    name: 'Signs in SEARCH',
    words:
      "In Excel, `*` and `?` in the text to find stand for any letters. Google Sheets may look for the sign itself. The tool can't see your cells",
    example: 'A cell with n*h finds "north" in Excel.',
    says: 'SEARCH can read a * or ? in that cell in another way.',
  },
  {
    id: 'signcodes',
    name: 'The numbers of signs',
    words:
      "From 128 to 159, CHAR gives other signs in the two programs. The tool can't see the number",
    example:
      'CHAR(149) is a bullet in Excel on Windows, and nothing you can see in Google Sheets.',
    says: 'CHAR gives other signs from 128 to 159.',
  },
  {
    id: 'today',
    name: 'Today',
    words:
      'A server can be in another time zone. In a calculated column of Power BI it is the day of the last refresh',
    example: 'At 11 in the evening here, it can be tomorrow for the server.',
    says: 'Today can be another day for a server.',
  },
  {
    id: 'filters',
    name: 'Filters in the report',
    words:
      "A measure changes with the filters of the report, and a cell in a sheet doesn't. The conditions of this one come on top of those filters. Because it gives 0 and not `BLANK`, a table in the report can show every name, also those without rows",
    example:
      'In a table with a row for each region, it only works with the rows of that region.',
    says: 'A measure changes with the filters of the report.',
  },
  {
    id: 'version',
    name: 'Which Excel',
    words: '',
    example: 'An older one shows #NAME?.',
    says: 'This needs a newer version of Excel.',
  },
  {
    id: 'signsbetween',
    name: 'The sign between the parts',
    words:
      'This formula has ";" between its parts and a comma in its numbers. That only works when the other file has a country that writes them so',
    example: 'With United States as the country, write =ROUND(A1,2).',
    says: 'The ";" between the parts depends on the country of the file.',
  },
  // Last, because every lookup has it.
  {
    id: 'blankanswer',
    name: 'An empty cell as the answer',
    words:
      'When the answer is an empty cell, Excel shows 0, and Google Sheets shows nothing',
    example: 'A lookup that finds an empty price gives 0 in Excel.',
    says: 'An empty cell as the answer is 0 in Excel, and nothing in Google Sheets.',
  },
];

// COALESCE is only in the words when it is in the result.
const WROTE =
  " The tool wrote `COALESCE` to get the answer of the sheet. Take it off when an empty value shouldn't count as 0.";

// found: the ids that apply. version: the first Excel that can do this. result: what was
// made.
export const differencesOf = (
  found,
  { version, isByColumn = false, to, result = '' },
) =>
  LINES.filter(({ id }) => found.has(id)).map((line) => {
    if (line.id === 'empty' && !result.includes('COALESCE('))
      return { ...line, words: line.words.replace(WROTE, '') };
    if (line.id === 'rounding' && to === 'dax')
      return {
        ...line,
        words: '2.5 becomes 3 here, as in a sheet',
        example: 'And -2.5 becomes -3.',
        says: '2.5 becomes 3 here, as in a sheet.',
      };
    return line.id === 'version'
      ? {
          ...line,
          words:
            version === '365'
              ? 'This works only in Excel of Microsoft 365'
              : `This works in Excel ${version} or newer, and in Microsoft 365`,
          // An older one takes the cell on the same row.
          ...(isByColumn && {
            example:
              'An older one can show an error, or only use the cell on the same row.',
          }),
        }
      : line;
  });

// Their names, so that import knows them again.
export const DIFFERENCES = LINES.map(({ name }) => name);
