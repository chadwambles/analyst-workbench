# Sales went up 40 percent overnight. Nobody had sold anything

On Monday, the report said $100,000. On Tuesday, it said $140,000.

Nobody had sold anything. Someone had added the payments to the report, with one extra line of SQL. Some customers pay in two parts, so their orders were in the result twice. And their totals were added up twice.

There was no error. A wrong join never gives one.

## Know what one row is

Before you join two tables, say out loud what one row is in each. "One order." "One payment."

Then ask if two rows can have the same link. One order can have two payments, so the same order number can be in the payments table twice. That is all you need to know to see the problem coming.

## Three things that happen to rows

- **They repeat.** An order with two payments shows up twice.
- **They disappear.** With an inner join, an order without a payment is gone. That may be the very one you were looking for.
- **They stay the same.** Each order shows up once. This is what most people think a join always does.

## The sum that counts twice

Say order 7 is for $100, paid in two parts of $50.

- **Orders alone:** $100.
- **After the join:** two rows, each with the total of the order. Together, $200.

Add up the payments first, so there is one row for each order. Then join.

## The filter that undoes a left join

You use a left join to keep every order, even one without a payment. Then you add a filter: only payments with the status "paid".

An order without a payment has nothing in that column, so the filter throws it out. Your left join is now an inner join, and nobody told you.

Put the filter in the join itself, in ON. Then it only decides which payments count.

## Empty links

An empty value, which SQL calls NULL, never matches anything, not even another empty one. So an order without a customer number never finds its customer.

In a left join, the order stays, and looks like it has no customer. In an inner join, it is gone.

## Prove it

The tool believes what you tell it. If you say an order number never appears twice, it takes your word for it.

So it gives you the SQL to check. Run it in your own database. The first two queries show the links that appear more than once. Others show the number of rows and the total, before and after the join.

If the numbers aren't what you expected, one of your answers was wrong. Better to find out now than on Tuesday.

## When it is fine

Sometimes you want the rows to repeat, such as in a list of all payments with the order next to each one. Write that under "Keep it because". The tool still shows what it found, with your reason, and stops asking.

## Keeping your work

- **"Copy all SQL"** gives you every query, with what each one should give.
- **"Copy as Markdown"** gives you the tables, the links and what happens to the rows.
- **"Download CSV"** gives you every join, for a spreadsheet.

To move joins to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the joins already there.

To add joins to what is already there, use "Import joins". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
