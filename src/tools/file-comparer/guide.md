# The total is right. The rows are not.

Two exports, one from May and one from June. The total went up by 2 percent. Everybody nods.

But 38 orders have a different status, 3 orders are gone, and one amount changed from 90 to 900. The total can't tell you that. It adds everything up and keeps quiet about the rest.

## First, say what a row is

To compare two files, you need to know which row in one file matches which row in the other. Matching the first row to the first row doesn't work. Someone sorts the file, and everything looks different.

So look for a column where no value appears twice: an order number, a member number, an invoice number. That's what makes a row unique. Sometimes it takes two, such as the order number and the line number.

A name is a bad choice. There are two people called Maria Lopez, and one of them got married.

## Look at the rows you can't match

Some rows have no number, or the same number twice. Nobody can say which one belongs to which, so this tool leaves them out and counts them.

Don't skip that count. A number that should be there once and is there twice is often the most useful thing you'll find all day.

## Decide which differences are real

"Paid" and "paid" are different to a computer. So are "1.0" and "1". Often that only means that someone changed a setting in the export.

Decide before you count. If you don't, you'll report 1,200 changes, and 1,190 of them will be a decimal point.

The same goes for a column that is new each time, such as the date of the export. Leave it out.

## Look at the columns too

A column that's in one file and not in the other has a story. Someone added it, removed it or gave it a new name. Find out which. If a column was renamed, its changes won't show up, because there was nothing to compare it with.

## Tell people what changed, not everything you saw

"12 orders were added, 3 were removed, and 38 have a new status" is a sentence that people can use. Send that. Keep the full list for the person who has to fix the 3.

And look at who gets the list. It has real values from your files in it.

## Keeping your work

- **"Copy summary"** gives you the counts in words, without any value from your files. **"Download the changes"** gives you a CSV file with the old and the new value of each change.
- **"Copy as Markdown"** gives you everything you filled in for this comparison, to keep or to import again.
- **"Download CSV"** gives you every comparison, for a spreadsheet, with a row for each column.

To move comparisons to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the comparisons already there.

To add comparisons to what is already there, use "Import comparisons". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
