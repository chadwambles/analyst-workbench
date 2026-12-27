# Read it out loud

"This is the revenue report. Don't change it, nobody knows how it works."

It was 60 lines. Somebody wrote it, somebody else added two joins, and both of them left. So everyone used the number, and nobody could say what it was the number of.

A query is only a question in odd clothes. You can read it without knowing how to write one.

## Start in the middle

SQL isn't written in the order it works. SELECT comes first on the page, and almost last in what happens. Read it like this:

1. **FROM and JOIN:** which rows does it start with, and what is put beside them?
2. **WHERE:** which of those rows stay?
3. **GROUP BY:** what is put together?
4. **HAVING:** which groups stay?
5. **SELECT:** what do you get to see?
6. **ORDER BY and LIMIT:** in what order, and how much of it?

Now say it as one sentence. "For each region, the total of paid orders since January." If you can't, there's a part you don't understand yet. That's the part to ask about.

## Ask what one row is

This is the question that finds most mistakes. Is one row a customer? An order? A customer in a month?

Say you start with orders, one row each. Then you join the products in them. An order with three products is there three times now, and so is its total. Nothing in the query looks wrong. The number is just three times too high.

## Listen for what isn't there

A query never mentions the rows it leaves out.

- Join orders to customers, and an order without a customer is gone.
- Ask for "status is not cancelled", and the rows with no status at all are gone too.
- Take an average, and the empty ones don't count.

Maybe that's what you want. It's worth knowing before someone else asks.

## Then check it with a person

Send the sentence, not the SQL. "This counts paid orders since January, and leaves out orders without a customer. Is that what you mean by revenue?"

People who would never open a query will answer that in a minute. What a query does and what someone wanted are two things. Only a person can compare them.

## Keeping your work

- **"Copy as Markdown"** gives you the query and what you filled in, to keep or to import again.
- **"Copy explanation"** gives you the words, to paste in a message.
- **"Download CSV"** gives you every translation, for a spreadsheet, with a row for each line of a query.

To move translations to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the translations already there.

To add translations to what is already there, use "Import translations". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
