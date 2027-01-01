# Spec: Conditional formula builder

Tool id: `conditional-formula`
Status: approved 2026-12-29, updated 2026-12-31

## Purpose

Turns a small table of rules into one formula: a label or a number for each row, or a total of the rows that fit. The tool's point of view: the rules have to say what happens in every case. It shows the case that no rule covers, and the rule that can never be reached.

## What the visitor can do

1. Create, rename, duplicate and delete rule sets.
2. Fill in a small table of rules, on one to three columns.
3. See a case that no rule covers, with an example, and a rule that is never reached.
4. See the answers for values on both sides of each limit.
5. Copy the formula, with IFS or with IF in IF for older versions, or SUMIFS, COUNTIFS or AVERAGEIFS.
6. See at a glance which rule sets are ready and what each unready one is missing.
7. Export one rule set or all of them.
8. Import rule sets from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:conditional-formula:v1`.

```
{
  "sets": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "program": "excel or sheets",
      "kind": "label or total",
      "total": "sum, count or average",
      "add": "string, up to 80 characters",
      "otherwise": "string, up to 120 characters",
      "otherwiseKind": "empty, text, number or cell",
      "keep": "string, up to 200 characters",
      "copies": "empty or yes",
      "sameCell": "empty or yes",
      "semicolon": "empty or yes",
      "columns": [
        {
          "id": "string, unique within the rule set",
          "name": "string, up to 80 characters",
          "kind": "number, date or text",
          "cell": "string, up to 80 characters"
        }
      ],
      "rules": [
        {
          "id": "string, unique within the rule set",
          "answer": "string, up to 120 characters",
          "answerKind": "text, number or cell",
          "op1": "any, is, not, under, most, over, least, between, blank or filled",
          "a1": "string, up to 80 characters",
          "b1": "string, up to 80 characters",
          "op2": "as op1",
          "a2": "string, up to 80 characters",
          "b2": "string, up to 80 characters",
          "op3": "as op1",
          "a3": "string, up to 80 characters",
          "b3": "string, up to 80 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A rule set holds 1 to 3 columns and up to 20 rules. "op1", "a1" and "b1" are the condition on the first column. "cell" is where the column is: a cell such as A2 for a label, and a range such as A2:A500 for a total. "copies" is "I will copy it", "sameCell" is "Keep the same cell in every row" and "semicolon" is "My sheet uses ;" (R13).

## Rules

### R1. Status of a rule set

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | A column has no name or no cell, or one that can't be read | "Name the columns" |
| 2 | There are no rules | "Add a rule" |
| 3 | A condition has no value, or one that isn't of the kind of its column. Or an average leaves out one day (R8) | "Finish every condition" |
| 4 | A rule has no answer, or one that isn't the number or cell it should be, or is a calculation (only for a label) | "Fill in every answer" |
| 5 | A total to add up or average has no range, or something that isn't one, or the ranges don't have the same number of rows and columns | "Fix the ranges" |
| 6 | A rule can never be reached (R10) | "Fix a rule that never counts" |
| 7 | Something isn't covered (R9), and "Otherwise" is empty. Or "Otherwise" is a number or a cell that can't be read | "Say what happens otherwise" |
| 8 | An empty cell gets the answer of a rule about numbers or dates (R11), and there is no reason | "Say what an empty cell gets" |
| 9 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

### R2. Title

New rule sets are added at the top of the list, titled "Untitled rule set". A title can't be empty: clearing it gives "Untitled rule set" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Name the columns | Which column do the rules look at, and in which cell is its first value? | Go to the first column |
|  | In which cell is the first value of "Region"? For a total: In which cells is "Region", such as B2:B500? | Go to the second column |
|  | "B" isn't one cell. Write the first one, such as A2. | Go to the first column |
|  | "A2:A" has no last row. Write it as A2:A500, or A:A. | Go to the first column |
| Add a rule | What is the first rule? | Add a rule |
| Finish every condition | Rule 2 has no number behind "under". | Go to rule 2 |
|  | "Marhc 3" isn't a date. Write it as 2027-03-03. | Go to rule 2 |
|  | An average can't leave out one day. Use "before" or "after", or make a sum and a count. | Go to rule 1 |
| Fill in every answer | What does a row get when it fits rule 2? | Go to rule 2 |
|  | "x" isn't a number. Write it as 1200.50, or choose "a text". | Go to rule 2 |
|  | "x" isn't a cell. Write it as B2, or choose "a text". | Go to rule 2 |
|  | "B2*0.05" is a calculation, and an answer here is a number, a text or a cell. Give the rate, such as 0.05, and multiply by the cell in front of the finished formula. | Go to rule 2 |
| Fix the ranges | B2:B500 has 499 rows and C2:C400 has 399. They have to be the same. | Go to the ranges |
|  | Which numbers do you want to add up? Write the range, such as C2:C500. | Go to the ranges |
| Fix a rule that never counts | Rule 3 is never reached. Everything that fits it already fits rule 1. | Go to rule 3 |
|  | Rule 2 never fits, because 10 is more than 5. | Go to rule 2 |
| Say what happens otherwise | No rule covers exactly 100. What should it get? | Go to "Otherwise" |
| Say what an empty cell gets | An empty cell counts as 0, so it gets "Low". Add a rule for empty cells, or say why it's fine. With 20 rules, it only asks to say why it's fine. | Go to "Empty cells" |

### R4. Counts

The bottom bar shows, for the open rule set: the number of rules ("4 rules"), and how many cases aren't covered by a rule ("2 not covered"). One is written as "1 rule". A count of zero is still shown. A total shows only its rules. With "Otherwise" filled in, nothing is "not covered".

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Two kinds

"What do you want?" has "Give each row a label or a number" and "Add up or count the rows that fit". A new rule set has the first.

- **A label or a number.** Up to 20 rules. The first one that fits wins. Each has an answer: a text, a number, or a cell such as B2. A calculation is refused when it is sure to be one (R3), because it would come out as words.
- **A total.** One rule only. Its conditions all have to fit. "Which total" has "Add up", "Count" and "Average". For "Add up" and "Average" there is one more range: the numbers.
- Changing the kind keeps what was typed. For a total only the first rule counts, and a line says so when there are more: "The other rule doesn't count here. It is back when you choose a label or a number."

### R8. Columns and conditions

Each column has a name, a kind (number, date or text) and its cell. For a label that is the first cell, such as A2. For a total it is the range, such as A2:A500 or A:A.

| Condition | Number | Date | Text |
| --- | --- | --- | --- |
| anything | Yes | Yes | Yes |
| is, is not | Yes | Yes | Yes |
| under, at most, over, at least | Yes | As before, up to and including, after, from | No |
| between, with both ends in it | Yes | Yes | No |
| is empty, is filled in | Yes | Yes | Yes |

- Numbers are written as 1200.50. A sign for money or a comma for thousands is refused with a message. So is a percent sign: "Write 0.10 for 10%, because that is what the cell holds." A number of more than 15 digits is refused too: "A sheet keeps 15 digits of a number. Is it a code? Then the column is a text."
- Dates are written as 2027-03-04, or chosen. In the formula they are DATE(2027,3,4), so they don't depend on the settings of the computer. A cell with a date and a time is later than that date at midnight. So every condition takes the whole day: "is 4 March" becomes "from 4 March and before 5 March", "after 4 March" becomes "from 5 March", and "up to and including 4 March" and the end of "between" become "before 5 March". The page says so. A year before 1900 is refused, because Excel makes 3750 of 1850: "This tool has no dates before 1900."
- "is not 4 March" is "before 4 March, or from 5 March" in a label. A total can't have that in one condition, so it is the total without that day: a second formula is taken off. With two such columns, a row that has both days would be taken off twice, so it is added back once. An average can't be made that way.
- Text is compared without looking at capital letters, as a spreadsheet does. A `*` or `?` in a text for a total gets a `~` in front, so it means itself. A `~` gets one only when there is a `*` or `?` in the text too, because in Excel it means itself without them, as tried there. A text that starts with `=`, `<` or `>` gets a `=` in front in a total, for the same reason.
- A space at the end of a cell makes it another text, so "North " isn't North. "Try it" says so when a condition is about a text.

What a condition is in the formula, for those that aren't one sign:

| Condition | In a label | In a total |
| --- | --- | --- |
| is not North | `A2<>"North"` | `"<>North"` |
| is not 2027-03-04 | `OR(A2<DATE(2027,3,4),A2>=DATE(2027,3,5))` | The total less the total of that day |
| between 100 and 500 | `AND(A2>=100,A2<=500)` | `">=100"` and `"<=500"`, both on the same range |
| is empty | `A2=""` | `""` |
| is filled in | `A2<>""` | `"<>"`. A formula that gives "" counts as filled in here, and the page says so |

"is empty" is also true for a formula that gives "", and not for a cell with a space in it.

### R9. What no rule covers

Only for a label. The tool works out every kind of case from the limits in the rules: below, exactly on, and between them, each text that is named and any other text, and an empty cell. For more columns, all of them together.

- The first case that no rule covers is named with an example: "No rule covers exactly 100." or "No rule covers a price over 500 with the region North." The others are in a list, up to 10, with "and 6 more".
- "Otherwise" is what every other row gets: a text, a number or a cell. When it is empty and something isn't covered, IFS would give #N/A, and IF would give FALSE in Excel.
- With "Otherwise": "Every other row gets "Check"."
- When the rules cover every case: "Every number, and an empty cell, gets an answer." With more columns: "Every combination gets an answer." A text in a column of numbers is never covered by that sentence. A line says what it gets: "A text gets "Large", because it counts as larger than every number." or "A text fits no rule, so it gets #N/A." With more columns: "A text in "Total" can get 0, because it counts as larger than every number."
- A rule that isn't finished is left out: "Rule 2 isn't in this yet, because it isn't finished."

### R10. A rule that is never reached

Only for a label. A rule is never reached when every case that fits it fits an earlier rule, also when it takes two earlier rules together. A condition that can't be true, such as between 10 and 5, is one too. It has to be changed, moved or deleted.

When two rules fit the same case and give another answer, that isn't wrong, but a line says it: "100 fits rule 1 and rule 2. The first one wins, so it gets Low." It names the first pair, and then "The same goes for 2 more pairs of rules."

### R11. Empty cells

A spreadsheet reads an empty cell as 0 when it compares it with a number, and as an empty text when it compares it with a text.

- For a label, when no rule is about empty cells and an empty cell gets the answer of a rule about numbers or dates, the tool says which one. "Add a rule for empty cells" puts one at the top. Or "That's fine because" takes a reason.
- For a total, an empty cell never fits "under 100" or "is 0" in SUMIFS, COUNTIFS and AVERAGEIFS. A line says so, because it is the other way around for IF: "An empty cell never fits "under 100" in a total. In IF it does."
- An empty cell does fit "is not North", in a label and in a total, and "is not 0" in a total. For a total, the tool asks if empty cells are meant to be in it: "An empty cell isn't North either, so it counts. Do you want those? If not, add a column with "is filled in"."
- An answer that is a cell, such as B2, shows 0 in Excel when B2 is empty. For Excel, a line says so: "When B2 is empty, Excel shows 0."
- A text in a column of numbers counts as larger than every number in IF, also "90" when that is a text. In a total, "90" as a text does fit "is 90", and it counts for "is not 90" too: "A cell with 90 as a text counts too." The examples in R12 have a row for it.
- In a total, a sheet reads some texts as something else, and a line says so. "007" also counts 7, "1/2" can also count a date, "TRUE" only counts a real TRUE, "#N/A" counts the error, and of a long code only the first 15 digits count.

### R12. The answers on both sides

"Try it" is a table with a value just below, exactly on and just above each limit, an empty cell and a text, with the rule that fits and the answer. For whole-looking limits, just below is 1 less and just above 1 more, and for others the last decimal. For dates it is the day before and after. With more columns, the others have a value that fits the first rule, or the one that shows more rules beside the limits of this column. So "Canada always pays 15" as the first rule doesn't hide what another country pays at each limit. A rule that fits none of these rows gets a row of its own when one can be found.

- The visitor can type a row of their own under it, and see what it gets.
- For a total, the table has invented rows, with "Counts" or "Doesn't count".
- The answers are worked out in the page in the way of a spreadsheet.

### R13. The formula

| Kind | Formula | Works in |
| --- | --- | --- |
| Label | `=IFS(A2<100,"Low",A2<=500,"Middle",TRUE,"High")` | Excel 2019 or newer, Microsoft 365, Google Sheets |
| Label, for older versions | `=IF(A2<100,"Low",IF(A2<=500,"Middle","High"))` | Excel 2007 or newer, Google Sheets. Older ones take only 7 levels |
| Add up | `=SUMIFS(C2:C500,A2:A500,">=100",B2:B500,"North")` | Every version since Excel 2007, Google Sheets |
| Count | `=COUNTIFS(A2:A500,">="&DATE(2027,3,1),A2:A500,"<"&DATE(2027,4,1))` | The same |
| Average | `=AVERAGEIFS(C2:C500,A2:A500,">0")` | The same. It gives #DIV/0! when no row fits, or when the rows that fit have no number to average, and the page says so |

- More conditions in a rule are joined with AND in a label, and are pairs of a range and a condition in a total.
- "Otherwise" is the last part, with TRUE in front in IFS. When it is empty and everything is covered, it is left out.
- The ranges of a total have `$` when the visitor chooses "I will copy it". For an answer that is a cell, "Keep the same cell in every row" writes $B$2 in place of B2.
- "My sheet uses ;" shows the formula with ";" between the parts, and a decimal comma, also inside the quotes of a total: `">=1,5"`. When it is on, a line says: "An Excel in another language also has other names for its functions. This tool only knows the English ones."
- A text answer is in double quotes, and a quote in it is written twice. A number has no quotes.
- A formula over 8,192 characters, the limit of Excel, is not given, and a line says: "This formula is over 8,192 characters, the most Excel takes. Use fewer rules, or put them in a small table and look them up." That goes for each of the two formulas apart. With more than 7 rules on one column of numbers: "With this many limits, a small table with steps is easier to change. The lookup builder makes that formula."
- When something isn't covered: "What no rule covers gives #N/A in IFS, and FALSE in IF."
- For a total, a line says that a whole column such as A:A can count the heading too, and one asks if it is meant that the ranges start in different rows.

### R14. The accuracy test

`formula-checker` writes 120 questions before any code exists, and never sees the code: rules, some rows, and the answer for each row, with the cases that aren't covered and the rules that are never reached. Half stay closed until the last step, with a fingerprint of them in the project.

- LibreOffice calculates every formula of both halves on GitHub. Each cell has to be the expected answer.
- Zero wrong answers. A wrong answer in the closed half without a warning blocks the milestone.
- LibreOffice isn't Excel. It reads TRUE in a cell, totals over columns of text and one of the questions in another way, so those are left out there. Excel itself calculated all 120 and agreed. The rules about empty cells, texts and dates with a time were tried in Excel itself, and are in `docs/check-in-excel.xlsx` too.

### R15. Sample rule sets

- A "See it with sample rule sets" button on the empty state opens `/tools/conditional-formula/sample`: the same tool with 14 invented rule sets, some ready and some with something missing. Every status is there.
- A line at the top of that page says "These are sample rule sets. Change anything you like. Your own rule sets are kept separately.", with a "Go to your own rule sets" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's rule sets.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample rule sets" puts them all back.

## Import

### R16. Import

- An "Import rule sets" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a rule set already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each rule set found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 rule sets" (the real number).
- CSV: column names may be in any order and any letter case. Required column: answer. Ignored, because the tool works them out: not covered, formula, missing.
- Rows with the same "rule set number" belong together. Without that column, neighboring rows with the same title become one rule set.
- Each row is a rule. The columns "column 1", "kind 1" and "cell 1", up to 3, "what", "total", "add up", "otherwise", "that's fine because", "copied", "same cell" and "uses ;" can't differ from row to row. The last three are yes or empty.
- A condition is written in one cell, in words: "under 100", "at most 100", "over 100", "at least 100", "between 100 and 500", "is North", "is not North", "is empty", "is filled in" or "anything". An empty cell is "anything".
- An answer that is a number or a cell is read as that. One in double quotes is a text. Q1 and TAX2027 are cells too, so the preview shows how each answer was read: "Q1, a cell".
- For a total, "answer" is "counts".
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new rule set. Code block marks around the text are ignored. Text that is not part of a rule set is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That rule set is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported rule sets get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported rule set is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to turn rules into one formula the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a formula with conditions." | Downloads `build-conditional-formula.zip` |

- Both come from one file, `src/tools/conditional-formula/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `build-conditional-formula/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open rule set | The layout below |
| Download CSV | All rule sets | `rule-sets.csv`. One row for each rule, and one for a rule set without any. Columns: name, for, what, total, add up, column 1, kind 1, cell 1, column 2, kind 2, cell 2, column 3, kind 3, cell 3, condition 1, condition 2, condition 3, answer, otherwise, that's fine because, copied, same cell, uses ;, not covered, formula, missing, rule set number. "name" is the title |
| Download backup | All rule sets | The saved JSON, as a file |
| Restore backup | All rule sets | Reads a backup file. Asks before replacing existing work |

```
## Size of an order

- **For:** Excel
- **What:** Give each row a label or a number
- **Otherwise:** Check

1. IFS: `=IFS(B2="","No total yet",B2<100,"Small",AND(B2>=100,B2<=500),"Middle",B2>500,"Large",TRUE,"Check")`
2. IF in IF: `=IF(B2="","No total yet",IF(B2<100,"Small",IF(AND(B2>=100,B2<=500),"Middle",IF(B2>500,"Large","Check"))))`

| Column | Kind | Cell |
| --- | --- | --- |
| Total | Number | B2 |

| Total | Answer |
| --- | --- |
| is empty | No total yet |
| under 100 | Small |
| between 100 and 500 | Middle |
| over 500 | Large |
```

An unfinished rule set exports too. The formulas stand above the tables as code, and import leaves them out, because it makes them again. A line without anything behind it is left out. When they are filled in, "That's fine because", "Copied", "Same cell" and "Uses ;" have a line too.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your rule sets" with a New rule set button, and the editor.

- **Empty state:** "If this, then that", then "Fill in your rules as a small table, such as "under 100 is Small". You get one formula, and you see the case that no rule covers and the rule that never counts, before someone else finds them.", with "Start your first rule set", "See it with sample rule sets", "Import rule sets" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate rule set" and "Delete rule set" beside it, then "What do you want?", "The columns", "The rules" with "Otherwise" and "Empty cells", "Not covered", "Try it", "The formula", then the agent instructions. The callout and the counts are in the bottom bar.
- **Formulas** show in `--font-code`, where `l`, `1`, `O` and `0` are different, and each has a "Copy" button. A long one breaks over several lines, or scrolls inside its own box.
- **Under 700px:** the list is the first screen. Opening a rule set shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the rule set open, and a new visit starts at the list.
- **Words that find it:** "IF formula", "nested IF", "IFS", "SUMIFS", "COUNTIFS", "if this then that in excel", "count rows with a condition".

## Acceptance criteria

### Rule sets (step 73.4)

- **AC-1 (allows)** Given no rule sets, when I choose "Start your first rule set", then a new rule set called "Untitled rule set" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a rule set, when I choose "New rule set", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a rule set, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a rule set, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled rule set" again.

### The rules (step 73.2)

- **AC-6 (allows)** Given one to three columns and up to 20 rules, then each condition of the table in the spec can be chosen for its kind.
- **AC-7 (refuses)** Given 21 rules or a fourth column, then it isn't added and a line says the limit.
- **AC-8 (refuses)** Given "$1,200" as a number, or "Marhc 3" as a date, then a message says how to write it.
- **AC-9 (allows)** Given a rule, when I move it up or down, by mouse or keyboard, then the answers follow the new order.
- **AC-10 (edge)** Given a date "up to and including", then a date with a time on that day still fits. The same for "is", "after" and "between".

### What isn't covered (step 73.2)

- **AC-11 (refuses)** Given "under 100" and "over 100", then the tool names exactly 100, and the status is "Say what happens otherwise".
- **AC-12 (refuses)** Given rules on two columns, then a combination that no rule covers is named with a value for both.
- **AC-13 (allows)** Given "Otherwise", then nothing is left uncovered and the formula ends with it.
- **AC-14 (refuses)** Given a rule whose cases all fit earlier rules, also two together, then it is named as never reached.
- **AC-15 (allows)** Given two rules that both fit 100, then a line says that the first one wins.
- **AC-16 (refuses)** Given "under 100" and no rule for empty cells, then the tool says that an empty cell gets that answer.
- **AC-17 (allows)** Given a text in a column of numbers, then "Try it" shows what it gets.

### The formula (step 73.3)

- **AC-18 (allows)** Given a label, then I get IFS and IF in IF, with the versions they need, and both give the same answers for every case that a rule or "Otherwise" covers.
- **AC-19 (allows)** Given a total, then I get SUMIFS, COUNTIFS or AVERAGEIFS, with the numbers in the right place.
- **AC-20 (refuses)** Given ranges with a different number of rows or columns, then no formula is given and the callout names both.
- **AC-21 (allows)** Given a text with a quote, a `*` or a `?`, or one that starts with `>`, then it means itself in the formula.
- **AC-22 (allows)** Given "My sheet uses ;", then the parts have ";" between them and 1.5 is 1,5.
- **AC-23 (allows)** Given each limit, then "Try it" has a value below, on and above it, with its answer.
- **AC-24 (refuses)** Given a formula of more than 8,192 characters, then it isn't given and a line says why.

### Accuracy (step 73.6)

- **AC-25 (refuses)** Given the 120 questions of R14, when LibreOffice calculates the formulas, then every answer is as expected, apart from what R14 leaves out there.

### Status (step 73.4)

- **AC-26 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-27 (allows)** Given everything that is needed, then the status is "Ready" and no callout shows.

### Saving (step 73.4)

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same rule set is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 73.5)

- **AC-32 (allows)** Given a rule set, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given rule sets with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a rule set without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing rule sets, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 73.5)

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two rule sets with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that rule set, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two rule sets, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "answer" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good rule set and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that rule set is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the rule set, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three rule sets and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 73.5)

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one rule set with nothing missing, with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says to write the rules as a table first, to look for a case that no rule covers and a rule that is never reached, to ask what an empty cell gets, and to give the answers on both sides of each limit.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `build-conditional-formula.zip`, which holds only `build-conditional-formula/SKILL.md`, with a name and a description that agents accept.

### Use (step 73.4)

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a rule set, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a rule set, then the page does not scroll sideways.
- **AC-56 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample rule sets (step 73.5)

- **AC-57 (allows)** Given no rule sets, when I choose "See it with sample rule sets", then the tool opens with 14 sample rule sets, and every status is there.
- **AC-58 (refuses)** Given I have rule sets of my own, when I change or delete a sample, then my own rule sets are unchanged, and "Go to your own rule sets" shows them.

## Known limits

- A rule for empty cells below "at most 100" is called never reached. For a cell with a formula that gives "" that isn't true.
- Excel sees a German sharp s and ss as the same, and the tool doesn't.
- "is 1900-02-28" and "is 1900-03-01" together: the tool says that a day between them isn't covered. Only Excel has that day.
- Which texts count as a number or a date in a total follows an English Excel.
- A number written as 007 comes back from a file as 7.
- The name of a column can sound odd in a fixed sentence.

## Out of scope

- Sending rule sets to another tool, or importing another tool's files
- Any AI on the site
- Deciding what a rule should be. That is the decision table
- Conditions with "or" between columns. Make two rules
- Text that contains, starts with or ends with something
- Colors in cells, which is called conditional formatting
- More than 20 rules. Use the lookup builder with steps

## Decisions

Approved by the product owner on 29 December 2026.

| Question | Choice |
| --- | --- |
| How many rules can a total have? | One. A total with "or" would count a row twice when it fits both |
| Must every gap be closed? | Yes, with "Otherwise". It can say "Check this", which is an honest answer |
| What about empty cells? | The tool asks. A spreadsheet reads an empty cell as 0, and that is the most common wrong label |
| Is "contains" there? | No. It works in SUMIFS and not in IF, so the two kinds would differ. It can come later |
| Approved on 31 December 2026 | "Copied", "same cell" and "uses ;" are saved and in the files, a calculation as an answer is refused, "is not" a date in a total is a subtraction, and facts that were tried in Excel |
