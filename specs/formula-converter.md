# Spec: Formula converter

Tool id: `formula-converter`
Status: approved 2026-12-29, updated 2026-12-31

## Purpose

Takes a formula from Excel or Google Sheets to the other one, to SQL or to DAX. The tool's point of view: a formula that looks the same can give another number. It says what will behave differently, and it says no, by name, when there is no equal.

## What the visitor can do

1. Create, rename, duplicate and delete conversions.
2. Paste a formula, and choose where it has to go: Excel, Google Sheets, PostgreSQL, SQL Server, MySQL or DAX.
3. Say which column each cell or range stands for, when it goes to SQL or DAX.
4. Get the result, with what will differ.
5. See by name what can't be converted, and why.
6. Keep a difference, with a reason.
7. See at a glance which conversions are ready and what each unready one is missing.
8. Export one conversion or all of them.
9. Import conversions from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:formula-converter:v1`.

```
{
  "conversions": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "from": "excel or sheets",
      "to": "empty, excel, sheets, postgresql, sqlserver, mysql or dax",
      "formula": "string, up to 8192 characters",
      "table": "string, up to 80 characters",
      "tested": "no or yes",
      "testedNote": "string, up to 200 characters",
      "keep": "string, up to 300 characters",
      "refs": [
        {
          "id": "string, unique within the conversion",
          "ref": "string, up to 120 characters",
          "table": "string, up to 80 characters",
          "column": "string, up to 80 characters",
          "kind": "empty, whole, number, text, date, datetime, yesno or value",
          "value": "string, up to 80 characters",
          "empties": "empty, no or yes"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A conversion holds up to 40 cells and ranges. "ref" is the cell or range as it is in the formula. The result and the differences are worked out each time, and never saved.

## Rules

### R1. Status of a conversion

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | There is no formula | "Paste a formula" |
| 2 | It isn't chosen where it has to go | "Choose where it goes" |
| 3 | The formula can't be read | "Find what isn't closed" |
| 4 | It has something that can't be converted (R11) | "Can't be converted" |
| 5 | A cell or range has no table, no column, no kind or no value, for SQL or DAX | "Say what each cell is" |
| 6 | There are differences, and "I have looked at these" is empty | "Look at what differs" |
| 7 | "I tried it" isn't checked | "Try it" |
| 8 | Otherwise | "Converted" |

Text that is only spaces counts as empty.

### R2. Title

New conversions are added at the top of the list, titled "Untitled conversion". A title can't be empty: clearing it gives "Untitled conversion" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Converted" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Paste a formula | Paste the formula you want to take somewhere else. | Go to "Formula" |
| Choose where it goes | Where do you want to use it? | Go to "To" |
| Find what isn't closed | The parenthesis at character 12 is never closed. | Show it |
| Can't be converted | OFFSET is about the place of a cell. A table in a database has no places, so there is no equal. | Show it |
| Say what each cell is | Which column is B2:B500? | Go to B2:B500 |
| Look at what differs | Dividing by zero gives an empty value here, and no error. Read what differs before you use it. | Go to "What differs" |
| Try it | Run it on a few rows where you know the answer, and check "I tried it". | Go to "I tried it" |

- When something else is missing for a cell, the callout asks for that: "Which table are the cells in?", "What kind of column is B2:B500?", "Which value is F1?" or "$F$2 stays the same for every row. Which value is it?"
- For what can't be converted, it says the part and the reason of R11. For a difference, it says the first one.

### R4. Counts

The bottom bar shows, for the open conversion: how many cells and ranges have a column ("2 of 3 columns named"), and how many differences there are ("4 differences"). Between Excel and Google Sheets only the second one shows. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. From and to

"Formula" is read by the shared reader in `src/lib/formula/`, in both ways of writing, with its limits and messages. "From" has Excel and Google Sheets. "To" has the other one, PostgreSQL, SQL Server, MySQL and DAX for Power BI. From SQL or DAX to a formula isn't possible, and the page says so.

Changing "To" keeps the columns that were named. What doesn't show for that program, such as the cells between Excel and Google Sheets, is still saved, but isn't in a file.

### R8. Which column is it?

For SQL and DAX. "What each cell is" has a line for each different cell or range: "Table", "Column", "Kind" (whole number, number with decimals, text, date, date with a time, yes or no, or one value) and "Can it be empty?". For one value, "Value" takes the place of the table and column.

- One value is a number when it reads as one, a date when it is written as 2027-03-04, a yes or no when it is TRUE or FALSE, and a text otherwise. In a formula with a decimal comma, 1.5 is read as one and a half too, because it is typed on the page and not in the sheet. 1.000 isn't read as a number there (R11).
- `B2`, `$B2` and `B$2` are one line. A range of several columns, as in `VLOOKUP(E2,A2:D500,3,FALSE)`, asks for the columns that the formula uses: "The first column of A2:D500" and "The third column of A2:D500".
- A date with a time is a kind of its own. A calculation between two of those is refused, because a sheet gives 1.5 days and a database whole ones.
- "Can it be empty?" without an answer counts as yes. A table name such as `Sales[Amount]` fills in its table and column.
- A range on another sheet gets the name of the sheet as its table, as a suggestion.
- A name with a capital letter in PostgreSQL, or one that means something in SQL, such as `order`, is quoted too.
- "Table" has one value for the whole conversion, unless a lookup brings in a second one.
- A name with a space or a sign is quoted in the way of the program: `"Order date"`, `[Order date]`, `\`Order date\``, and in DAX `'Sales 2027'[Order date]`.

### R9. A row or a total

- **A formula about one row** has only single cells, all on one row, such as `=B2*C2`. It becomes a calculation for each row: a column in a `SELECT`, or a calculated column in DAX.
- **A formula about a range**, such as `=SUMIFS(C:C,A:A,"North")`, becomes one total: a `SELECT` with a total, or a measure in DAX.
- **Both at once**, such as `=B2/SUM(B:B)`, becomes a calculation for each row with `SUM(...) OVER ()` in SQL, and `SUM` in a calculated column in DAX. Only for SUM, AVERAGE, COUNT, COUNTA, MIN and MAX without conditions. A SUMIFS, COUNTIFS or one like them that takes its condition from the row, such as `=SUMIFS(C:C,A:A,A2)`, becomes a `PARTITION BY` when the cell and the range are the same column and it is never empty, and `CALCULATE(SUM(...), ALLEXCEPT(...))` in DAX. It is refused otherwise.
- **A cell with `$` in front of its row number**, such as `$F$2` in `=B2*$F$2`, is one value for all rows and no column. "What each cell is" asks for that value.
- **A range** has to be one column, with both ends fixed in the same way. `=SUM(B$2:B2)` is a running total: "The window function builder does that." `=SUM(B2:D2)` and `=SUM(B2:C500)` are refused: "This adds up more than one column. Add them one by one: B2+C2+D2."
- A lookup with a cell to find is about one row. With a typed value to find, or a cell with `$` in front of its row number, it is refused. So are totals from two tables, and a lookup and a total, in one formula.
- Cells of two different rows, such as `=B3-B2`, are refused: "This looks at the row above. A table has no row above, unless you say in which order. The window function builder does that."
- For DAX the page says which of the two it is, and where to paste it: "This is a measure. In Power BI: Modeling, New measure."

### R10. What it can convert

Anything that isn't in these tables is refused by name, and so is a part of a function that isn't in them. "Same" is the same formula. `a`, `b` and `x` are what stands in that place. For PostgreSQL 13, SQL Server 2017 and MySQL 8.0, or newer.

Between Excel and Google Sheets. A function goes over as it is only when the list of the formula explainer has it for both programs with the same parts. Each function that is "Same" has a test of its own.

| Formula | To Google Sheets | To Excel |
| --- | --- | --- |
| Functions that are in both with the same parts | Same | Same, with the version it needs |
| A calculation on a range that gives more than one value, such as `=A1:A10*2` | ARRAYFORMULA around it, also when one value comes out, as in `=SUM(A1:A3*B1:B3)` | Same, for Excel 2021 or newer |
| ARRAYFORMULA(...) | Not in question | What is inside it, for Excel 2021 or newer |
| CONCAT with other than two parts, or with a range | CONCATENATE for single values, TEXTJOIN("",FALSE,...) for a range | Same: it takes two there |
| FILTER with a value for "nothing found" | IFNA(FILTER(range,condition),value). A line says that IFNA also hides #N/A inside the range | Not in question |
| IFNA around FILTER | Not in question | FILTER(range,condition,value), because Excel gives #CALC! there and IFNA doesn't catch that |
| FILTER with two or more conditions | Not in question | FILTER(range,(condition1)*(condition2)) |
| Two `^` in a row, such as `=2^3^2` | `=(2^3)^2`, because Google Sheets goes from the right | `=2^(3^2)`, because Excel goes from the left |
| SORT with one column number and an order | SORT(range,2,FALSE), with TRUE and FALSE in place of 1 and -1 | SORT(range,2,-1). A typed -1 becomes 1, because Google Sheets takes it as TRUE |
| SORT with a range to sort by, or with more columns | Refused with sorting by column | SORTBY(range,by,1 or -1,...) |
| SORTBY(range, by, order) | SORT(range,by,TRUE or FALSE) | Not in question |
| COUNTUNIQUE of one column | Not in question | SUMPRODUCT((r<>"")/COUNTIF(r,r&"")). It works in every version, also when the column is empty. A line says that it is slow for more than some thousands of rows, and names ROWS(UNIQUE(FILTER(r,r<>""))), for Excel 2021 or newer. That one is better too when a cell can have `*`, `?` or `~`. For a whole column, or A2:A, the tool writes that one |
| NUMBERVALUE | Refused: "What VALUE gives depends on the country of the sheet. The date and number fixer makes a formula for this." | Not in question |
| TEXTBEFORE, TEXTAFTER with two parts | LEFT with FIND, and MID with FIND. An IFNA around it becomes IFERROR, because FIND gives #VALUE! | Not in question |
| TEXTSPLIT with two parts | SPLIT(text,sign,FALSE,FALSE). A line says that SPLIT may make a number of "007" | Not in question |
| SPLIT(text, sign) | Not in question | TEXTSPLIT(text,sign,,TRUE), for Excel 2024 or newer, because SPLIT leaves out empty parts. With a sign of more than one letter: TEXTSPLIT(text,{"a","b"},,TRUE), because SPLIT splits at each of them. A line says that the parts are texts there, so SUM gives 0 |
| REGEXMATCH(text, pattern) | Not in question | REGEXTEST(text,pattern), for Microsoft 365 only |
| REGEXEXTRACT | Same without a group and with two parts, otherwise refused | Same without a group. With one group: REGEXEXTRACT(text,pattern,2), for Microsoft 365 only |
| A2:A | Not in question | A2:A1048576 |
| AGGREGATE, `A2#`, `@`, `[@Amount]` | Refused | Not in question |
| QUERY, IMPORTRANGE | Not in question | Refused |
| CONCATENATE with a range | Refused: "In Excel this gives a text for each cell, and in Google Sheets one text with all of them. Use & for each cell, or TEXTJOIN for one text." | CONCAT |
| SUMIFS, AVERAGEIFS, MINIFS, MAXIFS with a list of conditions | Refused: "Google Sheets only uses the first value of a list here. Write one SUMIFS for each value." | Same |
| IFERROR without a second part | Same | 0 as the second part in a calculation, and "" as the answer or in a text. Refused anywhere else: "With an error this is an empty cell in Google Sheets, and Excel has none. Write what it should be, such as IFERROR(A1/B1,0)." |
| IFNA around something with a FILTER in it | Same | Refused: "Excel gives #CALC! when nothing is found, and IFNA doesn't catch that." |
| Ranges put together in `{ }` | Not in question | Refused: "Excel can't put ranges together in { }. Use HSTACK or VSTACK, in Excel 2024 or newer." |
| INDEX of more columns with one number, such as INDEX(A:C,2) | Same | INDEX(A:C,2,0) |
| INDEX or OFFSET with a list of places | Refused, because Google Sheets only gives the first | Refused |
| ROW or COLUMN of a range, such as ROW(1:3) | ARRAYFORMULA around it | Same, for Excel 2021 or newer |
| Two ranges that cross (a space), or that are joined by a comma | Refused | Not in question |
| SORTBY of cells next to each other | Refused with sorting by column | Not in question |
| SEARCH for a typed text with `*`, `?` or `~` | Refused: Excel takes them for any letters, and Google Sheets may look for the sign itself | Refused |
| CHAR of a typed number | UNICHAR of the sign that Windows has from 128 to 159. Over 255 is refused | UNICHAR from 128 on, and for a cell |
| An answer that is left out, such as `=IF(A1>1,5,)` | 0 in its place | 0 in a calculation, "" as the answer or in a text, refused anywhere else |

To SQL and DAX, ranges of one table with other rows, such as `=SUM(B2:B9)-SUM(B10:B20)`, are refused: each of them would be about all rows.

To SQL and DAX, for one row.

**Empty cells become what they are in a sheet.** When a column can be empty, or that isn't answered, the tool writes `COALESCE(x, 0)` for a number in a calculation, a comparison or as an answer, and `COALESCE(x, '')` for a text. DAX has COALESCE too. The table leaves it out. The conditions of a total never get it, because an empty cell doesn't count there. An empty date in a calculation or a comparison is refused, and so is one as the answer: "An empty date counts as 0 in a sheet. What should it be?"

| Formula | PostgreSQL | SQL Server | MySQL | DAX |
| --- | --- | --- | --- | --- |
| `+` `-` `*` with numbers | Same | Same | Same | Same |
| A date plus or minus a whole number of days | `x + n::integer` | `DATEADD(day, n, x)` | `DATE_ADD(x, INTERVAL n DAY)` | `x + n` |
| A date minus a date, DAYS | `a - b` | `DATEDIFF(day, b, a)` | `DATEDIFF(a, b)` | `DATEDIFF(b, a, DAY)` |
| `a/b` | `a::numeric / NULLIF(b, 0)` | `CAST(a AS float) / NULLIF(b, 0)` | `a * 1.0e0 / NULLIF(b, 0)` | `DIVIDE(a, b)` |
| `a^b` | `POWER(a::numeric, b)` | `POWER(CAST(a AS float), b)` | `POWER(a, b)` | `POWER(a, b)` |
| A minus in front, `%` | `(-a)`, `(a / 100.0)` | The same | The same | `(-a)`, `(a / 100)`. The parentheses are always there, because `-2^2` is 4 in a sheet and -4 elsewhere |
| `a&b` with texts and whole numbers | `CONCAT(a, b)` | `CONCAT(a, b)` | `CONCAT(a, b)`, with COALESCE around each | `a & b` |
| `=` `<>` `<` `<=` `>` `>=` | Same | Same | Same | Same |
| ISBLANK(x) | `x IS NULL` | The same | The same | `ISBLANK(x)` |
| `x=""` for a number or a date | `x IS NULL` | The same | The same | `ISBLANK(x)` |
| `x=""` for a text | `COALESCE(x, '') = ''` | The same | The same | `x = ""` |
| `x=TRUE`, or a yes or no as a condition | `COALESCE(x, FALSE)` | `COALESCE(x, 0) = 1` | `COALESCE(x, FALSE)` | `COALESCE(x, FALSE())`. Inside AND the fallback is TRUE or 1, because a sheet leaves an empty cell out there |
| IF, IFS, SWITCH | `CASE WHEN ... THEN ... ELSE ... END` | The same | The same | `IF`, `SWITCH(TRUE(), ...)`, `SWITCH` |
| AND, OR, NOT | `AND`, `OR`, `NOT` | The same | The same | `&&`, `\|\|`, `NOT` |
| A comparison as the answer | Same | `CASE WHEN ... THEN 1 ELSE 0 END` | Same. It shows as 1 or 0 | Same |
| IFERROR(a/b, y) | `CASE WHEN b = 0 THEN y ELSE a::numeric / b END` | The same, with the division of SQL Server | The same, with the division of MySQL | `IF(b = 0, y, a / b)` |
| ROUND(x, n) | `ROUND(x::numeric, n)` | `ROUND(CAST(x AS decimal(38, 10)), n)` | `ROUND(CAST(x AS DECIMAL(38, 10)), n)` | `ROUND(x, n)` |
| INT(x) | `FLOOR(x)` | `FLOOR(x)` | `FLOOR(x)` | `INT(x)` |
| ABS, SQRT | Same | Same | Same | Same |
| MOD(a, b) | `a - b * FLOOR(a::numeric / NULLIF(b, 0))` | `a - b * FLOOR(CAST(a AS float) / NULLIF(b, 0))` | `a - b * FLOOR(a * 1.0e0 / NULLIF(b, 0))` | `IF(b = 0, BLANK(), MOD(a, b))` |
| LEFT, RIGHT of a text, with a typed number from 0 | Same. Without a number, 1 is filled in | The same | The same | The same |
| MID(x, s, n) of a text, with typed numbers and s from 1 | `SUBSTRING(x, s, n)` | `SUBSTRING(x, s, n)` | `SUBSTRING(x, s, n)` | `MID(x, s, n)` |
| LEN(x) of a text | `LENGTH(x)` | `LEN(x + '.') - 1`, because LEN doesn't count spaces at the end | `CHAR_LENGTH(x)` | `LEN(x)` |
| UPPER, LOWER | Same | Same | Same | Same |
| TRIM(x) | `TRIM(REGEXP_REPLACE(x, ' +', ' ', 'g'))` | `TRIM(REPLACE(REPLACE(REPLACE(x, ' ', ' ' + CHAR(7)), CHAR(7) + ' ', ''), CHAR(7), ''))` | `TRIM(REGEXP_REPLACE(x, ' +', ' '))` | `TRIM(x)` |
| SUBSTITUTE(x, a, b) | `REPLACE(x, a, b)` | `REPLACE(x COLLATE Latin1_General_BIN2, a, b)`, because capital letters matter here. When the result is compared, `COLLATE DATABASE_DEFAULT` goes behind it | `REPLACE(x, a, b)` | `SUBSTITUTE(x, a, b)` |
| TODAY() | `CURRENT_DATE` | `CAST(GETDATE() AS date)` | `CURRENT_DATE` | `TODAY()` |
| DATE with three typed numbers that are a real date from 1900 on | `DATE '2027-03-04'` | `CAST('20270304' AS date)` | `DATE '2027-03-04'` | `DATE(2027, 3, 4)` |
| YEAR, MONTH, DAY | `EXTRACT(YEAR FROM x)` | `YEAR(x)` | `YEAR(x)` | `YEAR(x)` |
| WEEKDAY(x), also with 1 or 2 | `EXTRACT(DOW FROM x) + 1`, and `EXTRACT(ISODOW FROM x)` for 2 | `(DATEDIFF(day, '19000107', x) % 7) + 1`, and the same from `'19000101'` for 2 | `DAYOFWEEK(x)`, and `WEEKDAY(x) + 1` for 2 | `WEEKDAY(x, 1)`, and `WEEKDAY(x, 2)` |
| EDATE(x, n), with a whole number | `(x + n * INTERVAL '1 month')::date` | `DATEADD(month, n, x)` | `DATE_ADD(x, INTERVAL n MONTH)` | `EDATE(x, n)` |
| EOMONTH(x, n), with a whole number | `(DATE_TRUNC('month', x) + (n + 1) * INTERVAL '1 month' - INTERVAL '1 day')::date` | `EOMONTH(x, n)` | `LAST_DAY(DATE_ADD(x, INTERVAL n MONTH))` | `EOMONTH(x, n)` |

Two kinds don't mix. A number and a text as two answers of one IF, a number compared with a text, a lookup of a number in a text column, and a text function on a number are refused: "One of these is a number and the other is a text. Which one should it be?" An IF without a last answer is refused too: "What should show otherwise? A sheet says FALSE." So is `&` with a date, a yes or no, or a number with decimals, because a sheet writes 46450 for a date.

**Typed texts.** `'` is written twice, `\` too in MySQL, and `"` twice in DAX. A text for SQL Server with letters outside plain English starts with `N'`. `LIKE` always names its `ESCAPE` sign.

To SQL and DAX, for a range:

| Formula | SQL | DAX |
| --- | --- | --- |
| SUM, MIN, MAX of a number | `COALESCE(SUM(x), 0)`, and so on, because a sheet gives 0 without rows. For a whole number in SQL Server, `SUM(CAST(x AS bigint))` | `COALESCE(SUM(x), 0)`, and so on |
| MIN, MAX of a date | `MIN(x)`, `MAX(x)` | The same |
| AVERAGE | `AVG(x)` in PostgreSQL, `AVG(CAST(x AS float))` in SQL Server and `AVG(x * 1.0e0)` in MySQL | `AVERAGE(x)` |
| COUNT of a number or a date | `COUNT(x)` | `COALESCE(COUNT(x), 0)` |
| COUNT, SUM, AVERAGE, MIN or MAX of a text or a yes or no | Refused: "These only take numbers, so this is 0 or an error in a sheet." For COUNT also: "Did you mean COUNTA?" | The same |
| COUNTA | `COUNT(x)` | `COALESCE(COUNTA(x), 0)` |
| ROWS | `COUNT(*)` | `COALESCE(COUNTROWS(t), 0)` |
| COUNTUNIQUE | `COUNT(DISTINCT x)` | `COALESCE(DISTINCTCOUNTNOBLANK(x), 0)` |
| ROWS(UNIQUE(x)) | `COUNT(DISTINCT x) + COALESCE(MAX(CASE WHEN x IS NULL THEN 1 ELSE 0 END), 0)`, because an empty cell is one more | `DISTINCTCOUNT(x)` |
| SUMIF, SUMIFS | `COALESCE(SUM(x), 0) ... WHERE` | `COALESCE(CALCULATE(SUM(x), KEEPFILTERS(...)), 0)` |
| COUNTIF, COUNTIFS | `COUNT(*) ... WHERE` | `COALESCE(CALCULATE(COUNTROWS(t), KEEPFILTERS(...)), 0)` |
| AVERAGEIF, AVERAGEIFS | `AVG` as above, with `WHERE` | `CALCULATE(AVERAGE(x), KEEPFILTERS(...))` |
| MINIFS, MAXIFS | `COALESCE(MIN(x), 0) ... WHERE` | `COALESCE(CALCULATE(MIN(x), KEEPFILTERS(...)), 0)` |
| SUMPRODUCT of two ranges | `COALESCE(SUM(x * y), 0)` | `COALESCE(SUMX(t, x * y), 0)` |
| XLOOKUP without a mode, VLOOKUP with FALSE, INDEX with MATCH 0 | `LEFT JOIN` | `LOOKUPVALUE(result, search, value)` |
| The same with a text for "not found", or IFNA or IFERROR around it | `CASE WHEN p.key IS NULL THEN y ELSE p.result END`. The key is looked at, so an empty result isn't "not found" | `LOOKUPVALUE(result, search, value, y)` |

**Conditions in DAX.** An empty cell counts as 0 there, and not in a sheet. So `"<100"`, `"<=100"`, `">=0"`, `0` and the like become `x < 100 && NOT ISBLANK(x)`, and `"<>0"` becomes `x <> 0 || ISBLANK(x)`. The tool adds it when 0 fits the condition.

**Dates in conditions.** `">="&DATE(2027,3,4)` is converted. `">=3/4/2027"` is refused: "Is that March 4 or April 3? Write DATE(2027,3,4)."

KEEPFILTERS is there because a condition in CALCULATE otherwise replaces the filter of the report on that column, and the total for North would show in every region.

- A condition such as `">=100"` becomes `x >= 100`. For `">="&F1`, F1 is one value and no column, so "What each cell is" asks for it: "One value: 100".
- `"<>North"` becomes `(x <> 'North' OR x IS NULL)` in SQL, because an empty cell counts there in a sheet. `"="` becomes `x IS NULL`, `""` also takes an empty text, and `"<>"` becomes `x IS NOT NULL`.
- One with `*` or `?` becomes `LIKE` in SQL, with `%`, `_` and `[` in the text itself escaped and `~*` as a plain sign, and in DAX it is refused unless it is "starts with", "ends with" or "contains".
- Two totals whose conditions aren't exactly the same, such as `=SUMIFS(...)/SUMIFS(...)`, or `=SUMIFS(...)/SUM(...)`, become `SUM(CASE WHEN ... THEN x END)` in SQL.
- LET is taken apart: `WITH` isn't needed, because each name is put in its place. For DAX it becomes `VAR` and `RETURN`.

### R11. What it refuses

A refusal names the part, marks it in the formula and gives one line why. This table is for SQL and DAX. Between Excel and Google Sheets, only what R10 refuses is refused. Then there is no result at all, never half of one.

| Part | Why |
| --- | --- |
| OFFSET, INDIRECT, ROW, COLUMN, ADDRESS, CELL, and MATCH without INDEX | "It is about the place of a cell. A table in a database has no places." |
| VLOOKUP, HLOOKUP, INDEX with MATCH, XLOOKUP or LOOKUP with a near match | "It takes the nearest value below or above. In a database that is a join on a range, and you have to choose what to do with ties." |
| FILTER, SORT, UNIQUE, SEQUENCE and others that give a list | "It gives more than one value. In a database that is a query of its own." |
| XLOOKUP that searches from the last row, or with `*` and `?`, and a value to find with those signs | "A database has no first or last row, and reads no signs with a meaning." |
| The fourth part of SUBSTITUTE, a type of WEEKDAY from 3 on, MID from below 1, a half month, a DATE that isn't a real date or is made from cells | "There is no equal that gives the same answer." |
| TEXT | "Each program has its own codes for how a number or a date looks. Do that where it is shown." |
| IFERROR around something other than a division or a lookup | "It hides every error, and a database stops at an error. Which one do you expect?" |
| LAMBDA, a name from the file, a cell of another file | "The tool can't see what it stands for." |
| A function that isn't in R10 | "There is no rule for MEDIAN yet." |
| A cell from another row | "This looks at the row above. A table has no row above, unless you say in which order. The window function builder does that." |

These are refused too, though an answer may exist:

| Part | Why |
| --- | --- |
| SWITCH with "" or FALSE, on a cell that can be empty | "SWITCH doesn't see an empty cell as "" or FALSE in a sheet. Use IF for that one." |
| `SUM(B2:B9*C2:C9)` | "This calculates with whole columns first. For the total of two columns, use SUMPRODUCT(B2:B9,C2:C9)." |
| A condition such as "100" or "1E5" on a column with texts | "COUNTIF and SUMIFS see 100 and "100" as the same, and 007 and 7 too. In a database a text only equals itself. Is this column a number?" |
| A condition such as `">1.5"` on a column with numbers, in a formula with a decimal comma, because a sheet can read a day there. And 1.000 as the value of a cell where a number has to be, because it is a thousand there | "One of these is a number and the other is a text. Which one should it be?" |
| A lookup and a total in one formula | "This has a lookup and a total in one formula. When the lookup finds two rows, the total counts them twice. Take them one at a time." |
| More than 40 cells and ranges | "This has more than 40 different cells and ranges. Convert it in parts." |
| A date that can be empty, in a calculation, a comparison or as the answer | "An empty date counts as 0 in a sheet. What should it be?" |

### R12. What will differ

"What differs" lists what applies to this formula and this program. Each has a small example.

| Difference | Shown when | Words |
| --- | --- | --- |
| A hidden sign | The formula, a name or a value has a sign without a width, or one that turns the direction of the letters | The formula or a name has a sign that you can't see, and the result has it too. It can also show letters in another order than they are in. Type that part again |
| Capital letters | Texts are compared | Excel and Google Sheets see "north" and "North" as the same, also when they count or look up. UNIQUE and COUNTUNIQUE of Google Sheets may see two. PostgreSQL always sees two. SQL Server and MySQL usually see them as the same, depending on how the database was set up, and MySQL can also see é and e as the same. DAX sees them as the same |
| Empty cells | A cell can be empty | In a sheet an empty cell counts as 0 or as an empty text. In SQL it is NULL, and anything added to it is NULL. In DAX it is BLANK, and a calculation with only BLANKs stays BLANK. The tool wrote COALESCE to get the answer of the sheet. Take it off when an empty value shouldn't count as 0. When an empty text is the whole answer, a sheet shows 0. The two sentences about COALESCE only show when it is in the result |
| Many rows | COUNTUNIQUE of a range, to Excel | This works in every version of Excel, also with empty cells, but it is slow for more than some thousands of rows |
| More is hidden | FILTER with a value for "nothing found", to Google Sheets | IFNA shows your text when nothing is found, and also when there is a #N/A inside the range |
| Dividing by zero | There is a division by something other than a typed number, or MOD | A sheet shows #DIV/0!, and so does everything that uses it. This gives NULL, or BLANK in DAX. In a longer formula BLANK counts as 0, and an IF goes on, often to its last answer |
| Decimals | MOD or INT with a number with decimals | A sheet keeps 0.3 as a hair less, so =MOD(0.3,0.1) is 0.1 there. A database can say 0 |
| One bad row | `^` for SQL, and SQRT for PostgreSQL and SQL Server | A sheet shows an error in that cell. A database stops the whole query |
| The root of less than 0 | SQRT for MySQL and DAX, and `^` for DAX unless the power is a typed whole number | A sheet shows #NUM!. MySQL gives NULL, and an IF then goes on, often to its last answer. In DAX it is an error |
| AND and OR of empty cells | AND or OR with only cells that can be empty | When all of the cells are empty, a sheet shows #VALUE!. Here AND is true then, and OR is false |
| Whole numbers | A division, for PostgreSQL and SQL Server | 5/2 is 2 there with whole numbers, so the tool made the first one a number with decimals |
| The number of a weekday | WEEKDAY | Each program starts at another day. The result was made to start as in the sheet |
| Rounding | ROUND | 2.5 becomes 3 in all of them, because the tool makes an exact number of it first. That keeps 10 decimals in SQL Server and MySQL. For DAX: 2.5 becomes 3 here, as in a sheet |
| A total without rows | An average, for SQL and DAX | A sheet gives #DIV/0!. This gives NULL, or BLANK in DAX. A sum or a count gives 0, as in a sheet. In a longer formula an IF then goes on, often to its last answer, and a text or a sum can go on without it, where a sheet shows the error |
| A date without rows | MIN or MAX of a date, also with conditions | The first or last date of no rows is 0 in a sheet, and that is before every other date. This gives NULL, or BLANK in DAX. In a longer formula an IF can then take its last answer |
| No rule fits | IFS or SWITCH without a last answer | A sheet gives #N/A. This gives NULL, or BLANK in DAX. In a longer formula an IF then goes on, often to its last answer, and a text or a sum can go on without it, where a sheet shows the error |
| TRUE and FALSE | A yes or no as the answer, for SQL Server and MySQL | This gives 1 for TRUE and 0 for FALSE |
| Which rows | A range | A range has the rows that you typed, such as 2 to 500. This takes all rows of the table. ROWS(A2:A500) is 499, also when only 300 are filled in |
| The heading | A count of a range that starts in row 1, or of a whole column | This range starts in the first row, so a sheet can count the heading too, and with a whole column also every empty cell under the list. Here only the rows of the table count. Was there a "-1" for the heading? Take it off |
| A range that moves | A range without $ in front of its rows, in a formula about one row | This range moves along when the formula is copied down. The result here takes all rows of the table |
| Signs with a meaning | A lookup of a text with VLOOKUP or MATCH | In a sheet, a cell to find with `*`, `?` or `~` finds more than itself. Here it doesn't. The tool can't see your cells |
| Codes that look like numbers | A condition that comes from the row, on a column with texts | COUNTIF and SUMIFS see 007 and 7 as the same, and two numbers that differ after 15 digits too. A cell with `*`, `?` or `~`, or one that starts with `<`, `>` or `=`, counts others than itself. Here each text only counts itself |
| Patterns | A REGEX function, between Excel and Google Sheets | They use two kinds of patterns. Simple ones are the same |
| Numbers in the parts | TEXTSPLIT and SPLIT, between Excel and Google Sheets | The parts of TEXTSPLIT are texts. SPLIT may make a number of them, so "007" becomes 7 |
| A lookup that finds two | A lookup | A sheet takes the first one. A JOIN gives two rows, so totals can double. LOOKUPVALUE gives an error when they differ, or your text for "not found" when there is one. The join checker shows how to count them |
| A lookup that finds nothing | A lookup without an answer for "not found" | A sheet gives #N/A. This gives NULL, or BLANK in DAX. In a longer formula an IF then goes on, often to its last answer, and a text or a sum can go on without it, where a sheet shows the error |
| A lookup that finds an empty cell | A lookup of a column that can be empty, for DAX | In a sheet it counts as 0, or as an empty text behind &. This gives BLANK, the same as when nothing is found, and a calculation with only BLANKs stays BLANK |
| Spaces at the end | Texts are compared, for SQL Server, MySQL and DAX | "North " and "North" are the same in SQL Server, and in many MySQL databases. Power BI takes them off when it loads the data |
| Dates before March 1900 | A typed DATE in January or February 1900, between Excel and Google Sheets, or from Excel to SQL or DAX | Excel thinks that 1900 was a leap year, so older dates are one day apart |
| Empty dates | YEAR, MONTH, DAY, EOMONTH, WEEKNUM, ISOWEEKNUM, or TEXT as a date, of a cell, between Excel and Google Sheets | An empty cell counts as day 0. That is in January 1900 in Excel, and December 30, 1899 in Google Sheets. So rows without a date count in another month and year. Leave them out with a condition such as A2:A9<>"" |
| TRUE in SUMPRODUCT | A part of it is a comparison or another yes or no, between Excel and Google Sheets | Excel counts TRUE as 0 there, and Google Sheets as 1. Write `--` in front of that part, so that both count it as 1 |
| Signs in SEARCH | It looks for the text of a cell, between Excel and Google Sheets | In Excel, `*` and `?` in the text to find stand for any letters. Google Sheets may look for the sign itself. The tool can't see your cells |
| The numbers of signs | CHAR of a cell, to Google Sheets | From 128 to 159, CHAR gives other signs in the two programs. The tool can't see the number |
| An empty cell as the answer | A cell, a lookup or a list of cells can be the whole answer, between Excel and Google Sheets | When the answer is an empty cell, Excel shows 0, and Google Sheets shows nothing |
| Today | TODAY | A server can be in another time zone. In a calculated column of Power BI it is the day of the last refresh |
| Filters in the report | A measure, for DAX | A measure changes with the filters of the report, and a cell in a sheet doesn't. The conditions of this one come on top of those filters. Because it gives 0 and not BLANK, a table in the report can show every name, also those without rows |

- Between Excel and Google Sheets, differences are also the version of Excel, and a country that uses ";" between the parts.
- "I have looked at these" is a field for what was decided, up to 300 characters. It is cleared when "To" changes to a program with a difference that wasn't there, or while its cells aren't all named.
- When no line applies: "The tool knows no difference for this formula. Still try it on a few rows."

### R13. The result

"The result" shows the formula, query or DAX, with "Copy". SQL is a whole `SELECT` that can be run, with the name of the table.

- Always under it: "This was made by written rules, not AI, and it wasn't run on your data."
- For DAX: "The tool's tests can't run DAX, so nobody ran this one. Try it in Power BI first."
- For SQL: "The rules were tested on PostgreSQL, SQL Server and MySQL." It names only the ones that the tests really run.
- "I tried it" is a check box with a field "How", up to 200 characters. Both are cleared when the formula, "From", "To", the table or a cell changes.

### R14. The accuracy test

`formula-checker` writes 150 questions before any code exists, and never sees the code: a formula, where it goes, the columns with a few rows, and the expected value, or that it has to be refused. Half stay closed until the last step, with a fingerprint of them in the project.

- Every formula for a sheet is calculated by LibreOffice on GitHub, and every query is run on PostgreSQL, SQL Server and MySQL, in the way of the accuracy test of the SQL translator. The answers have to be the same as in the sheet, apart from what "What differs" says.
- DAX is compared as text with the expected answer, because nothing here can run it. The product owner tries ten in Power BI.
- Zero wrong answers. A wrong answer in the closed half without a warning blocks the milestone.

### R15. Sample conversions

- A "See it with sample conversions" button on the empty state opens `/tools/formula-converter/sample`: the same tool with 16 invented conversions, some ready and some with something missing. Every status is there.
- A line at the top of that page says "These are sample conversions. Change anything you like. Your own conversions are kept separately.", with a "Go to your own conversions" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's conversions.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample conversions" puts them all back.

## Import

### R16. Import

- An "Import conversions" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a conversion already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each conversion found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 conversions" (the real number).
- CSV: column names may be in any order and any letter case. Required column: formula. Ignored, because the tool works them out: result, differences, missing.
- Rows with the same "conversion number" belong together. Without that column, neighboring rows with the same title become one conversion.
- Each row is a cell or range with its column. The other choices can't differ from row to row.
- "from" is Excel or Google Sheets, and empty is Excel. "to" is Excel, Google Sheets, PostgreSQL, SQL Server, MySQL or DAX.
- "kind" is whole number, number, text, date, date with a time, yes or no, or one value. "value" is only for one value. "can be empty" is yes, no or empty.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new conversion. Code block marks around the text are ignored. Text that is not part of a conversion is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That conversion is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported conversions get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported conversion is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to convert a formula the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a formula in another program, SQL or DAX." | Downloads `convert-formula.zip` |

- Both come from one file, `src/tools/formula-converter/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `convert-formula/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open conversion | The layout below |
| Download CSV | All conversions | `conversions.csv`. One row for each cell or range, and one for a conversion without any. Columns: name, from, to, formula, main table, cell, table, column, kind, value, can be empty, looked at, tried, how, result, differences, missing, conversion number. "name" is the title |
| Download backup | All conversions | The saved JSON, as a file |
| Restore backup | All conversions | Reads a backup file. Asks before replacing existing work |

```
## Sales in the north

- **From:** Excel
- **To:** PostgreSQL
- **Table:** sales
- **Looked at:** Regions are always written the same way
- **Tried:** Yes, on the rows of March

```
=SUMIFS(C2:C500,A2:A500,"North")
```

| Cell | Table | Column | Kind | Can be empty |
| --- | --- | --- | --- | --- |
| A2:A500 | sales | region | Text | No |
| C2:C500 | sales | amount | Number | Yes |
```

An unfinished conversion exports too. The result and what differs are added under the table, and import leaves them out, because it makes them again. The first line is "Result for PostgreSQL", with the result as code on one line. The table has a column "Value" before "Can be empty" when a cell is one value. "Looked at" is left out when nothing differs.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your conversions" with a New conversion button, and the editor.

- **Empty state:** "Take a formula somewhere else", then "Paste a formula from Excel or Google Sheets, and choose the other one, PostgreSQL, SQL Server, MySQL or DAX. You get the result and what will behave differently. When there is no equal, the tool says so.", with "Start your first conversion", "See it with sample conversions", "Import conversions" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate conversion" and "Delete conversion" beside it, then "The formula" with "From" and "To", "What each cell is", "The result" with "I tried it", "What differs", then the agent instructions. The callout and the counts are in the bottom bar.
- **Formulas** show in `--font-mono`, where `l`, `1`, `O` and `0` are different, and each has a "Copy" button. A long one breaks over several lines, or scrolls inside its own box.
- **Under 700px:** the list is the first screen. Opening a conversion shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the conversion open, and a new visit starts at the list.
- **Words that find it:** "excel to sql", "excel formula to google sheets", "excel to dax", "convert formula", "SUMIFS in sql", "VLOOKUP in sql", "power bi formula".

## Acceptance criteria

### Conversions (step 77.6)

- **AC-1 (allows)** Given no conversions, when I choose "Start your first conversion", then a new conversion called "Untitled conversion" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a conversion, when I choose "New conversion", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a conversion, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a conversion, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled conversion" again.

### The formula (step 77.3)

- **AC-6 (allows)** Given a formula in Excel or Google Sheets, in both ways of writing, then I can choose where it goes, and not the other way around.
- **AC-7 (refuses)** Given a formula that isn't closed, then its place is named and there is no result.
- **AC-8 (allows)** Given SQL or DAX, then each different cell or range is asked for once, and `$` makes no second line of it.
- **AC-9 (allows)** Given `Sales[Amount]`, then its table and column are filled in.
- **AC-10 (edge)** Given a column called `Order date`, then it is quoted in the way of each program, and a quote in a name can't break out of it.

### The result (step 77.3)

- **AC-11 (allows)** Given every row in R10, then the result is as in the table, and gives the same value in LibreOffice, PostgreSQL, SQL Server and MySQL as the formula, for at least three rows of data each.
- **AC-12 (allows)** Given `=B2*C2`, then it is a calculation for each row. Given `=SUM(B:B)`, then it is a total. Given `=B2/SUM(B:B)`, then it is both.
- **AC-13 (allows)** Given DAX, then the page says whether it is a calculated column or a measure, and that nobody ran it.
- **AC-14 (refuses)** Given each part in R11, then it is named with its reason, and there is no result.
- **AC-15 (refuses)** Given a function that no table has, then it is refused by name.
- **AC-16 (refuses)** Given `=B3-B2`, then it is refused, and the window function builder is named.
- **AC-17 (allows)** Given "I tried it", when I change the formula or a column, then the check mark is gone.

### What differs (step 77.5)

- **AC-18 (allows)** Given each line in R12, then it shows when it applies, and not when it doesn't.
- **AC-19 (refuses)** Given two whole numbers, then 5/2 is 2.5, 1/3 has at least 10 decimals and 2^-2 is 0.25 in every database.
- **AC-20 (refuses)** Given a column with empty cells, then the result is that of the sheet, and the page says what NULL does. Given "<>North", then the empty ones count.
- **AC-21 (allows)** Given differences, then the status waits until I write that I looked at them.

### Accuracy (step 77.8)

- **AC-22 (refuses)** Given the 150 questions of R14, then no answer is wrong without a warning, and none that has to be refused gets a result.

### Status (step 77.6)

- **AC-23 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-24 (allows)** Given everything that is needed, then the status is "Converted" and no callout shows.

### Saving (step 77.6)

- **AC-25 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same conversion is open.
- **AC-26 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-27 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-28 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 77.7)

- **AC-29 (allows)** Given a conversion, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-30 (allows)** Given conversions with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a conversion without any.
- **AC-31 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-32 (refuses)** Given existing conversions, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-33 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 77.7)

- **AC-34 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two conversions with the same title.
- **AC-35 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that conversion, and adding it gives the same work.
- **AC-36 (refuses)** Given I have two conversions, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-37 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-38 (refuses)** Given a CSV with no "formula" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-39 (edge)** Given a file with one good conversion and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-40 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-41 (refuses)** Given a CSV with text after the last column, then that conversion is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-42 (refuses)** Given pasted text with a note after the conversion, when I preview it, then the note is named and is not in any field.
- **AC-43 (refuses)** Given I have just imported three conversions and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 77.7)

- **AC-44 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-45 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-46 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one conversion with nothing missing, with no errors.
- **AC-47 (refuses)** Given `SKILL.md`, then it says to ask which column each cell stands for, to say whether it is about one row or a total, to refuse a formula about the place of a cell, to list what will differ, and to say that it wasn't run.
- **AC-48 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-49 (allows)** Given the row is open, when I choose "Download skill", then I get `convert-formula.zip`, which holds only `convert-formula/SKILL.md`, with a name and a description that agents accept.

### Use (step 77.6)

- **AC-50 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-51 (allows)** Given only a keyboard, then I can make a conversion, copy it, delete it and bring it back.
- **AC-52 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a conversion, then the page does not scroll sideways.
- **AC-53 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample conversions (step 77.7)

- **AC-54 (allows)** Given no conversions, when I choose "See it with sample conversions", then the tool opens with 16 sample conversions, and every status is there.
- **AC-55 (refuses)** Given I have conversions of my own, when I change or delete a sample, then my own conversions are unchanged, and "Go to your own conversions" shows them.

## Known limits

- A whole number times a very large one, such as 1,000,000,000, can stop a database, and no line says so.
- `0^0` is an error in Excel and 1 in a database.
- XLOOKUP of an empty cell finds the first empty cell in Excel, and nothing in a database.
- COUNTUNIQUE of a whole column that is empty gives #CALC! in Excel.
- On a computer with ";" between the parts and a decimal point, such as one with Swiss settings, `">1.5"` is refused too.
- No DAX of this tool was ever run.

## Out of scope

- Sending conversions to another tool, or importing another tool's files
- Any AI on the site
- From SQL or DAX to a formula
- Other databases, and Power Query (M)
- A whole sheet at once
- Running anything on the visitor's data
- Macros and Apps Script

## Decisions

Approved by the product owner on 29 December 2026.

| Question | Choice |
| --- | --- |
| What does dividing by zero give in SQL? | NULL, with NULLIF, because an error would stop the whole query. The page says so |
| Is there half a result when one part is refused? | No. A half query that runs is worse than none |
| When is it done? | When the visitor tried it. The tool can't |
| Are lookups converted? | Yes, for an exact match, to a LEFT JOIN, with the warning about two matches |
| Is TEXT converted? | No. The codes differ in every program, and a wrong month and minute look alike |
| Where is the SQL tested? | Decided by the product owner: PostgreSQL as now, MySQL on GitHub, and SQL Server in a test database on the product owner's computer that is deleted afterward |
| What was approved on 31 December 2026? | The new lines and words under "What differs" (R12). What is refused though an answer may exist (R10 and R11). 1.5 as the value of a cell stays one and a half in a formula with a decimal comma, and `">1.5"` in such a formula is refused |
