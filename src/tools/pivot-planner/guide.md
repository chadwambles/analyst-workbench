# What goes where in a pivot table?

You have 340 rows and one question. How much did each region sell?

So you make a pivot table, and there they are. Four empty boxes. Rows, Columns, Values, Filters. Now what?

Don't start with the boxes. Start with the question.

## Say it in one sentence

"The total of **Amount** for each **Region**, side by side for **Year**, only where **Status** is Paid."

Read it again. The boxes are already in it.

- **For each** is Rows.
- **Side by side** is Columns.
- **The total of** is Values.
- **Only where** is Filters.

That's all there is to it. If you can say the sentence, you can make the table. If you can't, no table will help.

## It adds up anything

This is the part nobody tells you.

Drop Customer ID in Values and you get a total. A big one, with commas in it. It looks serious. It means nothing. You added up phone numbers, more or less.

A pivot table never says "are you sure?". So ask yourself, before you drop a column in Values: if I add up two of these, do I get something real?

- Two amounts? Yes.
- Two customer IDs? No.
- Two years? No.
- Two percentages? No. 50% of ten and 50% of a thousand aren't 100% of anything.

## Is 1.234 a lot?

In a file from the United States, 1.234 is a little more than 1. In a file from Germany, it's more than a thousand. That's a big difference for one little dot.

The tool looks for an amount that gives it away, such as 2.5. When there is none, it asks you. Once.

## Rows aren't people

You count the rows and get 340. "We have 340 customers!"

You have 340 orders. One customer ordered nine times.

To count customers, count the different ones. In Excel that hides behind a check mark at the very start: "Add this data to the Data Model". Forget it, and "Distinct Count" isn't in the list. In Google Sheets it's called COUNTUNIQUE.

## Average of what?

The average for North is 50. For South it's 100. The total says 60. Is it broken?

No. North has four times as many orders. The total is the average of all rows, not the average of two averages. That's the one you want.

## Look for (blank)

See a row called (blank)? Those rows have no region. Maybe that's fine. Orders from the website don't have one.

Or somebody forgot. Find out which, and write it down. Next month someone will ask.

## Check it, once

This tool works out the same table in your browser. The last step tells you the grand total. Yours says the same? Look at one row too, and you're done. It doesn't? Then something in your sheet isn't what it looks like, and you found it before your manager did.

## Your rows stay with you

You open your rows in this page, and they stay in this page. They're never saved. Refresh, and they're gone. What stays is your question, the names of your columns and the one value you filter on.

## Keeping your work

- **"Copy what was found"** gives you the warnings in words, for an email to whoever owns the file. It has some of your values in it, and the page says so before you press.
- **"Copy as Markdown"** gives you the plan for one pivot, to send to a colleague or to import again.
- **"Download CSV"** gives you every pivot, for a spreadsheet, with a row for each column.

To move your work to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the pivots already there. Your rows aren't in it, so open them again.

To add pivots to what is already there, use "Import pivots". It takes the file from "Download CSV" or the text from "Copy as Markdown".

If you use an AI agent, what you paste into the chat leaves your device. Take out what is private first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
