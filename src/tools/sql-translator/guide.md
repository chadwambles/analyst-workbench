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

<!-- previews -->
## The other way round: from a question

Now you're the one who asks. "Total sales by region since March." It sounds clear, until someone has to answer it.

Which sales, the ones ordered since March or the ones shipped? Which March? And does an order that was cancelled count?

A person would fill that in without telling you. This tool asks which date you mean, and shows the March it took. Cancelled orders it can't know about, so say "without cancelled orders" yourself. It works from written rules, and it isn't AI.

1. **List your tables.** Paste the CREATE TABLE statements, or type the names. Only the tables the answer is in.
2. **Say what your words mean.** Your colleagues say "clients", and the table says "customers". Put that under "Also called". It helps more than anything else you can do here.
3. **Say which column links to which table.** Without that, no two tables can be put together.
4. **List the values** of columns such as a status, so "paid" is found.
5. **Ask one thing at a time,** in short words: a number, for each what, and which ones count.

Then read "How I read it" before you look at the SQL. That's where a mistake shows. If a line is wrong, change it there, and the SQL follows.

"What I decided for you" has the rest: ties, empty values, rows that are left out. Each of those is a choice that someone could ask you about.

Try the SQL on a small part first. The tool never runs it, so it can't see your data. An answer that looks right can still be the answer to another question.

## What it can't do

It can't compare two periods, add up along the way, work out a share, or make a top inside each group. It says so, and gives you a prompt for your own AI instead. Your question, the names of your tables and the other words you typed are in that prompt, so check what your workplace allows. Never add rows of data to it.

## Words it leaves out

These change nothing in the answer, so you find them under "Not needed":

please, show, send, give, get, find, see, display, tell, me, us, i, we, you, want, need, would, like, could, can, the, a, an, hi, hello, hey, thanks, thank, what, which, who, are, is, was, were, be, been, do, did, does, our, my, your, all, any, every, there, here, list, know, ever, also, pull, dollars, dollar, euros, euro, pounds, usd, eur.

These only tie the other words together:

in, on, at, from, of, for, with, that, who, whose, where, have, has, had, having, to, it, they, them, those, these, their, its, belong, belongs, belonging, live, lives, living, based, located, come, comes, came, go, going, used, use, using, took, take, happen, happened, happening, sold, sell, sells, bought, buy, buys, made, making, placed, got, gets, as, so, then, under, yet, been, something, anything, by, one, ones, kind, charged, charge, earned, earn, worked, works, working, done, within, appear, appears, appearing, stay, stays, staying, teach, teaches, teaching, taught, through, via, went.

When a word such as "sold", "working" or "who" is likely to change the answer, it isn't left out. The tool says that it doesn't know it, or asks what you mean.

Any other word is used, asked about, or named as one it doesn't know. While there is one, you get no SQL.

<!-- /previews -->
## Keeping your work

<!-- previews -->
- **"Copy as Markdown"** gives you the query, or the question with its tables, to keep or to import again.
<!-- /previews -->
<!-- live -->
- **"Copy as Markdown"** gives you the query, to keep or to import again.
<!-- /live -->
- **"Copy explanation"** gives you the words, to paste in a message.
<!-- previews -->
- **"Copy SQL"** gives you the SQL that a question became. It isn't in the other files, because the tool works it out again.
<!-- /previews -->
<!-- previews -->
- **"Download CSV"** gives you every translation, for a spreadsheet, with a row for each line of a query, each table, each column and each answer.
<!-- /previews -->
<!-- live -->
- **"Download CSV"** gives you every translation, for a spreadsheet, with a row for each line of a query.
<!-- /live -->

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
