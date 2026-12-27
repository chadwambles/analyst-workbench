# The answer was different on Tuesday

On Monday the report said that order 5012 took store 12 past 1 million. On Tuesday the same report, on the same data, said order 5013.

Nobody had touched it. The two orders had the same date, and the query never said which one came first.

## What these queries do

Most sums in SQL squeeze many rows into one. A running total doesn't. Every row stays, and each one gets a result that looks at the rows around it.

You need this more often than you'd think:

- the total so far
- a rank, or the top three of each group
- how much changed since the row before
- the average of the last seven rows
- each row's share of the total

In SQL they're called window functions. You don't have to remember the name. You do have to answer three questions.

## In what order?

"The row before" means nothing until you say what order the rows are in. By date? By amount?

Say it out loud: "sales added up, from the oldest to the newest." If you can't finish the sentence, the query can't either.

## When does it start again?

A running total for each region goes back to zero when the next region starts. Forget that, and Texas goes on where Ohio stopped. The numbers look fine. They're just wrong.

Listen for "for each" or "per" in the question. What comes after it is where the result starts again.

## What about ties?

Two sales on the same day. Two people with 90 points. Which one comes first?

- For a rank, both can have the same place. Then decide what comes after a tie for first: third place, or second.
- For the row before, somebody has to go first. Add a column that decides, such as the order number.
- If you leave it open, the database chooses. Tomorrow it may choose something else.

## Try it on five rows

Before you trust the query, take five rows, and put a tie in them. Work out the answer by hand. Then run it.

If you got something else, you've found the question that nobody asked.

## Keeping your work

- **"Copy SQL"** gives you the query.
- **"Copy as Markdown"** gives you everything you filled in for this query, to keep or to import again.
- **"Download CSV"** gives you every query, for a spreadsheet, with a row for each column in the order.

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
