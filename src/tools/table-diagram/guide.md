# Which table has the customer?

You need the city of everyone who ordered last month. The orders are in one table. Is the city in there too, or is it in the customers table, or the addresses table?

The person who has been there six years knows. Everyone else has to ask them, again.

## Start with the key

Each table should have a key: the column that is different in every row. For customers that may be "customer_id".

Sometimes it takes two columns. To tell order lines apart, you need the order number and the line number together.

A table without a key is worth a question. How would you point at one row? How would you notice that a row is in there twice?

## Then the links

When "orders" has a "customer_id", it points to a row in "customers". That is the link, and it is how you get from an order to a city.

The names don't always help. "station_from" and "station_to" both point to "stations". So write down where each column points. Don't make people guess.

## Ask how many rows go with each row

- Many orders can belong to one customer, and each order has one customer. That is **many to one**, and it is the most common.
- One employee has one badge, and each badge has one employee. That is **one to one**.
- One student takes many courses, and one course has many students. That is **many to many**.

This matters when you count. If you join customers and orders, a customer with five orders shows up five times.

## The table that people forget

Many to many needs a table between the two, with one row for each pair: this student, that course.

That table often holds something of its own, such as the day the student signed up. If nobody has thought of it, you're probably missing a requirement.

## A table that links to nothing

Maybe it's a list of settings, and that's fine. Maybe the link is there, but nobody wrote it down. Or nobody uses the table anymore.

Ask, and write the answer next to it.

## Keep it small

A diagram with 200 tables looks good on a wall, and nobody reads it. Draw the tables that one question needs. Eight is often enough.

Not everyone reads diagrams. Below the diagram, each link is a sentence. Read those to the person who knows, and ask whether they're true.

## Keeping your work

- **"Download picture"** gives you the diagram as a picture, for a document or a slide.
- **"Copy the links"** copies each link as a sentence, for people who don't read diagrams.
- **"Copy as Markdown"** gives you everything you filled in for this diagram, to keep or to import again.
- **"Download CSV"** gives you every diagram, for a spreadsheet, with a row for each column.

To move diagrams to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the diagrams already there.

To add diagrams to what is already there, use "Import diagrams". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
