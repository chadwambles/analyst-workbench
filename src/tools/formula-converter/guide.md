# The query ran. The number was wrong

You have a formula that works. Now it has to be a query, because the sheet got too big. You translate it, you run it, and there is a number. No error.

It's 4% lower than the number in the sheet. Which one is right?

This is how it goes with formulas that move. The ones that break aren't the problem, because you see those. The problem is the one that runs and says something else.

## Four ways it goes wrong

**The empty cell.** A bonus column with gaps. In a sheet, a salary plus nothing is the salary. In SQL, a salary plus nothing is nothing. That person is just gone from your total.

**5 divided by 2.** A sheet says 2.5. PostgreSQL and SQL Server say 2 when both columns hold whole numbers. No warning, just 2.

**north and North.** The same in a sheet. In PostgreSQL they're two.

**The product that is there twice.** A lookup takes the first one. A JOIN gives you two rows, and your total doubles.

You can know all four by heart and still miss one on a Friday afternoon.

## What the tool does

1. Paste the formula. Say where it is from and where it goes.
2. For SQL and DAX, say which column each cell is. The tool can't see your sheet, so B2 means nothing to it until you say so.
3. Read the result, and read what differs. Only what is true for your formula is there.
4. Run it on a few rows where you know the answer. Then check "I tried it".

That last step is yours. The tool can't do it. It has no rows.

## "Can it be empty?"

Take this one seriously. Say "No" and the result is shorter. Say "Yes" when you aren't sure, or leave it: then the tool writes something around the column so that an empty cell counts as it does in your sheet.

Wrong here is wrong everywhere.

## When it says no

Some formulas have no equal. OFFSET is about the place of a cell, and a table in a database has no places. =B3-B2 is about the row above, and a table doesn't know which row is above until you give it an order.

The tool names that part and stops. You won't get the rest either. A query that is half of your formula still runs, and that is worse than no query.

What can you do then? Change that part of the formula. Or, for the row above and for running totals, use the window function builder.

## The result for DAX

A formula about one row becomes a calculated column. A formula about a range becomes a measure. The page says which one, and where to paste it.

Nobody ran that result. The rules for SQL were tried on real databases, and Power BI can't be part of that. So try it there first, next to a number you know.

## Between Excel and Google Sheets

Most formulas are the same in both. The ones that aren't look the same, and that's the trap. SPLIT breaks a text at each letter you give it, and TEXTSPLIT at the whole text. A calculation with a range needs ARRAYFORMULA in one, and not in the other.

When nothing had to change, you get your own formula back. That's an answer too.

## It only goes one way

From SQL or DAX back to a formula isn't possible here. And it isn't AI: these are written rules, and a no for everything they don't cover.

## Keeping your work

- **"Copy as Markdown"** gives you one conversion, to send to a colleague or to import again.
- **"Download CSV"** gives you every conversion, for a spreadsheet, with a row for each cell.

To move your work to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the conversions already there.

To add conversions to what is already there, use "Import conversions". It takes the file from "Download CSV" or the text from "Copy as Markdown".

If you use an AI agent, what you give it leaves your device. Take out what is private first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
