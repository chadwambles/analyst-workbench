# NY, N.Y. and New York walk into a report

The report says that New York is the third city by sales. Someone from the New York office calls. They're sure they were first.

They were. The report has a line for "New York", one for "NY", one for "N.Y." and one for "new york". Added up, it's first by far. Nobody was lying. Four people typed the same city in four ways.

## Look at the different values first

You can't clean what you haven't seen. Before you group anything, make a list of the different values in the column, with how often each one appears.

Open your file here and pick the column. You'll often see the problem in ten seconds.

## Let the computer look. You decide.

A computer is good at seeing that "new york" and "New York" have the same letters. It can also spot "Bostn". So the tool suggests those.

But it doesn't know what a word means. "Georgia" is a state and a country. "Northwind" and "north wind" may be two suppliers. So nothing is grouped until you say so.

It also misses things. It can't see that "NY" is New York. Only a person knows that. You group those by hand.

## Give every spelling a place

It's tempting to fix the big ones and leave the rest. Then someone asks what's in "Other", and it's 14 percent of your sales.

Go through the whole list once. A spelling that's fine as it is gets its own group. One that nobody understands is a question for the people who typed it.

## Don't change the data

Replacing the text in your file feels quick. Next month a new export arrives with the same spellings, and you start over. And nobody can check what you changed.

Keep a lookup table instead: one column with the spelling, one with the group. The data stays as it is, and the table grows a little each month. Anyone can read it and say "no, those are two different stores".

## Use it

Download the lookup table for a spreadsheet, or copy the SQL. The SQL makes a small table and joins it. A value that isn't in the table yet stays as it is, so you'll see new spellings right away.

Try it on a copy first.

## Then fix the form

A column with six ways to write New York is a sign. Somewhere, people type what they could have picked from a list. Clean the data today, and ask for a dropdown tomorrow.

## Keeping your work

- **"Download lookup table"** gives you a CSV file with each spelling and its group. **"Copy SQL"** gives you the same as a table in your database, with a query that uses it.
- **"Copy as Markdown"** gives you everything you filled in for this cleanup, to keep or to import again.
- **"Download CSV"** gives you every cleanup, for a spreadsheet, with a row for each spelling.

To move cleanups to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the cleanups already there.

To add cleanups to what is already there, use "Import cleanups". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
