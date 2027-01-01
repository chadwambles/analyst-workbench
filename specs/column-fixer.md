# Spec: Date and number fixer

Tool id: `column-fixer`
Status: approved 2026-12-29, updated 2026-12-31

## Purpose

Turns a messy column of dates or numbers into clean values, and gives a formula that does the same in your sheet. The tool's point of view: 3/4/2027 is March 4 or April 3, and nobody can tell from that one value. It never guesses. It looks for proof, and asks when there is none.

## What the visitor can do

1. Create, rename, duplicate and delete columns.
2. Paste a column of up to 10,000 dates or numbers.
3. See which value proves the order of day and month, or answer once when nothing does.
4. See what each value becomes, and which values stay as they are and why.
5. Copy the clean values, or a formula that does it in Excel or Google Sheets.
6. See at a glance which columns are ready and what each unready one is missing.
7. Export one column or all of them.
8. Import columns from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:column-fixer:v1`.

```
{
  "columns": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "program": "excel or sheets",
      "kind": "empty, date or number",
      "order": "empty, dmy, mdy or ymd",
      "orderFrom": "empty, proof or answer",
      "mark": "empty, period or comma",
      "markFrom": "empty, proof or answer",
      "years": "empty, 1900 or 2000",
      "serial": "empty, yes or no: whether numbers such as 45000 are dates",
      "cell": "string, up to 10 characters",
      "total": "string, up to 10 characters",
      "clean": "string, up to 10 characters",
      "left": "string, up to 10 characters",
      "keep": "string, up to 200 characters",
      "forms": "string, up to 2,000 characters: the ways of writing with how many of each, and what is still asked",
      "semicolon": "empty or yes: whether the sheet uses ; between the parts of a formula",
      "paste": "string, up to 60 characters: which paste the values on the page came from",
      "reasons": [
        {
          "id": "string, unique within the column",
          "reason": "string, up to 40 characters",
          "count": "string, up to 10 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

**The values are never saved.** Saved are the choices, how many values there were, how many became clean, how many were left out for each reason, and the ways of writing. A way of writing says how something is written, such as `dm.4.:16` for 16 dates with two numbers and a year of four digits, or that there is a € in front. No value is in it. A column holds up to 20 reasons. After a refresh, the formula is still there. To see the values again, paste them again.

## Rules

### R1. Status of a column

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | Nothing was pasted yet, or a question was answered after a refresh, when there are no values to count with | "Paste a column" |
| 2 | It isn't clear if these are dates or numbers, or if numbers such as 45000 in a column of dates are dates | "Say what they are" |
| 3 | The column has both orders (R8), and there is no reason | "Two orders in one column" |
| 4 | Nothing proves the order of day and month, and it isn't answered | "Say which comes first" |
| 5 | Nothing proves whether the comma or the period is for decimals, and it isn't answered | "Say what the comma means" |
| 6 | A year has two digits, and it isn't said which century | "Say which century" |
| 7 | Values are left out (R10), and there is no reason | "Look at what is left" |
| 8 | Otherwise | "Ready" |

Text that is only spaces counts as empty. What only gets a line in "What was found", such as two currencies, can't be closed and doesn't stop "Ready".

### R2. Title

New columns are added at the top of the list, titled "Untitled column". A title can't be empty: clearing it gives "Untitled column" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Paste a column | Copy the column from your sheet and paste it here. Your values are never saved. | Go to "Values" |
| Paste a column, after an answer without the values | Paste the column again to count with this answer. | Go to "Values" |
| Say what they are | Are these dates or numbers? | Go to the question |
| Say what they are, with numbers such as 45000 | Are numbers such as 45000 dates in this column? | Go to the question |
| Two orders in one column | 14/3/2027 has the day first and 3/14/2027 has the month first. No formula can fix this. Ask where the column comes from. | Go to "What was found" |
| Say which comes first | Is 3/4/2027 March 4 or April 3? Nothing in the column proves it. | Go to the question |
| Say which comes first, for 27-03-14 | Is 27-03-14 March 14, 2027 or March 27, 2014? Nothing in the column proves it. | Go to the question |
| Say which comes first, for a date with three answers | Which date is 05-03-04? Nothing in the column proves it. | Go to the question |
| Say what the comma means | Is 1,234 one thousand two hundred thirty-four, or a little more than one? | Go to the question |
| Say which century | Is 3/4/31 in 1931 or in 2031? | Go to the question |
| Look at what is left | 12 values are left as they are. Is that fine? If so, say why. | Go to "Left as they are" |

The callout always has the examples in this table. The question itself has a value of the column.

### R4. Counts

The bottom bar shows, for the open column: the number of values ("340 values"), how many became clean ("328 clean") and how many are left ("12 left"). Empty cells aren't counted as values. A count of zero is still shown. After an import, only how many are left is known, and only that shows.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The values

"Values" is a box to paste in, one value on each line. Rows with tabs are refused with: "That's more than one column. Paste one at a time."

- Up to 10,000 lines of up to 100 characters. When more is pasted, nothing is read, and a line says the limit.
- An empty line stays an empty line in the result, so the rows keep their place.
- Under it: "Your values are never saved. They are gone when you close or refresh the page. Only your choices, the counts and the ways of writing are kept, such as with € in front."
- "These are" has "Dates" and "Numbers". It is suggested when at least 9 of 10 values can only be one of the two, and the visitor can change it.
- A heading on the first line, a text without a digit, is left as it is and not counted.

### R8. Dates

A date is read when it is written in one of these ways, with `/`, `-`, `.` or a space between the parts:

| Written as | Read as |
| --- | --- |
| 2027-03-04, 2027/3/4, 20270304 | Year, month, day. Nothing to ask |
| 14.3.27 | The year is last. Then as the ones below, and the century is asked |
| 27-03-14 | The year can be in front or last. Only with proof or an answer, as under "A short year in front" |
| 4 March 2027, 4-Mar-27, March 4, 2027, Mar 4 2027, Thursday, March 4, 2027 | The month has a name in English. Nothing to ask, apart from the century of 27 |
| 14/3/2027, 14.3.2027 | Day, month, year, because 14 can't be a month |
| 3/14/2027 | Month, day, year, because 14 can't be a month |
| 3/4/2027 | Only with proof or an answer |
| 45000 | A number of days, only when the visitor says so. This goes for 10000 to 99999: "45000 is March 15, 2023 in most files. Are these numbers dates?" A line says that a file made on an old Mac can count from 1904, and is then 4 years and a day apart. When every value is such a number, choosing "Dates" is the answer |

- **Proof.** When at least one value can only be day first, and none only month first, all are day first. The tool names the first one: "14/3/2027 on line 17 proves that the day comes first." The other way around is the same. A date that doesn't exist proves nothing.
- **No proof.** It asks once: "Is 3/4/2027 March 4 or April 3?", with a value of the column and those two as buttons. The answer can be changed.
- **Both.** When the column has values that prove each order, it says: "This column has both orders. No formula can fix this, because 3/4/2027 could be either." Values that prove their own order become clean. The others are listed as unclear.
- When a day and its month are the same, such as 3/3/2027, nothing is unclear.
- **A warning about values that a sheet already changed.** When the pasted column has unclear dates and also dates that are written in another way, a line says: "Your sheet may already have turned some of these into dates, with day and month the wrong way around. Compare a few with the source."
- **A year of two digits** is asked once when there is one: "Is 3/4/31 in 1931 or in 2031?" The first answer means "Up to 29 in the 2000s, and the rest in the 1900s", as Excel usually does. The second means "All in the 2000s". When every year is up to 29, it asks: "The years have two digits. In which century are they?"
- **A short year in front.** Only a date with two digits in all three places and hyphens between them, such as 27-03-14, can start with its year, when that makes a real date: March 14, 2027 or March 27, 2014. In 27/03/14, 27.03.14 and 14-3-27 the year is last.
  - When a short date that exists can't start with its year, such as 14-3-27 or 14/3/27, the year is last in all of them. When another one can only have it in front, the column has both, and those that can be read in two ways are "Unclear". A line says: "85-03-14 can only have the year in front, and in 14-3-27 it is last. So nobody can say where it is in the others. Ask where the column comes from."
  - 27-02-29 can't start with its year, because 2027 has no February 29. One such date can be a mistake, so it never proves anything: not that the year is last, and not that the day comes first. Without another proof it asks what comes first, with the line: "27-02-29 only fits when the year is last, but one such date can be a mistake." After the answer "the year", or beside 85-03-14, it is left as "Doesn't exist". When the month comes first, it is "Unclear". Beside dates such as 14/3/2027 it is "Unclear", as the other short ones.
  - 27-03-14 only has its day first because the year is last in another value. So it is named as proof only when no other value proves the order, with the reason: "because the year is last in 01-02-31". When the others have the month first or both orders, it is left as "Unclear", and so are the others that can be read in two ways.
  - When a short date only exists with the year in front, such as 85-03-14 or 31-02-10, and all of them can start with their year, it proves that the year comes first: "85-03-14 on line 3 proves that the year comes first." A date that exists in no order proves nothing.
  - When nothing proves it, it asks once: "Is 27-03-14 March 14, 2027 or March 27, 2014?" With a third answer, for the month, it asks "Which date is 05-03-04?" The month is only offered when every short date can start with its month. It asks with the first value in which all answers differ and no year is above 29. If there is none, it uses 27-03-14 or 05-03-04. When there are only years above 29, the dates in the question have '31 for the year, because the century is asked next.
  - Nothing that differs is clean before the answer. 03-03-03 is the same date in every order, so it never has to wait for the order, only for the century.
  - When the column also has dates such as 14/3/2027, those are worked out as before, and they say nothing about the short ones. When 85-03-14 proves that the year comes first in the short ones, a line says so, and so does the line about using the formula again. Short ones without proof are left as "Unclear", with a line: "27-03-14 could have the year in front, and the other dates don't show it. Paste the short dates by themselves to say which."
  - The answer "the year" says nothing about 3/4/2027, and an answer about 3/4/2027 says nothing about 27-03-14. After another paste, the one that wasn't answered is asked, unless the column also has dates with a year of four digits.
  - The century is asked as for every year of two digits, about the year that was chosen.
  - "What comes first" has "The year", "The day" and "The month", without what the dates rule out.
- A date that doesn't exist, such as 31/4/2027 or 29/2/2027, is left. So is one before 1900, because Excel can't keep it as a date. One with a weekday that doesn't fit the date is unclear.
- A time behind the date, such as 14:30 or 2:30 PM, is kept: the clean value is 2027-03-04 14:30. Seconds are kept too. A time with a time zone, such as a Z behind it, is left.
- The clean value is 2027-03-04. "Show as" can also give 3/4/2027 or 4/3/2027 for copying, with a warning: "A sheet that writes dates in the other order will swap day and month again."

### R9. Numbers

| Written as | Becomes | Note |
| --- | --- | --- |
| 1.234,56 | 1234.56 | Both signs are there, so the last one is for decimals |
| 1,234.56 | 1234.56 | The same |
| 1,234,567 | 1234567 | The sign is there twice, so it is for thousands |
| 1,5 or 0,75 or 12,3456 or 1234,567 | 1.5, 0.75, 12.3456, 1234.567 | Not three digits behind it, a zero alone in front, or more than three digits in front, so it is for decimals |
| 1,234 or 1.234 | Only with proof or an answer | Another value in the column can prove it. Otherwise it asks once, with a value of the column: "Is 5,678 more than 5 thousand, or a little more than 5?" After a refresh there is no value to ask with, and it asks: "Which sign is for decimals in this column?" |
| 1 200 or 1'200 | 1200 | Also with a hidden space |
| (500) or 500- or -500 | -500 | As in accounting |
| 12% | 0.12 | A line says that the sheet shows it as 12% when the cell is set to percent. With 12 in the same column, it is a finding: one is 0.12 and the other is 12 |
| $1,200.00 or 1.200,00 € or USD 1,200.00 | 1200 | The signs are left out. What is left follows the rows above, so $1,200 alone needs proof or an answer. Different currencies in one column are a finding. $ and USD are the same one |

- The values together have to agree. `1.234,56` and `1,234.56` in one column are two ways: each of them is clear by itself, and those that aren't clear are listed as left.
- **Never a number:** a value that looks like an ID. That is one with zeros in front, such as 00123, or a whole number with more than 15 digits, because Excel changes the digits after the 15th to zeros. It is left as text, and a line says why.
- A number with decimals and more than 15 digits, such as 0.30000000000000004, stays clean, because computers often write such numbers. A line says: "Some numbers have more than 15 digits. A sheet keeps 15, so the last ones become 0."
- A value with a letter, a unit such as 5 kg, a formula, or an error such as #N/A is left.
- 1.2E+05 is 120000. Without a sign behind the E it can be a code, and is left. When it came from an ID that the sheet had already changed, the digits are lost, and a line says so.

### R10. What was found

"What was found" says how the column was read, in one line, with the value that proves it or "You said so". Under it is a table with "Line", "Value" and "Becomes". The ones that are left come first, then one example of each way of writing. It shows 50 rows, with "Show all 340 values". With more than 5,000, the button shows 5,000 more at a time: "Show 5,000 of the 9,999 values".

"Left as they are" groups them by reason, with how many and up to 5 values: "Unclear", "Doesn't exist", "Before 1900", "Looks like an ID", "Has letters in it". "Leave them because" takes a reason in the visitor's own words, and closes all of them. It is there too when nothing is left and the column has both orders. When a new paste or another answer leaves something else, the reason goes. "Undo" after a paste brings it back.

**Copy what was found** is a plain button at the heading. It copies text for an email or a note: the title, how the column was read, the century that was chosen, the counts, the findings, and what is left, by reason, with the line and the value of each, such as "line 12, 31/4/2027". Then "Leave them because".

- An answer is said for somebody who never saw the tool: "The year comes first. So a date such as 27-03-14 is March 14, 2027. Nothing in the column proves it."
- It has up to 50 values for each reason, then "and 12 more". A value of more than 40 characters is cut, as on the page.
- A line under the heading says before anybody presses it: "The copy has values from your column."
- After a refresh it has what the page shows, without values. The line then says "Your values are gone, so the copy has none of them.", and the copy ends with "The values weren't there any more, so this has none of them."
- When the tool looked and nothing was found, the copy says so in the words of the page, and never that the work is right. A line says "The copy has no values from your column."
- Every line starts with a word of the tool or with "•", and a tab or line break in a title, a value or a reason becomes a space. So in Excel and Google Sheets each line is text in one cell. An Excel that still splits at a comma or a semicolon, after "Text to Columns", can spread a line over more cells.
- It isn't a format to import. "Copy as Markdown", the CSV and the backup stay without values.
- There is no button while there is nothing to say: nothing was pasted, or a question is still open.

### R11. The clean values

- "Copy the clean values" copies one value on each line, for all lines, with the heading when there is one, so they can be pasted back next to the column.
- **A value that is left would be changed again by the sheet**: an unclear 3/4/2027 becomes a date, and a long ID loses its last digits. So the values are copied as a table too, in which each of these cells says that it is text. Excel follows that. For a program that doesn't, a line says: "In another program than Excel: Set the empty column to Text first. Then paste, and change only the clean ones back."
- "My sheet writes 1,5" copies numbers with a decimal comma. A line next to it says that a sheet with a decimal comma doesn't read 1234.56 as a number.
- A line says: "Paste in a column that isn't set to Text, or the dates stay text." For numbers it says "or the numbers stay text".
- Dates go as 2027-03-04, which Excel and Google Sheets read as a date in every country.
- An ID with zeros in front goes as text, as above. No apostrophe is added, because a sheet can show a pasted apostrophe as part of the value.
- A value that starts with `=` or `@`, or with `+` or `-` and more than a number behind it, goes as text in the table. In the plain text it has a space in front, so nothing runs.

### R12. The formula

"The formula" gives a formula for the first cell, to copy down, with "First cell" (A2 for a new column).

- It does the same as the page for a cell that is still text, for the ways of writing that are in the column. While a question is open, there is no formula.
- A value with two currencies, such as $5 USD, is left on the page, and the formula says "check".
- What the page reads and the formula doesn't says "check": a date in 1900, a time such as 2:30PM or 2:30 p.m., a number such as .5, one with a sign for thousands and more than 9 digits in front of the decimals, and one with more than 15 digits.
- With both orders in the column, it only does dates such as 2027-03-04, 4 March 2027 and 3/3/2027. With two ways of writing decimals, it only does numbers without a comma or a period.
- **It can't repair a cell that the sheet already changed.** 3/4/2027 that became March 4, and 1.234 that became a little more than one, are real dates and numbers there, so the formula leaves them. The page says how to see it: "It only fixes a cell that is still text. =ISTEXT(A2) says TRUE for those." A date such as 20270304 is a number in a sheet, and the formula has a part of its own for it. When one formula can't do them all, it covers the most common ones, and a line says: "The formula does 328 of the 340 values. The other 12 say "check", so you can find them." When numbers such as 45000 aren't dates, it adds: "A number such as 45000 stays a number in it." It never gives a wrong value for the others. An empty cell stays empty.
- For dates it takes the text apart and builds the date with DATE. DATE never refuses: it makes May 1 of 31 April. So the formula compares the day and month with what was written, and says "check" when they differ. A line says to set the cells to Date, or 46450 shows. With times, it says to set them to a date with a time.
- It takes out hidden spaces by name, with SUBSTITUTE and CHAR(160) and UNICHAR(8239), because TRIM doesn't. It never uses DATEVALUE for a date with a slash, because that depends on the settings of the computer.
- A cell that is already a real date or number stays as it is, because its value is a number. When there may be dates that a sheet already changed, it says so here too: "Your sheet may already have turned some into dates, and the formula leaves these."
- For numbers it uses NUMBERVALUE in Excel, with a check for an empty text, of which it makes 0. It reads (500), $ and %, and not 500-, which gets a part of its own. A text in which the signs are in the wrong place, such as 1,5 with a period for decimals, says "check", because NUMBERVALUE makes 15 of it.
- For Google Sheets it takes the whole part and the decimals apart, puts them together as one whole number, and divides that by 10 for each decimal. It doesn't use VALUE on 1234.56, because what that gives depends on the country of the sheet.
- It never needs a function from after Excel 2013, and the page says so.
- "My sheet uses ;" shows it with ";" between the parts.
- LibreOffice calculates the formulas of the tests on GitHub, for every way of writing in R8 and R9, and each cell has to be what the page says or "check". `docs/check-in-excel.xlsx` has them too, for Excel and Google Sheets, because LibreOffice proves neither.

### R13. Sample columns

- A "See it with sample columns" button on the empty state opens `/tools/column-fixer/sample`: the same tool with 12 invented columns, some ready and some with something missing. Every status is there.
- A line at the top of that page says "These are sample columns. Change anything you like. Your own columns are kept separately.", with a "Go to your own columns" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's columns.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample columns" puts them all back.
- The samples come with their values, so the results show. Values that a visitor pastes in a sample are not saved either.

## Import

### R14. Import

- An "Import columns" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a column already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each column found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 columns" (the real number).
- CSV: column names may be in any order and any letter case. Required column: kind. Ignored, because the tool works them out: values, clean, left, missing.
- Rows with the same "column number" belong together. Without that column, neighboring rows with the same title become one column.
- Each row is a reason why values were left. The choices can't differ from row to row.
- An import brings the choices and never any values.
- "kind" is dates or numbers. "first" is day, month or year. "decimals" is period or comma. "how we know" is proof or answer.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new column. Code block marks around the text are ignored. Text that is not part of a column is named, and never put in a field.
- "numbers such as 45000" is dates or not dates. "uses ;" is yes or empty. In "ways of writing", only what the tool itself makes is read.
- Text over the length limits in "Data" is never cut without saying so. That column is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported columns get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported column is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to clean a column of dates or numbers the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for clean dates or numbers." | Downloads `fix-dates-and-numbers.zip` |

- Both come from one file, `src/tools/column-fixer/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `fix-dates-and-numbers/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open column | The layout below |
| Copy the clean values | Open column | One value on each line, while the values are on the page |
| Copy what was found | Open column | Text, as in R10 |
| Download CSV | All columns | `columns.csv`. One row for each reason that values were left, and one for a column without any. Columns: name, for, kind, first, decimals, how we know, two-digit years, first cell, left because, how many, leave them because, numbers such as 45000, ways of writing, uses ;, values, clean, left, missing, column number. "name" is the title. No values from the column |
| Download backup | All columns | The saved JSON, as a file |
| Restore backup | All columns | Reads a backup file. Asks before replacing existing work |

```
## Order dates from the old system

- **For:** Excel
- **Kind:** Dates
- **First:** Day
- **How we know:** Proof
- **Two-digit years:** Up to 29 in the 2000s
- **First cell:** A2
- **Leave them because:** The 12 are cancelled orders
- **Ways of writing:** dm.4.:264 iso.4.:64 +s +d

| Left because | How many |
| --- | --- |
| Doesn't exist | 4 |
| Has letters in it | 8 |
```

An unfinished column exports too. For numbers, "Decimals" is there in place of "First". "Numbers such as 45000" is above "Ways of writing" and "Uses ;" is under it, when they have an answer. Text from an agent has no "Ways of writing". The formula is then for the most common ones. The formula is added above the table, as "1. The formula:", and import leaves it out, because it makes it again. Only "Copy the clean values" and "Copy what was found" have values of the column in them.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your columns" with a New column button, and the editor.

- **Empty state:** "Is 3/4/2027 March or April?", then "Paste a column of dates or numbers. The tool looks for a value that proves how they are written, and asks when there is none. You get clean values, and a formula that does the same in your sheet. Your values are never saved.", with "Start your first column", "See it with sample columns", "Import columns" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate column" and "Delete column" beside it, then "The column" with "Values", "These are" and the question that is open, "What was found", "Left as they are", "The clean values", "The formula", then the agent instructions. The callout and the counts are in the bottom bar.
- **Formulas** show in `--font-mono`, where `l`, `1`, `O` and `0` are different, and each has a "Copy" button. A long one breaks over several lines, or scrolls inside its own box.
- **Under 700px:** the list is the first screen. Opening a column shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the column open, and a new visit starts at the list.
- **Words that find it:** "convert text to date", "text to number", "wrong date format", "day and month swapped", "numbers stored as text", "decimal comma", "remove currency sign".

## Acceptance criteria

### Columns (step 74.4)

- **AC-1 (allows)** Given no columns, when I choose "Start your first column", then a new column called "Untitled column" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a column, when I choose "New column", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a column, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a column, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled column" again.

### The values (step 74.1)

- **AC-6 (allows)** Given up to 10,000 values, when I paste them, then the result shows within a second, and empty lines stay in their place.
- **AC-7 (refuses)** Given 10,001 values or two columns, then nothing is read and a line says why.
- **AC-8 (allows)** Given pasted values, when I refresh, then the choices, the counts and the formula are still there, no value is saved, and the page says so.

### Dates (step 74.1)

- **AC-9 (allows)** Given 3/4/2027 and 14/3/2027, then all are day first, and the page names the value that proves it.
- **AC-10 (refuses)** Given only 3/4/2027 and 5/6/2027, then nothing is changed until I say which comes first, and it asks once.
- **AC-11 (refuses)** Given 14/3/2027 and 3/14/2027, then the tool says that no formula can fix it, and lists 3/4/2027 as unclear.
- **AC-12 (allows)** Given each way of writing in the table of R8, then it becomes the right date.
- **AC-13 (refuses)** Given 31/4/2027 or 29/2/2027, then it is left, with "Doesn't exist", and the formula says "check". Given 29/2/2028, then it is a date.
- **AC-14 (allows)** Given 3/4/31, then it asks which century, once.
- **AC-15 (edge)** Given 3/3/2027 only, then nothing is asked.
- **AC-16 (edge)** Given a date with a time, then the time is kept.

### Numbers (step 74.2)

- **AC-17 (allows)** Given each way of writing in the table of R9, then it becomes the number in the table.
- **AC-18 (refuses)** Given only 1,234 and 5,678, then it asks what the comma means. Given 1,5 in the same column, then it doesn't.
- **AC-19 (refuses)** Given 00123, or a whole number of 16 digits, then it stays text, and the page says why.
- **AC-20 (refuses)** Given $ and € in one column, or 12% and 12, then it is named.
- **AC-21 (refuses)** Given 5 kg, abc or #N/A, then it is left and counted.
- **AC-22 (edge)** Given a hidden space from a website, then 1 200 is 1200.

### The clean values and the formula (step 74.3)

- **AC-23 (allows)** Given clean values, when I copy them and paste them in a sheet, then each is on its own row, and a date is a date in every country.
- **AC-24 (allows)** Given 00123, 3/4/2027 without an answer and a text that starts with "=", when I copy and paste them in Excel, then all are texts, nothing runs, and none has changed.
- **AC-25 (allows)** Given a column, then the formula gives the same values as the page for cells that are text, or "check", and says for how many it works.
- **AC-26 (refuses)** Given a date with a slash, then the formula has no DATEVALUE in it.
- **AC-27 (allows)** Given the formulas and values of the tests, when LibreOffice calculates them, then every cell is what the page says or "check".

### Status (step 74.4)

- **AC-28 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-29 (allows)** Given everything that is needed, then the status is "Ready" and no callout shows.

### Saving (step 74.4)

- **AC-30 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same column is open.
- **AC-31 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-32 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-33 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 74.5)

- **AC-34 (allows)** Given a column, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-35 (allows)** Given columns with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a column without any.
- **AC-36 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-37 (refuses)** Given existing columns, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-38 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 74.5)

- **AC-39 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two columns with the same title.
- **AC-40 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that column, and adding it gives the same work.
- **AC-41 (refuses)** Given I have two columns, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-42 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-43 (refuses)** Given a CSV with no "kind" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-44 (edge)** Given a file with one good column and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-45 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-46 (refuses)** Given a CSV with text after the last column, then that column is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-47 (refuses)** Given pasted text with a note after the column, when I preview it, then the note is named and is not in any field.
- **AC-48 (refuses)** Given I have just imported three columns and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 74.5)

- **AC-49 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-50 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-51 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one column with nothing missing, with no errors.
- **AC-52 (refuses)** Given `SKILL.md`, then it says never to guess between day and month or between a comma for thousands and for decimals, to name the value that proves it or to ask once, to leave IDs with zeros in front and numbers of more than 15 digits as text, and to say how many values were left.
- **AC-53 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-54 (allows)** Given the row is open, when I choose "Download skill", then I get `fix-dates-and-numbers.zip`, which holds only `fix-dates-and-numbers/SKILL.md`, with a name and a description that agents accept.

### Use (step 74.4)

- **AC-55 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-56 (allows)** Given only a keyboard, then I can make a column, copy it, delete it and bring it back.
- **AC-57 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a column, then the page does not scroll sideways.
- **AC-58 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample columns (step 74.5)

- **AC-59 (allows)** Given no columns, when I choose "See it with sample columns", then the tool opens with 12 sample columns, and every status is there.
- **AC-60 (refuses)** Given I have columns of my own, when I change or delete a sample, then my own columns are unchanged, and "Go to your own columns" shows them.

### A short year in front (step 78.2)

- **AC-61 (refuses)** Given only 27-03-14 and 26-01-02, then nothing is clean until I say what comes first, and it asks once. Given the year, then they are 2027-03-14 and 2026-01-02. Given the day, then they are 2014-03-27 and 2002-01-26. The century is asked as for every short year.
- **AC-62 (allows)** Given 85-03-14 and 27-03-14, then the page names 85-03-14 as the proof that the year comes first. Given 14-3-27 and 27-03-14, then the year is last and nothing is asked about it.
- **AC-63 (edge)** Given 14/3/2027 and 27-03-14, then the first is clean, the second is left as "Unclear", and a line says to paste the short dates by themselves.
- **AC-64 (allows)** Given the answer "the year", then the formula gives the same dates as the page or "check", also after a refresh, an export and an import.

### Copy what was found (step 78.4)

- **AC-65 (allows)** Given a column with values that are left, when I choose "Copy what was found", then the text has how the column was read, the counts, each reason with up to 50 values and their lines, and my own reason.
- **AC-66 (refuses)** Given the page was refreshed, then the copy has no values and says so, and the line beside the button says it before I press.
- **AC-67 (refuses)** Given a title, a value or a reason that starts with "=" or has a tab or line break in it, then the copy has no tab, no line break inside a line, and no line that starts with "=", "+", "-" or "@".

### A mistyped February 29 (step 80.2)

- **AC-68 (refuses)** Given 27-03-14, 26-01-02 and 27-02-29, then nothing is clean until I say what comes first. Given the year, then the first two are 2027-03-14 and 2026-01-02, and the third is left as "Doesn't exist". Given the day, then all three are clean. Given 14-3-27 as well, then the year is last and nothing is asked about it.

## Known limits

- The formula takes out a hidden space with CHAR(160). In LibreOffice on Linux, and perhaps in Excel for Mac, that is another sign, and such a cell says "check". UNICHAR(160) works everywhere, but makes some formulas too long.
- A formula can have 8,192 characters. In a column with many ways of writing, it does the most common two or three.

## Out of scope

- Sending columns to another tool, or importing another tool's files
- Any AI on the site
- Texts, names and categories. The category cleaner groups spellings
- Names of months in other languages than English
- Time zones
- Opening a file. Paste the column
- Repairing dates that a sheet already changed, because the old value is gone

## Decisions

Approved by the product owner on 29 December 2026.

| Question | Choice |
| --- | --- |
| Are the values saved? | No. Only the choices and the counts |
| What about a column with both orders? | Values that prove their own order become clean. The others are never guessed |
| How does the formula show what it can't do? | "check". A wrong date would look right, and an empty cell looks like one that was empty before |
| How are copied dates written? | 2027-03-04, because every country reads that the same |
| What was approved on 31 December 2026? | The four extra parts that are saved, of which three are in the files. Asking whether numbers such as 45000 are dates. "Before 1900" as a reason of its own. Numbers with decimals and more than 15 digits stay clean. The new sentences, and CHAR(160) as it is |
| What was added on 31 December 2026? | Asking whether the year is in front in 27-03-14, and "Copy what was found" |
