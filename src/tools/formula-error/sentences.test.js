// R9 in whole sentences: what each cause asks for one formula, what to do then, and which
// parts it names. Each sentence was read next to the table in specs/formula-error.md.
import { describe, expect, test } from 'vitest';
import { causesOf } from './causes.js';

const find = (id, error, formula, program) =>
  causesOf({ program, error, formula }).find((one) => one.id === id);

// Without a program it is Excel. ask is only here when it isn't in the check, and fix only
// the first time.
const SAYS = {
  // #N/A
  na: [
    {
      id: 'not-in-list',
      formula: '=VLOOKUP(D7,Prices!B3:E40,2,FALSE)',
      check:
        'Is the value of D7 really in the first column of Prices!B3:E40? If not, this is it. Search there with Ctrl+F. Turn on "Match entire cell contents", or 12 is found in 1234 too. Not found, but you do see it there? Then look at "There is a space too many" first.',
      fix: 'Add it to the list, or correct the value.',
      parts: ['D7', 'Prices!B3:E40'],
    },
    {
      id: 'number-or-text',
      formula: '=VLOOKUP(D7,Prices!B3:E40,2,FALSE)',
      check:
        'Put `=ISNUMBER(D7)` next to the value, and the same for that value in the list. Are both the same? If not, this is it.',
      ask: 'Does `=ISNUMBER(D7)` say the same as for that value in the list?',
      fix: 'Make them the same kind. The date and number fixer can help with a column.',
      parts: ['D7'],
    },
    {
      id: 'space',
      formula: '=VLOOKUP(D7,Prices!B3:E40,2,FALSE)',
      check:
        'Does `=LEN(D7)` give the number of letters that you see? Do the same for that value in the list. For a date it gives 5. Is one of them too high? Then this is it.',
      fix: 'Take the spaces out with TRIM, on the side where LEN is too high. In the list, that is a new column with TRIM, whose values you paste over the old ones. A hidden space from a website needs SUBSTITUTE with CHAR(160) too.',
      parts: ['D7'],
    },
    {
      id: 'list-moved',
      formula: '=VLOOKUP(D7,Prices!B3:E40,2,FALSE)',
      check:
        'Look at Prices!B3:E40 in the last row where the formula is. Does it still start at the first row of the list? If not, this is it.',
      ask: 'Does Prices!B3:E40 still start at the first row of the list, in the last row with this formula?',
      fix: 'In the first row with this formula, put $ in the range: `Prices!$B$3:$E$40`. Then copy it down again.',
      parts: ['Prices!B3:E40'],
    },
    {
      id: 'first-column',
      formula: '=VLOOKUP(D7,Prices!B3:E40,2,FALSE)',
      check:
        'Is the column you search the first one of Prices!B3:E40? If not, this is it.',
      fix: 'Start the range at that column, or use XLOOKUP or INDEX with MATCH.',
      parts: ['Prices!B3:E40'],
    },
    {
      id: 'sign',
      formula: '=VLOOKUP(D7,Prices!B3:E40,2,FALSE)',
      check: 'Does D7 have ~, ? or * in it?',
      fix: 'Put ~ in front of that sign.',
      parts: ['D7'],
    },
    {
      id: 'not-in-list',
      formula: '=HLOOKUP(TODAY(),B1:H3,2,FALSE)',
      check:
        'Is the value of TODAY() really in the first row of B1:H3? If not, this is it. A date with a time in the list is another value.',
      parts: ['TODAY()', 'B1:H3'],
    },
    {
      id: 'not-in-list',
      formula: '=VLOOKUP()',
      check:
        'Is the value really in the first column of the range? If not, this is it. Search there with Ctrl+F. Turn on "Match entire cell contents", or 12 is found in 1234 too. Not found, but you do see it there? Then look at "There is a space too many" first.',
      parts: [],
    },
    {
      id: 'not-in-list',
      formula: '=MATCH(1,(A2=B2:B9)*(D2=E2:E9),0)',
      check:
        'Find the row that you expect. Is every condition in (A2=B2:B9)*(D2=E2:E9) true in that row? If not, this is it.',
      ask: 'Is there one row where every condition is true?',
      fix: 'Correct the value that differs in that row. It can be a space too many, or a number that is text.',
      parts: ['(A2=B2:B9)*(D2=E2:E9)'],
    },
    {
      id: 'first-column',
      formula: '=HLOOKUP(D7,$B$1:$H$3,2)',
      check:
        'Is the row you search the first one of $B$1:$H$3? If not, this is it.',
      fix: 'Start the range at that row, or use XLOOKUP or INDEX with MATCH.',
      parts: ['$B$1:$H$3'],
    },
    {
      id: 'near',
      formula: '=HLOOKUP(D7,$B$1:$H$3,2)',
      check:
        'Is D7 smaller than all of the list, or is the list out of order? It has to go up.',
      fix: 'Ask for an exact match.',
      parts: ['HLOOKUP(D7,$B$1:$H$3,2)'],
    },
    {
      id: 'first-column',
      formula: '=VLOOKUP(D7)',
      check:
        'Is the column you search the first one of the range? If not, this is it.',
      parts: [],
    },
    {
      id: 'sign',
      formula: '=VLOOKUP(D7)',
      check: 'Does the value have ~, ? or * in it?',
      parts: [],
    },
    {
      id: 'near',
      formula: '=MATCH(D7,F2:F9,-1)',
      check:
        'Is D7 larger than all of the list, or is the list out of order? It has to go down for MATCH with -1.',
      parts: ['MATCH(D7,F2:F9,-1)'],
    },
    {
      id: 'near',
      formula: '=MATCH(D7,F2:F9,1)+LOOKUP(D8,G2:G9)',
      check:
        'Is D8 smaller than all of the list, or is the list out of order? It has to go up.',
      fix: "LOOKUP can't ask for an exact match, so use INDEX with MATCH.",
      parts: ['LOOKUP(D8,G2:G9)'],
    },
    {
      id: 'near',
      formula: '=LOOKUP()',
      check:
        'Is the value smaller than all of the list, or is the list out of order? It has to go up.',
      parts: ['LOOKUP'],
    },
    {
      id: 'no-rule',
      formula: '=IFS(D7>9,"high",D7>5,"low")',
      check:
        'Which answer should this row get? Is there a rule for it? If not, this is it.',
      fix: 'Add a last rule to IFS: TRUE and its answer.',
      parts: ['IFS(D7>9,"high",D7>5,"low")'],
    },
    {
      id: 'no-rule',
      formula: '=SWITCH(D7,1,"one",2,"two")',
      check:
        'Which answer should this row get? Is there a rule for it? If not, this is it.',
      fix: 'Add one more value at the end of SWITCH.',
      parts: ['SWITCH(D7,1,"one",2,"two")'],
    },
    {
      id: 'no-rule',
      formula: '=IFS(D7>9,"high")&SWITCH(E7,1,"one")',
      check:
        'Which answer should this row get? Is there a rule for it? If not, this is it.',
      fix: 'Add a last rule to IFS: TRUE and its answer. Add one more value at the end of SWITCH.',
      parts: ['IFS(D7>9,"high")', 'SWITCH(E7,1,"one")'],
    },
    {
      id: 'sizes',
      formula: '=D2:D10*E2:F11',
      check:
        'Count the rows of each range. D2:D10 has 9 rows and E2:F11 has 10 rows and 2 columns.',
      ask: 'Do D2:D10 and E2:F11 have the same number of rows?',
      fix: 'Give them the same first and last row.',
      parts: ['D2:D10', 'E2:F11'],
    },
    {
      id: 'sizes',
      formula: '=FILTER(D2:D10,E2:E9="x")',
      program: 'sheets',
      check:
        'Count the rows of each range. D2:D10 has 9 rows and E2:E9 has 8 rows.',
      ask: 'Do D2:D10 and E2:E9 have the same number of rows?',
      fix: 'Give them the same first and last row.',
      parts: ['D2:D10', 'E2:E9'],
    },
    {
      id: 'filter-empty',
      formula: '=FILTER(D2:D10,E2:E9="x")',
      program: 'sheets',
      check: 'Is there a row that fits all conditions? If not, this is it.',
      fix: 'Change the condition.',
      parts: ['FILTER(D2:D10,E2:E9="x")'],
    },
    {
      id: 'not-used',
      formula: '=LAMBDA(x,x+1)',
      program: 'sheets',
      check:
        'Does the LAMBDA have its values behind it, as in `=LAMBDA(x,x+1)(5)`? If not, this is it.',
      fix: 'Put the values behind it.',
      parts: ['LAMBDA(x,x+1)'],
    },
    {
      id: 'no-repeat',
      formula: '=MODE(D2:D9)',
      check:
        'Is there a number that is in D2:D9 more than once? If not, this is it. MODE gives the one that is there most often.',
      fix: 'Correct the range, or use another function, such as MEDIAN.',
      parts: ['MODE(D2:D9)'],
    },
    {
      id: 'no-repeat',
      formula: '=MODE()',
      check:
        'Is there a number that is in the range more than once? If not, this is it. MODE gives the one that is there most often.',
      parts: ['MODE()'],
    },
    {
      id: 'list-moved',
      formula:
        '=INDEX(G2:G9,MATCH(D7,F2:F9,0))+VLOOKUP(D8,F2:G9,2,0)+VLOOKUP(D8,H2:I9,2,0)+VLOOKUP(D8,J2:K9,2,0)',
      check:
        'Look at F2:F9, F2:G9 and H2:I9 in the last row where the formula is. Does it still start at the first row of the list? If not, this is it.',
      ask: 'Does F2:F9 still start at the first row of the list, in the last row with this formula?',
      fix: 'In the first row with this formula, put $ in each range: `$F$2:$F$9`, `$F$2:$G$9` and `$H$2:$I$9`. Then copy it down again.',
      parts: ['F2:F9', 'F2:G9', 'H2:I9'],
    },
    {
      id: 'other-cell',
      formula: '=D7+E7',
      check: 'Does one of these cells show the same error? Look at D7 and E7.',
      ask: 'Does D7 or E7 show the same error?',
      fix: 'Solve that cell first. This one follows.',
      parts: ['D7', 'E7'],
    },
    {
      id: 'other-cell',
      formula: '=D7+E7+F7',
      check:
        'Does one of these cells show the same error? Look at D7, E7 and F7.',
      ask: 'Does D7, E7 or F7 show the same error?',
      parts: ['D7', 'E7', 'F7'],
    },
    {
      id: 'other-cell',
      formula: '=D7+E7+F7+G7',
      check:
        'Does one of these cells show the same error? Look at D7, E7, F7 and the others.',
      parts: ['D7', 'E7', 'F7'],
    },
    {
      id: 'other-cell',
      formula: '=D7+Table1[Total]+E7',
      check:
        'Does one of these cells show the same error? Look at D7, Table1[Total] and E7.',
      ask: 'Does D7, Table1[Total] or E7 show the same error?',
      parts: ['D7', 'Table1[Total]', 'E7'],
    },
    {
      id: 'near',
      formula: '=VLOOKUP(D7,F2:H9,3)+LOOKUP(D8,G2:G9)',
      check:
        'Is D7 smaller than all of the list, or is the list out of order? It has to go up.',
      fix: "Ask for an exact match. LOOKUP can't ask for an exact match, so use INDEX with MATCH.",
      parts: ['VLOOKUP(D7,F2:H9,3)', 'LOOKUP(D8,G2:G9)'],
    },
    {
      id: 'number-or-text',
      formula: '=MAP(D2:D9,LAMBDA(a,VLOOKUP(a,F2:G9,2,0)))',
      check:
        'Put ISNUMBER of the cell next to the value, and the same for that value in the list. Are both the same? If not, this is it.',
      ask: 'Does ISNUMBER of the cell say the same as for that value in the list?',
      parts: ['a'],
    },
    {
      id: 'space',
      formula: '=MAP(D2:D9,LAMBDA(a,VLOOKUP(a,F2:G9,2,0)))',
      check:
        'Does LEN of the cell give the number of letters that you see? Do the same for that value in the list. For a date it gives 5. Is one of them too high? Then this is it.',
      parts: ['a'],
    },
    {
      id: 'number-or-text',
      formula: '=VLOOKUP(D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7,F2:G9,2,0)',
      check:
        'Put `=ISNUMBER(D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7)` next to the value, and the same for that value in the list. Are both the same? If not, this is it.',
      ask: 'Does `=ISNUMBER(D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7)` say the same as for that value in the list?',
      parts: ['D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7'],
    },
    {
      id: 'space',
      formula: '=VLOOKUP(D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7,F2:G9,2,0)',
      check:
        'Does `=LEN(D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7)` give the number of letters that you see? Do the same for that value in the list. For a date it gives 5. Is one of them too high? Then this is it.',
      parts: ['D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7'],
    },
    {
      id: 'not-in-list',
      formula:
        '=VLOOKUP(D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7&"-"&J7&"-"&K7&"-"&L7,F2:G9,2,0)',
      check:
        'Is the value of D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7&"-"&J7&"-"&K7&"-"&L7 really in the first column of F2:G9? If not, this is it. Search there with Ctrl+F. Turn on "Match entire cell contents", or 12 is found in 1234 too. Not found, but you do see it there? Then look at "There is a space too many" first.',
      parts: [
        'D7&"-"&E7&"-"&F7&"-"&G7&"-"&H7&"-"&I7&"-"&J7&"-"&K7&"-"&L7',
        'F2:G9',
      ],
    },
    {
      id: 'not-in-list',
      formula: '=VLOOKUP(D7:D9,F2:G9,2,0)',
      check:
        'Is the value of D7:D9 really in the first column of F2:G9? If not, this is it. Search there with Ctrl+F. Turn on "Match entire cell contents", or 12 is found in 1234 too. Not found, but you do see it there? Then look at "There is a space too many" first.',
      parts: ['D7:D9', 'F2:G9'],
    },
    {
      id: 'list-moved',
      formula: '=VLOOKUP(D7,F2:H9,3,FALSE))',
      check:
        'Look at F2:H9 in the last row where the formula is. Does it still start at the first row of the list? If not, this is it.',
      ask: 'Does F2:H9 still start at the first row of the list, in the last row with this formula?',
      fix: 'In the first row with this formula, put $ in the range: `$F$2:$H$9`. Then copy it down again.',
      parts: ['F2:H9'],
    },
    {
      id: 'not-in-list',
      formula: '=VLOOKUP(\u201cD7\u201d,F2:H9,3,FALSE)',
      check:
        'Is the value of \u201cD7\u201d really in the first column of F2:H9? If not, this is it. Search there with Ctrl+F. Turn on "Match entire cell contents", or 12 is found in 1234 too. Not found, but you do see it there? Then look at "There is a space too many" first.',
      parts: ['\u201cD7\u201d', 'F2:H9'],
    },
    {
      id: 'sizes',
      formula: '=SORT(FILTER(D2:E10,F2:F9="x"))',
      program: 'sheets',
      check:
        'Count the rows of each range. D2:E10 has 9 rows and 2 columns and F2:F9 has 8 rows.',
      ask: 'Do D2:E10 and F2:F9 have the same number of rows?',
      parts: ['D2:E10', 'F2:F9'],
    },
    {
      id: 'first-column',
      formula: '=VLOOKUP(D7,F2:H9,2,0)+HLOOKUP(D8,A1:C3,2,0)',
      check:
        'Is the column you search the first one of F2:H9? If not, this is it.',
      parts: ['F2:H9', 'A1:C3'],
    },
    {
      id: 'sign',
      formula: '=VLOOKUP("a*",F2:H9,2,0)',
      check: 'Does "a*" have ~, ? or * in it?',
      parts: ['"a*"'],
    },
  ],
  // #REF!
  ref: [
    {
      id: 'deleted',
      formula: '=D7+#REF!',
      check: 'Which cell was there? An older copy of the file shows it.',
      fix: 'Type the right cell in place of #REF!.',
      parts: ['#REF!'],
    },
    {
      id: 'past-edge',
      formula: '=D7+#REF!',
      check: 'Was the formula copied up or to the left?',
      fix: 'Copy it from a cell further away, or put $ in it.',
      parts: ['#REF!'],
    },
    {
      id: 'too-large',
      formula: '=VLOOKUP(D7,F2:G9,3,FALSE)',
      check: 'The range has 2 columns, and the formula asks for column 3.',
      fix: 'Make the range larger, or the number smaller.',
      parts: ['F2:G9'],
    },
    {
      id: 'too-large',
      formula: '=HLOOKUP(D7,B1:H2,3,FALSE)',
      check: 'The range has 2 rows, and the formula asks for row 3.',
      parts: ['B1:H2'],
    },
    {
      id: 'too-large',
      formula: '=INDEX(B2:C9,12,5)',
      check:
        'B2:C9 has 8 rows, and the formula asks for row 12. B2:C9 has 2 columns, and the formula asks for column 5.',
      parts: ['B2:C9'],
    },
    {
      id: 'too-large',
      formula: '=INDEX(B2:H2,9)',
      check: 'The range has 7 columns, and the formula asks for column 9.',
      parts: ['B2:H2'],
    },
    {
      id: 'too-large',
      formula: '=INDEX(B2:H2,3,1)',
      check: 'The range has 1 row, and the formula asks for row 3.',
      parts: ['B2:H2'],
    },
    {
      id: 'too-large',
      formula: '=INDEX(Sales,12)',
      check: 'Count the rows of Sales. The formula asks for row 12.',
      parts: ['Sales'],
    },
    {
      id: 'too-large',
      formula: '=VLOOKUP(D7,F2:F9,2,FALSE)',
      check: 'The range has 1 column, and the formula asks for column 2.',
      parts: ['F2:F9'],
    },
    {
      id: 'too-large',
      formula: '=VLOOKUP(D7,F2:G9,3,FALSE)+VLOOKUP(D7,H2:J9,4,FALSE)',
      check:
        'F2:G9 has 2 columns, and the formula asks for column 3. H2:J9 has 3 columns, and the formula asks for column 4.',
      parts: ['F2:G9', 'H2:J9'],
    },
    {
      id: 'offset',
      formula: '=OFFSET(B4,-5,0)',
      check:
        'Count from B4: -5 rows down and 0 columns to the right. Below zero is up, or to the left. Is there still a cell? If not, this is it.',
      ask: 'Does OFFSET go above row 1 or to the left of column A?',
      fix: 'Make the number smaller, or start at a cell further away from the edge.',
      parts: ['OFFSET(B4,-5,0)'],
    },
    {
      id: 'offset',
      formula: '=OFFSET(',
      check:
        'Count from the first cell. Is there still a cell? If not, this is it.',
      ask: 'Does OFFSET go above row 1 or to the left of column A?',
      parts: ['OFFSET'],
    },
    {
      id: 'indirect',
      formula: '=INDIRECT("A"&D7)',
      check:
        'Calculate the text inside INDIRECT on its own: "A"&D7. Is it a real cell or sheet? If not, this is it. If it is in another file, that file has to be open.',
      ask: 'Is the text inside INDIRECT a real cell or sheet?',
      fix: 'Correct the text, or open the file.',
      parts: ['INDIRECT("A"&D7)'],
    },
    {
      id: 'indirect',
      formula: '=INDIRECT("A"&D7)',
      program: 'sheets',
      check:
        'Calculate the text inside INDIRECT on its own: "A"&D7. Is it a real cell or sheet? If not, this is it.',
      ask: 'Is the text inside INDIRECT a real cell or sheet?',
      fix: 'Correct the text.',
      parts: ['INDIRECT("A"&D7)'],
    },
    {
      id: 'indirect',
      formula: '=INDIRECT(',
      check:
        'Calculate the text inside INDIRECT on its own. Is it a real cell or sheet? If not, this is it. If it is in another file, that file has to be open.',
      ask: 'Is the text inside INDIRECT a real cell or sheet?',
      parts: ['INDIRECT'],
    },
    {
      id: 'own-cell',
      formula: '=D7',
      program: 'sheets',
      check:
        'Point at the cell. Does the message say "Circular dependency detected"?',
      ask: 'Does the message at the cell say "Circular dependency detected"?',
      fix: 'Take the cell out of the range.',
      parts: [],
    },
    {
      id: 'no-room',
      formula: '=D7',
      program: 'sheets',
      check:
        'Point at the cell. Does the message say that the result was not expanded?',
      ask: 'Does the message at the cell say that the result was not expanded?',
      fix: 'Empty the cells next to it.',
      parts: [],
    },
    {
      id: 'not-allowed',
      formula: '=IMPORTRANGE(D7,"Sheet1!A1:C9")',
      program: 'sheets',
      check:
        'Point at the cell. Is there a button "Allow access"? Or does it say that you have no permission for that file?',
      fix: 'Press the button, or ask the owner of the file to share it with you.',
      parts: ['IMPORTRANGE(D7,"Sheet1!A1:C9")'],
    },
    {
      id: 'too-large',
      formula: '=INDEX(F:F,2000000)',
      check:
        'The range has 1,048,576 rows, and the formula asks for row 2000000.',
      parts: ['F:F'],
    },
    {
      id: 'too-large',
      formula: '=INDEX(F2:F2001,3000)',
      check: 'The range has 2,000 rows, and the formula asks for row 3000.',
      parts: ['F2:F2001'],
    },
  ],
  // #VALUE!
  value: [
    {
      id: 'text-as-number',
      formula: '=D7*2',
      check:
        'Put `=D7+0` next to it. Does it show #VALUE! too? A text such as "5" doesn\'t, because it is read as a number.',
      ask: 'Does `=D7+0` show #VALUE! too?',
      fix: 'Make it a number. SUM would skip it, so the total would be too low without an error.',
      parts: ['D7'],
    },
    {
      id: 'date-text',
      formula: '=D7*2',
      check:
        "Put `=D7+0` next to it. Does it show #VALUE!? Then the date is written in a way that this sheet can't read.",
      ask: 'Does `=D7+0` show #VALUE! too?',
      fix: 'Make it a real date. The date and number fixer can help with a column.',
      parts: ['D7'],
    },
    {
      id: 'looks-empty',
      formula: '=D7*2',
      check:
        'Does `=LEN(D7)` give more than 0? Then there is a space in it. Or is there a formula in it that gives ""? That is a text too.',
      fix: 'Empty the cell with Delete, or let the formula give 0.',
      parts: ['D7'],
    },
    {
      id: 'text-as-number',
      formula: '=D7*E7',
      check:
        'Put `=D7+0` next to it, and do the same for each cell. Which one shows #VALUE! too? A text such as "5" doesn\'t, because it is read as a number.',
      ask: 'Does `=D7+0` show #VALUE! too?',
      parts: ['D7', 'E7'],
    },
    {
      id: 'array',
      formula: '=SUM(D2:D9*E2:E9)',
      check:
        'Do you have Excel 2019 or older? Does it work when you press Ctrl+Shift+Enter?',
      fix: 'Enter it that way.',
      parts: ['D2:D9*E2:E9'],
    },
    {
      id: 'text-as-number',
      formula: '=D:D*2',
      check:
        'Put the cell + 0 next to it. Does it show #VALUE! too? A text such as "5" doesn\'t, because it is read as a number.',
      ask: 'Does the cell + 0 show #VALUE! too?',
      parts: ['D:D'],
    },
    {
      id: 'looks-empty',
      formula: '=D:D*2',
      check:
        'Does LEN of the cell give more than 0? Then there is a space in it. Or is there a formula in it that gives ""? That is a text too.',
      parts: ['D:D'],
    },
    {
      id: 'one-cell',
      formula: '=EDATE(D2:D9,1)',
      check:
        'EDATE takes one cell in that place. Is D2:D9 meant to be one cell? If not, this is it.',
      fix: 'Write one cell and copy the formula down. In Excel 2021 or newer, +D2:D9 works too.',
      parts: ['D2:D9'],
    },
    {
      id: 'one-cell',
      formula: '=WORKDAY(D2,E2:E9,F2:F9)',
      check:
        'WORKDAY takes one cell in that place. Is E2:E9 meant to be one cell? If not, this is it.',
      fix: 'Write one cell and copy the formula down. In Excel 2021 or newer, +E2:E9 works too.',
      parts: ['E2:E9'],
    },
    {
      id: 'real-date',
      formula: '=DATEVALUE(D7)',
      check: 'Does `=ISNUMBER(D7)` give TRUE? DATEVALUE only takes a text.',
      fix: 'Leave DATEVALUE out, and use the cell itself.',
      parts: ['DATEVALUE(D7)'],
    },
    {
      id: 'date-text',
      formula: '=DATEVALUE(D7)',
      check:
        "Put `=D7+0` next to it. Does it show #VALUE!? Then the date is written in a way that this sheet can't read.",
      ask: 'Does `=D7+0` show #VALUE! too?',
      fix: 'Make it a real date, and leave DATEVALUE out. The date and number fixer can help with a column.',
      parts: ['D7'],
    },
    {
      id: 'not-in-text',
      formula: '=FIND("x",D7)',
      check: 'Is "x" in D7, with the same capital letters? If not, this is it.',
      fix: 'Use SEARCH, which takes any letter case, or check first with ISNUMBER.',
      parts: ['FIND("x",D7)'],
    },
    {
      id: 'not-in-text',
      formula: '=SEARCH("x",D7)',
      check: 'Is "x" in D7? If not, this is it.',
      fix: 'Check first with ISNUMBER.',
      parts: ['SEARCH("x",D7)'],
    },
    {
      id: 'not-in-text',
      formula: '=FIND("x")',
      check:
        'Is the text in the cell, with the same capital letters? If not, this is it.',
      parts: ['FIND'],
    },
    {
      id: 'not-in-text',
      formula: '=FIND("a",D7)+FIND("b",D7)+FIND("c",D7)+FIND("d",D7)',
      check:
        'Are "a", "b" and "c" in D7, and in the right order, with the same capital letters? If not, this is it.',
      parts: ['FIND("a",D7)', 'FIND("b",D7)', 'FIND("c",D7)'],
    },
    {
      id: 'sizes',
      formula: '=SUMIFS(C2:C10,D2:D11,"x")',
      check:
        'Count the rows of each range. C2:C10 has 9 rows and D2:D11 has 10 rows.',
      ask: 'Do the ranges have the same number of rows?',
      fix: 'Give them the same first and last row.',
      parts: ['C2:C10', 'D2:D11'],
    },
    {
      id: 'sizes',
      formula: '=SUMIFS(C2:C10,D2:D11,"x")',
      program: 'sheets',
      check:
        'Count the rows of each range. C2:C10 has 9 rows and D2:D11 has 10 rows. In Google Sheets the error can be another one.',
      ask: 'Do the ranges have the same number of rows?',
      fix: 'Give them the same first and last row.',
      parts: ['C2:C10', 'D2:D11'],
    },
    {
      id: 'sizes',
      formula: '=SUMIFS(C2:C10,D2:D10,"x",E2:E11,"y")',
      check:
        'Count the rows of each range. C2:C10 has 9 rows, D2:D10 has 9 rows and E2:E11 has 10 rows.',
      ask: 'Do the ranges have the same number of rows?',
      parts: ['C2:C10', 'D2:D10', 'E2:E11'],
    },
    {
      id: 'sizes',
      formula: '=SUMPRODUCT(D2:D9,E2:E9,F2:F8)',
      check:
        'Count the rows of each range. D2:D9 has 8 rows, E2:E9 has 8 rows and F2:F8 has 7 rows.',
      ask: 'Do the ranges have the same number of rows?',
      parts: ['D2:D9', 'E2:E9', 'F2:F8'],
    },
    {
      id: 'sizes',
      formula: '=FILTER(D2:F9,E2:E8="x")',
      check:
        'Count the rows of each range. D2:F9 has 8 rows and 3 columns and E2:E8 has 7 rows.',
      ask: 'Do the ranges have the same number of rows?',
      parts: ['D2:F9', 'E2:E8'],
    },
    {
      id: 'sizes',
      formula: '=SUMPRODUCT(D2:D9,Table1[Total])',
      check: 'Count the rows of each range.',
      ask: 'Do the ranges have the same number of rows?',
      parts: ['D2:D9', 'Table1[Total]'],
    },
    {
      id: 'below-one',
      formula: '=VLOOKUP(D7,F2:H9,0,FALSE)',
      check:
        'Is the column number 0 or negative? Does `=LEN(D7)` give more than 255?',
      fix: 'Correct the number, or look for a shorter part.',
      parts: ['D7'],
    },
    {
      id: 'below-one',
      formula: '=HLOOKUP(D7,B1:H3,5,FALSE)',
      check:
        'Is the row number 0 or negative? Does `=LEN(D7)` give more than 255?',
      parts: ['D7'],
    },
    {
      id: 'below-one',
      formula: '=HLOOKUP(D7,B1:H3,5,FALSE)',
      program: 'sheets',
      check:
        'B1:H3 has 3 rows, and the formula asks for row 5. Is that the row you want? If not, this is it.',
      ask: 'Does B1:H3 have a row 5?',
      fix: 'Make the range larger, or the number smaller.',
      parts: ['B1:H3'],
    },
    {
      id: 'below-one',
      formula: '=HLOOKUP(D7,B1:H3,E1,FALSE)',
      program: 'sheets',
      check:
        'Is the row number 0 or negative? Does `=LEN(D7)` give more than 255?',
      fix: 'Correct the number, or look for a shorter part.',
      parts: ['D7'],
    },
    {
      id: 'below-one',
      formula: '=VLOOKUP(D7,B1:H3,9,FALSE)',
      program: 'sheets',
      check:
        'Is the column number 0 or negative? Does `=LEN(D7)` give more than 255?',
      parts: ['D7'],
    },
    {
      id: 'below-one',
      formula: '=MATCH(D7,F2:F9,0)',
      check: 'Does `=LEN(D7)` give more than 255?',
      fix: 'Look for a shorter part.',
      parts: ['D7'],
    },
    {
      id: 'long-condition',
      formula: '=COUNTIF(D2:D9,E7)',
      check: 'Does `=LEN(E7)` give more than 255?',
      fix: 'Look for a shorter part, with * behind it.',
      parts: ['E7'],
    },
    {
      id: 'closed-file',
      formula: '=COUNTIF([Sales.xlsx]May!D2:D9,"x")',
      check: 'Does it work when that file is open?',
      fix: 'Open it, or use SUMPRODUCT.',
      parts: ['COUNTIF([Sales.xlsx]May!D2:D9,"x")'],
    },
  ],
  // #NAME?
  name: [
    {
      id: 'curly',
      formula: '=IF(D7=\u201cPaid\u201d,1,0)',
      check:
        'There is a curly quote at character 8. Was it copied from a document or a website?',
      ask: 'Is the formula copied from a document or a website, with curly quotes?',
      fix: 'Type the quotes again.',
      parts: ['\u201c', '\u201d'],
    },
    {
      id: 'colon',
      formula: '=SUM(D7D9)',
      check: 'Should it be D7:D9?',
      fix: 'Add the colon.',
      parts: ['D7D9'],
    },
    {
      id: 'misspelled',
      formula: '=GETVAT(D7)',
      check: 'Is GETVAT the right name? If not, this is it.',
      fix: 'Correct the name.',
      parts: ['GETVAT'],
    },
    {
      id: 'add-in',
      formula: '=GETVAT(D7)',
      check: 'Did GETVAT come with an add-in or a macro?',
      fix: 'Turn it on in File, Options, Add-ins.',
      parts: ['GETVAT'],
    },
    {
      id: 'misspelled',
      formula: '=GETVAT(D7)+GETTAX(D8)',
      check: 'Are GETVAT and GETTAX the right names? If not, this is it.',
      parts: ['GETVAT', 'GETTAX'],
    },
    {
      id: 'misspelled',
      formula: '=GETVAT(D7)+GETTAX(D8)+GETPAY(D9)+GETSUM(D10)',
      check:
        'Are GETVAT, GETTAX and GETPAY the right names? If not, this is it.',
      parts: ['GETVAT', 'GETTAX', 'GETPAY'],
    },
    {
      id: 'misspelled',
      formula: '=VLOKUP(D7,F2:H9,3,FALSE)',
      check:
        'Is VLOKUP the right name? If not, this is it. Did you mean VLOOKUP?',
      parts: ['VLOKUP'],
    },
    {
      id: 'misspelled',
      formula: '=SUMIFF(D7:D9,1)',
      check:
        'Is SUMIFF the right name? If not, this is it. Did you mean SUMIF or SUMIFS?',
      parts: ['SUMIFF'],
    },
    {
      id: 'newer',
      formula: '=XLOOKUP(D7,F2:F9,G2:G9)',
      check:
        'XLOOKUP came with Excel 2021. Which version do you have? Look in File, then Account.',
      ask: 'Is XLOOKUP in the version that you have?',
      fix: 'Use another function. INDEX with MATCH does what XLOOKUP does.',
      parts: ['XLOOKUP'],
    },
    {
      id: 'newer',
      formula: '=XMATCH(D7,F2:F9)',
      check:
        'XMATCH came with Excel 2021. Which version do you have? Look in File, then Account.',
      ask: 'Is XMATCH in the version that you have?',
      parts: ['XMATCH'],
    },
    {
      id: 'newer',
      formula: '=IFS(D7>9,"high",TRUE,"low")',
      check:
        'IFS came with Excel 2019. Which version do you have? Look in File, then Account.',
      ask: 'Is IFS in the version that you have?',
      fix: 'Use another function.',
      parts: ['IFS'],
    },
    {
      id: 'newer',
      formula: '=COUNTUNIQUE(D2:D9)',
      check: "COUNTUNIQUE is in Google Sheets, and isn't in Excel.",
      ask: 'Is COUNTUNIQUE in the version that you have?',
      parts: ['COUNTUNIQUE'],
    },
    {
      id: 'newer',
      formula: '=COUNTUNIQUE(D2:D9)+IFS(D7>9,1,TRUE,2)',
      check:
        "COUNTUNIQUE is in Google Sheets, and isn't in Excel. IFS came with Excel 2019. Which version do you have? Look in File, then Account.",
      ask: 'Is COUNTUNIQUE in the version that you have?',
      parts: ['COUNTUNIQUE', 'IFS'],
    },
    {
      id: 'newer',
      formula: '=TEXTSPLIT(D7,",")',
      check:
        'TEXTSPLIT came with Excel 2024. Which version do you have? Look in File, then Account.',
      ask: 'Is TEXTSPLIT in the version that you have?',
      parts: ['TEXTSPLIT'],
    },
    {
      id: 'newer',
      formula: '=RANDARRAY(5)',
      check:
        'RANDARRAY came with Excel 2021. Which version do you have? Look in File, then Account.',
      ask: 'Is RANDARRAY in the version that you have?',
      parts: ['RANDARRAY'],
    },
    {
      id: 'newer',
      formula: '=TEXTSPLIT(D7,",")',
      program: 'sheets',
      check: "TEXTSPLIT is in Excel, and isn't in Google Sheets.",
      ask: 'Is TEXTSPLIT in the version that you have?',
      fix: 'Use another function.',
      parts: ['TEXTSPLIT'],
    },
    {
      id: 'newer',
      formula: '=SORT(UNIQUE(FILTER(D2:D9,TEXTJOIN(",",TRUE,E2:E9)="x")))',
      check:
        'SORT came with Excel 2021. UNIQUE came with Excel 2021. FILTER came with Excel 2021. Which version do you have? Look in File, then Account.',
      ask: 'Is SORT in the version that you have?',
      parts: ['SORT', 'UNIQUE', 'FILTER'],
    },
    {
      id: 'no-quotes',
      formula: '=IF(D7=Open,1,0)',
      check: 'Is Open a text? Or a name that someone made for a range?',
      fix: 'Write "Open".',
      parts: ['Open'],
    },
    {
      id: 'named-range',
      formula: '=IF(D7=Open,1,0)',
      check:
        'Is Open in the list of names? Look in Formulas, then Name Manager. If not, this is it.',
      fix: 'Correct the name, or make it again.',
      parts: ['Open'],
    },
    {
      id: 'no-quotes',
      formula: '=IF(D7=Open,Yes,0)',
      check: 'Are Open and Yes texts? Or names that someone made for a range?',
      fix: 'Write "Open" and "Yes".',
      parts: ['Open', 'Yes'],
    },
    {
      id: 'named-range',
      formula: '=IF(D7=Open,Yes,0)',
      check:
        'Are Open and Yes in the list of names? Look in Formulas, then Name Manager. If not, this is it.',
      fix: 'Correct the names, or make them again.',
      parts: ['Open', 'Yes'],
    },
    {
      id: 'named-range',
      formula: '=SUM(Sales)',
      program: 'sheets',
      check:
        'Is Sales in the list of names? Look in Data, then Named ranges. If not, this is it.',
      fix: 'Correct the name, or make it again.',
      parts: ['Sales'],
    },
    {
      id: 'named-range',
      formula: '=SUM(Sales,Costs,Taxes,Fees)',
      program: 'sheets',
      check:
        'Are Sales, Costs and Taxes in the list of names? Look in Data, then Named ranges. If not, this is it.',
      fix: 'Correct the names, or make them again.',
      parts: ['Sales', 'Costs', 'Taxes'],
    },
    {
      id: 'no-quotes',
      formula: '=SUM(Sales,Costs,Taxes,Fees)',
      program: 'sheets',
      check:
        'Are Sales, Costs and Taxes texts? Or names that someone made for a range?',
      fix: 'Write "Sales", "Costs" and "Taxes".',
      parts: ['Sales', 'Costs', 'Taxes'],
    },
    {
      id: 'sheet-quotes',
      formula: '=Sales May!B7',
      check:
        'Is Sales May the name of a sheet? With a space, or a number in front, it needs quotes.',
      fix: "Write 'Sales May'!B7.",
      parts: ['Sales May!B7'],
    },
    {
      id: 'sheet-quotes',
      formula: '=SUM(2026!B2:B9)',
      check:
        'Is 2026 the name of a sheet? With a space, or a number in front, it needs quotes.',
      fix: "Write '2026'!B2:B9.",
      parts: ['2026!B2:B9'],
    },
    {
      id: 'sheet-quotes',
      formula: '=Sales  May!$B$7+Open',
      check:
        'Is Sales  May the name of a sheet? With a space, or a number in front, it needs quotes.',
      fix: "Write 'Sales  May'!$B$7.",
      parts: ['Sales  May!$B$7'],
    },
  ],
  // #DIV/0!
  div0: [
    {
      id: 'divide',
      formula: '=D7/E8',
      check: 'Look at E8. Is it 0 or empty?',
      ask: 'Is E8 0 or empty?',
      fix: 'Fill it in. If it may be empty, say what should show then: `=IF(E8=0,"",D7/E8)`. That "" is a text, so a calculation with + that uses this cell gives #VALUE!.',
      parts: ['E8'],
    },
    {
      id: 'divide',
      formula: '=D7/E8+D8/F8',
      check: 'Look at E8 and F8. Is one of them 0 or empty?',
      ask: 'Is E8 or F8 0 or empty?',
      parts: ['E8', 'F8'],
    },
    {
      id: 'divide',
      formula: '=D7/SUM(E2:E9)',
      check: 'Look at SUM(E2:E9). Is it 0 or empty?',
      ask: 'Is SUM(E2:E9) 0 or empty?',
      fix: 'Find out why it is 0. If it may be 0, say what should show then: `=IF(SUM(E2:E9)=0,"",D7/SUM(E2:E9))`. That "" is a text, so a calculation with + that uses this cell gives #VALUE!.',
      parts: ['SUM(E2:E9)'],
    },
    {
      id: 'divide',
      formula: '=D7/0',
      check:
        'The formula divides by a typed 0, in D7/0. That always gives this error.',
      ask: 'Should it really divide by 0?',
      fix: 'Put the right number or cell there.',
      parts: ['0'],
    },
    {
      id: 'divide',
      formula: '=MOD(D7,E7)+D8/F8',
      check: 'Look at E7 and F8. Is one of them 0 or empty?',
      ask: 'Is E7 or F8 0 or empty?',
      fix: 'Fill it in. If it may be empty, say what should show then: `=IF(E7=0,"",MOD(D7,E7))`. That "" is a text, so a calculation with + that uses this cell gives #VALUE!.',
      parts: ['E7', 'F8'],
    },
    {
      id: 'divide',
      formula: '=IFS(B2<>0,D7/B2)',
      check: 'Look at B2. Is it 0 or empty?',
      ask: 'Is B2 0 or empty?',
      fix: 'Fill it in. If it may be empty, say what should show then: `=IF(B2=0,"",D7/B2)`. That "" is a text, so a calculation with + that uses this cell gives #VALUE!.',
      parts: ['B2'],
    },
    {
      id: 'average',
      formula: '=AVERAGE(D2:D9)',
      check:
        "Does D2:D9 have a number? If not, this is it. Numbers that are text don't count.",
      fix: 'Correct the range or the numbers.',
      parts: ['AVERAGE(D2:D9)'],
    },
    {
      id: 'average',
      formula: '=AVERAGEIF(D2:D9,"x",E2:E9)',
      check:
        "Does E2:E9 have a number? Does a row fit the condition? If not, this is it. Numbers that are text don't count.",
      fix: 'Correct the range, the condition or the numbers.',
      parts: ['AVERAGEIF(D2:D9,"x",E2:E9)'],
    },
    {
      id: 'average',
      formula: '=AVERAGEIF(D2:D9,">5")',
      check:
        "Does D2:D9 have a number? Does a row fit the condition? If not, this is it. Numbers that are text don't count.",
      parts: ['AVERAGEIF(D2:D9,">5")'],
    },
    {
      id: 'average',
      formula: '=AVERAGEIFS(E2:E9,D2:D9,"x")',
      check:
        "Does E2:E9 have a number? Does a row fit the condition? If not, this is it. Numbers that are text don't count.",
      parts: ['AVERAGEIFS(E2:E9,D2:D9,"x")'],
    },
    {
      id: 'average',
      formula: '=AVERAGE(E2:E9)+AVERAGEIF(D2:D9,">5")',
      check:
        "Does E2:E9 have a number? Does a row fit the condition? If not, this is it. Numbers that are text don't count.",
      parts: ['AVERAGE(E2:E9)', 'AVERAGEIF(D2:D9,">5")'],
    },
    {
      id: 'average',
      formula: '=AVERAGE()',
      check:
        "Does the range have a number? If not, this is it. Numbers that are text don't count.",
      parts: ['AVERAGE'],
    },
    {
      id: 'divide',
      formula: '=ROUND(D7/E7;2)',
      program: 'sheets',
      check: 'Look at E7. Is it 0 or empty?',
      ask: 'Is E7 0 or empty?',
      fix: 'Fill it in. If it may be empty, say what should show then: `=IF(E7=0;"";D7/E7)`. That "" is a text, so a calculation with + that uses this cell gives #VALUE!.',
      parts: ['E7'],
    },
    {
      id: 'divide',
      formula: '=D7/E7+D7/E7',
      check: 'Look at E7. Is it 0 or empty?',
      ask: 'Is E7 0 or empty?',
      fix: 'Fill it in. If it may be empty, say what should show then: `=IF(E7=0,"",D7/E7)`. That "" is a text, so a calculation with + that uses this cell gives #VALUE!.',
      parts: ['E7'],
    },
    {
      id: 'divide',
      formula: '=(D7/E7)/(D8/E8)',
      check: 'Look at E7, (D8/E8) and E8. Is one of them 0 or empty?',
      ask: 'Is E7 or (D8/E8) or E8 0 or empty?',
      parts: ['E7', '(D8/E8)', 'E8'],
    },
    {
      id: 'divide',
      formula: '=D7/-E7',
      check: 'Look at -E7. Is it 0 or empty?',
      ask: 'Is -E7 0 or empty?',
      fix: 'Fill it in. If it may be empty, say what should show then: `=IF(-E7=0,"",D7/-E7)`. That "" is a text, so a calculation with + that uses this cell gives #VALUE!.',
      parts: ['-E7'],
    },
    {
      id: 'divide',
      formula: '=D7/E7%',
      check: 'Look at E7%. Is it 0 or empty?',
      ask: 'Is E7% 0 or empty?',
      fix: 'Fill it in. If it may be empty, say what should show then: `=IF(E7%=0,"",D7/E7%)`. That "" is a text, so a calculation with + that uses this cell gives #VALUE!.',
      parts: ['E7%'],
    },
    {
      id: 'divide',
      formula: '=MOD(D8,E8)+D7/E7+QUOTIENT(D9,E9)',
      check: 'Look at E8, E7 and E9. Is one of them 0 or empty?',
      ask: 'Is E8 or E7 or E9 0 or empty?',
      fix: 'Fill it in. If it may be empty, say what should show then: `=IF(E8=0,"",MOD(D8,E8))`. That "" is a text, so a calculation with + that uses this cell gives #VALUE!.',
      parts: ['E8', 'E7', 'E9'],
    },
    {
      id: 'divide',
      formula: '=D7/E8/MOD(E7,F7)',
      check: 'Look at E8, MOD(E7,F7) and F7. Is one of them 0 or empty?',
      ask: 'Is E8 or MOD(E7,F7) or F7 0 or empty?',
      parts: ['E8', 'MOD(E7,F7)', 'F7'],
    },
  ],
  // #NUM!
  num: [
    {
      id: 'dates-turned',
      formula: '=DATEDIF(D7,E7,"d")',
      check: 'Which date is later, D7 or E7?',
      fix: 'Put the earlier date first.',
      parts: ['DATEDIF(D7,E7,"d")'],
    },
    {
      id: 'dates-turned',
      formula: '=DATEDIF(D7',
      check: 'Which date is later?',
      parts: ['DATEDIF'],
    },
    {
      id: 'root',
      formula: '=SQRT(D7)',
      check: 'Is D7 below zero?',
      fix: 'Check why it is negative.',
      parts: ['D7'],
    },
    {
      id: 'root',
      formula: '=LN(D7)',
      check: "Is D7 below zero? For LN and LOG, 0 isn't possible either.",
      parts: ['D7'],
    },
    {
      id: 'root',
      formula: '=LOG(D7,2)+SQRT(E7)',
      check: "Is D7 or E7 below zero? For LN and LOG, 0 isn't possible either.",
      parts: ['D7', 'E7'],
    },
    {
      id: 'root',
      formula: '=SQRT(D7)+SQRT(E7)+SQRT(F7)+SQRT(G7)',
      check: 'Is D7 or E7 or F7 below zero?',
      parts: ['D7', 'E7', 'F7'],
    },
    {
      id: 'root',
      formula: '=SQRT()',
      check: 'Is the number below zero?',
      parts: [],
    },
    {
      id: 'more-than-there-is',
      formula: '=LARGE(D2:D9,20)',
      check: 'How many numbers are in D2:D9? The formula asks for number 20.',
      fix: 'Ask for a place that exists.',
      parts: ['LARGE(D2:D9,20)'],
    },
    {
      id: 'more-than-there-is',
      formula: '=SMALL(D2:D9,E7)',
      check: 'How many numbers are in D2:D9?',
      parts: ['SMALL(D2:D9,E7)'],
    },
    {
      id: 'more-than-there-is',
      formula: '=LARGE()',
      check: 'How many numbers are in the range?',
      parts: ['LARGE'],
    },
    {
      id: 'percentile',
      formula: '=PERCENTILE(D2:D9,90)',
      check: 'Is 90 between 0 and 1? If not, this is it.',
      fix: 'For 90 percent, write 0.9 or 90%.',
      parts: ['PERCENTILE(D2:D9,90)'],
    },
    {
      id: 'percentile',
      formula: '=PERCENTILE.INC(D2:D9,E7)',
      check: 'Is E7 between 0 and 1? If not, this is it.',
      parts: ['PERCENTILE.INC(D2:D9,E7)'],
    },
    {
      id: 'percentile',
      formula: '=PERCENTILE.EXC(D2:D9,-0.1)',
      check: 'Is -0.1 larger than 0 and smaller than 1? If not, this is it.',
      parts: ['PERCENTILE.EXC(D2:D9,-0.1)'],
    },
    {
      id: 'percentile',
      formula: '=PERCENTILE(D2:D9)',
      check: 'Is the second part between 0 and 1? If not, this is it.',
      parts: ['PERCENTILE(D2:D9)'],
    },
    {
      id: 'no-answer',
      formula: '=IRR(D2:D9)',
      check: 'Is there at least one amount in and one out? If not, this is it.',
      fix: 'Correct the amounts, or give it a first guess.',
      parts: ['IRR(D2:D9)'],
    },
    {
      id: 'too-big',
      formula: '=IRR(D2:D9)',
      check:
        'Calculate the inner parts one at a time. Which one is very large, or has a year below 0 or over 9999?',
      ask: 'Is an inner part very large, or a date before the year 0 or after 9999?',
      fix: 'Correct that part. A year such as 1850 gives no error in Excel: it becomes 3750.',
      parts: [],
    },
    {
      id: 'no-answer',
      formula: '=XIRR(D2:D9,E2:E9)',
      program: 'sheets',
      check:
        'Is there at least one amount in and one out? Are there as many dates as amounts, and is none before the first one? If not, this is it.',
      fix: 'Correct the amounts, or give it a first guess.',
      parts: ['XIRR(D2:D9,E2:E9)'],
    },
    {
      id: 'too-big',
      formula: '=XIRR(D2:D9,E2:E9)',
      program: 'sheets',
      check:
        'Calculate the inner parts one at a time. Which one is very large, or has a year below 0 or over 9999?',
      ask: 'Is an inner part very large, or a date before the year 0 or after 9999?',
      fix: 'Correct that part.',
      parts: [],
    },
    {
      id: 'percentile',
      formula: '=POWER(PERCENTILE(D2:D9,1.5),0.5)',
      check: 'Is 1.5 between 0 and 1? If not, this is it.',
      parts: ['PERCENTILE(D2:D9,1.5)'],
    },
    {
      id: 'root',
      formula: '=POWER(PERCENTILE(D2:D9,1.5),0.5)',
      check: 'Is PERCENTILE(D2:D9,1.5) below zero?',
      parts: ['PERCENTILE(D2:D9,1.5)'],
    },
  ],
  // #NULL!
  null: [
    {
      id: 'crossing',
      formula: '=SUM(D1:D9 F1:F9)',
      check: 'Look at the space between D1:D9 and F1:F9. Was a comma meant?',
      ask: 'Was the space between D1:D9 and F1:F9 meant to be a comma?',
      fix: 'Type the comma, or the colon.',
      parts: ['D1:D9 F1:F9'],
    },
  ],
  // #SPILL!
  spill: [
    {
      id: 'whole-column',
      formula: '=VLOOKUP(D:D,F2:H9,3,FALSE)',
      check: 'Did you mean only the cell of D:D on the same row?',
      fix: 'Write that one cell, or @D:D.',
      parts: ['D:D'],
    },
    {
      id: 'in-the-way',
      formula: '=D:D*2',
      check:
        'Select the cell. The dashed line shows where the answers go. Is a cell in it filled?',
      ask: 'Is a cell inside the dashed line filled?',
      fix: 'Empty those cells.',
      parts: [],
    },
    {
      id: 'in-table',
      formula: '=D:D*2',
      check: 'Is the formula inside an Excel table?',
      fix: 'Move it out of the table, or turn the table into a range.',
      parts: [],
    },
    {
      id: 'merged',
      formula: '=D:D*2',
      check: 'Is there a merged cell inside the dashed line?',
      fix: 'Unmerge it.',
      parts: [],
    },
    {
      id: 'no-space',
      formula: '=SEQUENCE(RANDBETWEEN(1,9))',
      check:
        'Is the formula near the last row or column? Does it have RANDARRAY or RANDBETWEEN inside SEQUENCE?',
      fix: 'Move it up or to the left, or fix the size.',
      parts: ['SEQUENCE(RANDBETWEEN(1,9))'],
    },
    {
      id: 'no-space',
      formula: '=UNIQUE(D2:D9)',
      check: 'Is the formula near the last row or column?',
      parts: ['UNIQUE(D2:D9)'],
    },
  ],
  // #CALC!
  calc: [
    {
      id: 'filter-empty',
      formula: '=FILTER(D2:D9,E2:E9="x")',
      check: 'Is there a row that fits the condition? If not, this is it.',
      fix: 'Change the condition, or say what should show in the third part.',
      parts: ['FILTER(D2:D9,E2:E9="x")'],
    },
    {
      id: 'filter-empty',
      formula: '=SORT(FILTER(D2:D9,E2:E9="x"))',
      check: 'Is there a row that fits the condition? If not, this is it.',
      fix: 'Change the condition.',
      parts: ['FILTER(D2:D9,E2:E9="x")'],
    },
    {
      id: 'list-in-list',
      formula: '=LAMBDA(x,x+1)',
      check:
        'Does each part give one value? Does the LAMBDA have its values behind it, as in `=LAMBDA(x,x+1)(5)`? If not, this is it.',
      fix: 'Put the values behind the LAMBDA.',
      parts: ['LAMBDA(x,x+1)'],
    },
    {
      id: 'list-in-list',
      formula: '=MAP(D2:D9,LAMBDA(a,SEQUENCE(a)))',
      check: 'Does each part give one value? If not, this is it.',
      fix: 'Work it out in two cells.',
      parts: ['SEQUENCE(a)'],
    },
    {
      id: 'list-in-list',
      formula: '=MAP(D2:D9,LAMBDA(a,SEQUENCE(a)))+SUM(LAMBDA(x,x+1))',
      check:
        'Does each part give one value? Does the LAMBDA have its values behind it, as in `=LAMBDA(x,x+1)(5)`? If not, this is it.',
      fix: 'Put the values behind the LAMBDA. Work it out in two cells.',
      parts: ['LAMBDA(x,x+1)', 'SEQUENCE(a)'],
    },
  ],
  // #ERROR!
  error: [
    {
      id: 'unclosed',
      formula: '=SUM(D2:D9)',
      program: 'sheets',
      check:
        'The tool can read the formula as it is here. Is the one in the cell exactly the same?',
      fix: 'Correct what differs.',
      parts: [],
    },
    {
      id: 'wrong-sign',
      formula: '=SUM(D2:D9)',
      program: 'sheets',
      check: 'Does another formula in this file use ; or ,?',
      fix: 'Use the same one. It follows the country in File, then Settings.',
      parts: [],
    },
    {
      id: 'unclosed',
      formula: '=SUM(D2:D9',
      program: 'sheets',
      check: 'The parenthesis at character 5 is never closed.',
      fix: 'Correct it there.',
      parts: ['('],
    },
    {
      id: 'unclosed',
      formula: '=SUM(D2:D9))',
      program: 'sheets',
      check: 'The closing parenthesis at character 12 is one too many.',
      parts: [')'],
    },
    {
      id: 'unclosed',
      formula: '=',
      program: 'sheets',
      check: 'There is nothing after the "=".',
      parts: ['='],
    },
    {
      id: 'unclosed',
      formula: '=D7+',
      program: 'sheets',
      check: 'Something is missing after the + at character 4.',
      parts: ['+'],
    },
    {
      id: 'unclosed',
      formula: '="abc',
      program: 'sheets',
      check: 'The quote at character 2 is never closed.',
      parts: ['"'],
    },
    {
      id: 'crossing',
      formula: '=SUM(D1:D9 F1:F9)',
      program: 'sheets',
      check: 'Look at the space between D1:D9 and F1:F9. Was a comma meant?',
      ask: 'Was the space between D1:D9 and F1:F9 meant to be a comma?',
      fix: 'Type the comma, or the colon.',
      parts: ['D1:D9 F1:F9'],
    },
  ],
  // #####
  hashes: [
    {
      id: 'narrow',
      formula: '',
      check:
        'Make the column wider: double-click the line on the right of its letter. Do the numbers show now?',
      ask: 'Do the numbers show when the column is wider?',
      fix: 'Nothing else is needed.',
      parts: [],
    },
    {
      id: 'negative',
      formula: '',
      check: 'Set the cell to Number. Is it below zero?',
      ask: 'Is the cell below zero when you set it to Number?',
      fix: 'Put the earlier date first.',
      parts: [],
    },
  ],
  // Circular
  circular: [
    {
      id: 'own-cell',
      formula: '=SUM(D1:D9)',
      check:
        'In which cell is the formula? Fill it in at "In cell", and the tool looks whether it is in one of the ranges.',
      fix: 'Take the cell out of the range.',
      parts: ['D1:D9'],
    },
    {
      id: 'each-other',
      formula: '=SUM(D1:D9)',
      check:
        'Formulas, then Error Checking, then Circular References names a cell. Does its formula use this one?',
      ask: 'Does another cell of the formula use this one?',
      fix: 'Decide which of the two is worked out first.',
      parts: [],
    },
    {
      id: 'each-other',
      formula: '=SUM(D1:D9)',
      program: 'sheets',
      check:
        'Point at the cell, and look at each cell of the formula. Does one of them use this one?',
      ask: 'Does another cell of the formula use this one?',
      fix: 'Decide which of the two is worked out first.',
      parts: [],
    },
  ],
  // As text
  text: [
    {
      id: 'sign-in-front',
      formula: "'=SUM(D1:D9)",
      check: 'There is an apostrophe before the = here. Is it in the cell too?',
      fix: 'Take it away.',
      parts: [],
    },
    {
      id: 'sign-in-front',
      formula: ' =SUM(D1:D9)',
      check: 'There is a space before the = here. Is it in the cell too?',
      parts: [],
    },
    {
      id: 'set-to-text',
      formula: '=IF(D7="a ="," =",1)',
      check: 'Does the box with the kind of cell say Text?',
      fix: 'Set it to General. Then press F2 and Enter.',
      parts: [],
    },
    {
      id: 'sign-in-front',
      formula: '=IF(D7="a ="," =",1)',
      check:
        "Is there a space or an apostrophe before the =? The formula bar shows it, and the cell doesn't.",
      parts: [],
    },
    {
      id: 'shows-formulas',
      formula: '=IF(D7="a ="," =",1)',
      check: 'Do all cells show their formulas?',
      fix: 'Press Ctrl+` once, or choose Show Formulas in the menu Formulas.',
      parts: [],
    },
    {
      id: 'set-to-text',
      formula: '=SUM(D1:D9)',
      program: 'sheets',
      check: 'Does Format, then Number say Plain text?',
      fix: 'Set it to Automatic, and type the formula again.',
      parts: [],
    },
    {
      id: 'shows-formulas',
      formula: '=SUM(D1:D9)',
      program: 'sheets',
      check: 'Do all cells show their formulas?',
      fix: 'Press Ctrl+` once, or choose View, Show, Formulas.',
      parts: [],
    },
    {
      id: 'unclosed',
      formula: '=SUM(D1:D9',
      check: 'The parenthesis at character 5 is never closed.',
      fix: 'Correct it there.',
      parts: ['('],
    },
  ],
};

describe.each(Object.entries(SAYS))('%s', (error, rows) => {
  test.each(rows)('$id for $formula', (row) => {
    const { id, formula, program = 'excel', ...says } = row;
    const found = find(id, error, formula, program);
    expect(found).toMatchObject(says);
    // The short question is a sentence of the check, unless the table has another one.
    if (!says.ask) expect(says.check).toContain(found.ask);
  });
});

// The same sentences about other parts: [error, id, formula, program, parts].
const NAMES = [
  ['na', 'first-column', '=VLOOKUP(', 'excel', []],
  ['na', 'sign', '=VLOOKUP(', 'excel', []],
  [
    'na',
    'near',
    '=LOOKUP(D7,F2:F9,G2:G9)',
    'excel',
    ['LOOKUP(D7,F2:F9,G2:G9)'],
  ],
  ['na', 'no-rule', '=SWITCH(', 'excel', ['SWITCH']],
  [
    'na',
    'list-moved',
    '=VLOOKUP(D7,Prices!B$3:E40,2,FALSE)',
    'excel',
    ['Prices!B$3:E40'],
  ],
  ['ref', 'offset', '=OFFSET(B4', 'excel', ['OFFSET']],
  ['ref', 'offset', '=OFFSET(B4,-5', 'excel', ['OFFSET']],
  ['ref', 'own-cell', '=INDIRECT("A7")', 'sheets', []],
  ['ref', 'own-cell', '=Sales', 'sheets', []],
  ['value', 'looks-empty', '=D7*E7', 'excel', ['D7', 'E7']],
  ['value', 'text-as-number', '=SUM(D2:D9*E2:E9)', 'excel', ['D2:D9', 'E2:E9']],
  ['value', 'text-as-number', '=-D7+5%', 'excel', ['D7']],
  ['value', 'date-text', '=EDATE(D7,E7)', 'excel', ['D7']],
  ['value', 'date-text', '=EOMONTH(D7,E7)', 'excel', ['D7']],
  ['value', 'date-text', '=DATEDIF(D7,E7,"d")', 'excel', ['D7', 'E7']],
  ['value', 'date-text', '=NETWORKDAYS(D7,E7,F2:F9)', 'excel', ['D7', 'E7']],
  ['value', 'not-in-text', '=FIND(', 'excel', ['FIND']],
  [
    'value',
    'sizes',
    '=COUNTIFS(D2:D10,"x",E2:E11,"y")',
    'excel',
    ['D2:D10', 'E2:E11'],
  ],
  ['value', 'below-one', '=HLOOKUP(D7,B1:H3,2,FALSE)', 'sheets', ['D7']],
  ['value', 'below-one', '=HLOOKUP(D7,Sales,2,FALSE)', 'sheets', ['D7']],
  [
    'value',
    'below-one',
    '=MATCH(D7,F2:F9,0)+VLOOKUP(D8,F2:H9,2,0)',
    'excel',
    ['D7', 'D8'],
  ],
  ['value', 'long-condition', '=SUMIFS(C2:C9,D2:D9,E7)', 'excel', ['E7']],
  ['value', 'long-condition', '=SUMIF(D2:D9,E7,C2:C9)', 'excel', ['E7']],
  ['name', 'add-in', '=GETVAT(D7)+GETTAX(D8)', 'excel', ['GETVAT', 'GETTAX']],
  [
    'name',
    'add-in',
    '=GETVAT(D7)+GETTAX(D8)+GETPAY(D9)+GETSUM(D10)',
    'excel',
    ['GETVAT', 'GETTAX', 'GETPAY'],
  ],
  ['div0', 'divide', '=IF(B2>0,1,D7/B2)', 'excel', ['B2']],
  ['num', 'root', '=LOG10(D7)', 'excel', ['D7']],
  ['num', 'root', '=POWER(D7,E7)', 'excel', ['D7']],
  ['num', 'root', '=POWER(D7,0.5)', 'excel', ['D7']],
  ['num', 'root', '=D7^E7', 'excel', ['D7']],
  ['spill', 'whole-column', '=D:D*2', 'excel', ['D:D']],
  ['spill', 'whole-column', '=2+D:D', 'excel', ['D:D']],
  ['spill', 'whole-column', '=COUNTIF(A2:A9,D:D)', 'excel', ['D:D']],
  ['spill', 'whole-column', '=SUMIF(A2:A9,D:D,B2:B9)', 'excel', ['D:D']],
  ['spill', 'whole-column', '=AVERAGEIF(A2:A9,D:D)', 'excel', ['D:D']],
  [
    'na',
    'near',
    '=VLOOKUP(D7,F2:H9,3,TRUE)',
    'excel',
    ['VLOOKUP(D7,F2:H9,3,TRUE)'],
  ],
  ['value', 'text-as-number', '=F2*VLOOKUP(D7,A2:B9,2,0)', 'excel', ['F2']],
  ['value', 'looks-empty', '=F2*VLOOKUP(D7,A2:B9,2,0)', 'excel', ['F2']],
  [
    'value',
    'text-as-number',
    "='A sheet with a name that is really long indeed'!D7*2",
    'excel',
    ["'A sheet with a name that is really long indeed'!D7"],
  ],
  ['value', 'text-as-number', '=( D7 )*2', 'excel', ['D7']],
  [
    'na',
    'number-or-text',
    '=MAP(D2:D9,LAMBDA(a,VLOOKUP(E7,F2:G9,2,0)))',
    'excel',
    ['E7'],
  ],
  [
    'na',
    'space',
    '=MAP(D2:D9,LAMBDA(a,VLOOKUP(E7,F2:G9,2,0)))',
    'excel',
    ['E7'],
  ],
  ['na', 'number-or-text', '=VLOOKUP(D7:D9,F2:G9,2,0)', 'excel', ['D7:D9']],
  ['na', 'not-in-list', '=VLOOKUP(D:D,F2:G9,2,0)', 'excel', ['D:D', 'F2:G9']],
  ['na', 'number-or-text', '=VLOOKUP(D:D,F2:G9,2,0)', 'excel', ['D:D']],
  ['na', 'not-in-list', '=VLOOKUP(D7}, F2:H9*[[', 'excel', []],
  ['na', 'space', '=VLOOKUP(D7}, F2:H9*[[', 'excel', []],
  [
    'na',
    'not-in-list',
    '=VLOOKUP(D7,F2:H9,3,FALSE))',
    'excel',
    ['D7', 'F2:H9'],
  ],
  ['na', 'space', '=VLOOKUP(D7,F2:H9,3,FALSE))', 'excel', ['D7']],
  ['na', 'not-in-list', '=VLOOKUP(D7,F2:H9,3,"x', 'excel', ['D7', 'F2:H9']],
  ['na', 'other-cell', '=VLOOKUP(D7 5, F2:H9', 'excel', ['D7', 'F2:H9']],
  ['div0', 'divide', '=ROUND(D7/E7;2,5)', 'sheets', ['E7']],
  ['null', 'crossing', '=SUM(D7 E7)', 'excel', ['D7 E7']],
  ['ref', 'deleted', '=SUM(#REF!A1:A9)+D7+#ref!', 'excel', ['#REF!', '#ref!']],
  ['ref', 'too-large', '=VLOOKUP(D7,F:G,3,FALSE)', 'excel', ['F:G']],
  ['ref', 'too-large', '=INDEX(3:4,3)', 'excel', ['3:4']],
];
test.each(NAMES)('%s, %s for %s is about its parts', (...row) => {
  const [error, id, formula, program, parts] = row;
  const found = find(id, error, formula, program);
  expect(found.parts).toEqual(parts);
});

// [error, id, formula, program].
const NEVER = [
  ['na', 'near', '=VLOOKUP(', 'excel'],
  ['na', 'near', '=XLOOKUP(D7,F2:F9,G2:G9,"",-1)', 'excel'],
  ['na', 'no-rule', '=SWITCH(D7,1,"one","other")', 'excel'],
  ['na', 'no-rule', '=IFS(D7>9,"high",TRUE,"low")', 'excel'],
  ['ref', 'too-large', '=INDEX(B2:H2,5)', 'excel'],
  ['ref', 'too-large', '=INDEX(B2:B9,3)', 'excel'],
  ['ref', 'too-large', '=INDEX(5', 'excel'],
  ['ref', 'own-cell', '=1+2', 'sheets'],
  ['value', 'array', '=SUMPRODUCT(D2:D9*E2:E9)', 'excel'],
  ['value', 'one-cell', '=WORKDAY(D2,E2,F2:F9)', 'excel'],
  ['value', 'real-date', '=DATEVALUE("1 May 2026")', 'excel'],
  ['value', 'date-text', '=DATEVALUE("1 May 2026")', 'excel'],
  ['value', 'sizes', '=SUMPRODUCT(D2:D9)', 'excel'],
  ['value', 'sizes', '=XLOOKUP(D7,F2:F9,G2:H9)', 'excel'],
  ['value', 'sizes', '=XLOOKUP(D7,B1:H1,B2:H4)', 'excel'],
  ['value', 'sizes', '=FILTER(D2:F9,E2:E9="x")', 'excel'],
  ['value', 'sizes', '=FILTER(D2:F9,D1:F1="x")', 'excel'],
  ['value', 'sizes', '=FILTER(D2:F9)', 'excel'],
  [
    'value',
    'closed-file',
    '=COUNTIF(D2:D9,"x")+SUM([Sales.xlsx]May!D2:D9)',
    'excel',
  ],
  [
    'value',
    'closed-file',
    '=SUM([Sales.xlsx]May!D2:D9)+COUNTIF(D2:D9,"x")',
    'excel',
  ],
  ['name', 'newer', '=RANDARRAY(5)', 'sheets'],
  ['name', 'newer', '=XLOOKUP(D7,F2:F9,G2:G9)', 'sheets'],
  ['name', 'named-range', '=Sales May!B7', 'excel'],
  ['name', 'no-quotes', '=Sales May!B7', 'excel'],
  ['name', 'sheet-quotes', '=SUM(D7 May!B2:B9)', 'excel'],
  ['name', 'sheet-quotes', "=SUM('Sales May'!B2:B9)", 'excel'],
  ['div0', 'divide', '=D7/2', 'excel'],
  ['div0', 'divide', '=MOD(D7,2)', 'excel'],
  ['div0', 'divide', '=IF(b2=0,"",D7/B2)', 'excel'],
  ['num', 'root', '=POWER(D7,2)', 'excel'],
  ['num', 'root', '=D7^2', 'excel'],
  ['num', 'percentile', '=PERCENTILE(D2:D9,0)', 'excel'],
  ['num', 'percentile', '=PERCENTILE(D2:D9,1)', 'excel'],
  ['num', 'percentile', '=PERCENTILE(D2:D9,0.9)', 'excel'],
  ['spill', 'whole-column', '=SUM(D:D*2)', 'excel'],
  ['spill', 'whole-column', '=COUNTIF(D:D,A2)', 'excel'],
  ['value', 'text-as-number', '=MAP(D2:D9,LAMBDA(a,a+1))', 'excel'],
  ['na', 'list-moved', '=VLOOKUP(D7}, F2:H9*[[', 'excel'],
  ['ref', 'deleted', '=D7&"#REF!"', 'excel'],
  ['na', 'sign', '=VLOOKUP("abc",F2:H9,2,0)', 'excel'],
];
test.each(NEVER)(
  '%s, %s is not there for %s',
  (error, id, formula, program) => {
    expect(find(id, error, formula, program)).toBe(undefined);
  },
);
