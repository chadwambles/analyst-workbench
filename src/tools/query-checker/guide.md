# It ran without an error

The report said 1,204 orders in May. Finance had 1,251.

The query was four lines long. It ran in a second, with no error and no warning. It just stopped counting at midnight on May 31, so the last day was missing.

That's the thing about SQL. It checks your spelling, not your question.

## Empty isn't zero

NULL means "we don't know". So the database won't say that it's equal to anything, or that it's different.

- "phone = NULL" finds nobody, even when half the phone numbers are missing. Write "phone IS NULL".
- "NOT IN" with one empty value in the list gives you no rows at all.
- "country <> 'US'" leaves out the people without a country. Did you want that?

When a number is too low, look for empty values first.

## Joins add rows and take them away

A left join keeps every store, also those without a sale. Then someone adds "WHERE sales.amount > 0", and those stores are gone. The condition belongs in the join.

The other way around, a join can repeat rows. An order with three products shows up three times, and so does its total. DISTINCT makes the list look right again, but the sum is still wrong.

Count the rows before the join and after it. It takes ten seconds.

## Say what you mean

"Open OR urgent AND billing" is not what you'd think. The database puts "urgent AND billing" together first, so you get every open ticket of every team. Brackets settle it.

The same goes for "the first 20". The first 20 by what? Without an order, the database hands you any 20 it likes.

## A habit that helps

Before you send a number to anyone:

1. Read the query out loud, one line at a time.
2. Pick one row you know, and check that it's in there.
3. Compare the total with a number from somewhere else.

A list of traps can point at the usual ones. It can't know what you wanted to ask. That part is still yours.

## Keeping your work

- **"Copy as Markdown"** gives you the query with what was found, for whoever wrote it.
- **"Copy as Markdown"** gives you everything you filled in for this query, to keep or to import again.
- **"Download CSV"** gives you every query, for a spreadsheet, with a row for each line of the query.

To move queries to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the queries already there.

To add queries to what is already there, use "Import queries". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
