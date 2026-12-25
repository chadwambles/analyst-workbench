# Who may do what

A new system goes live. On the first day, a clerk makes an invoice, opens it, and presses "Approve". It works.

Nobody wanted that. Nobody had written it down either, so the developer had to choose, and chose what was easiest.

## What an access matrix is

It is a list of roles and things. For each pair it answers five questions. May this role:

- **See** it?
- **Create** it?
- **Change** it?
- **Approve** it?
- **Delete** it?

Each answer is "Yes", "No" or "N/A". "N/A" means that it never happens with this thing, for anybody. Nobody approves a log.

An empty cell means that nobody has decided. That is the most useful cell in the table, because it is a question you can ask today.

## An example

A shop has clerks, managers and auditors. They work with invoices.

- A clerk may see, create and change an invoice.
- A manager may see and approve it, and delete one that was never sent.
- An auditor may only see it.

Now add suppliers. Three roles and two things make six rows. The three rows about suppliers are the ones that nobody had talked about.

## A role is not a person

"Kim approves the invoices" is true until Kim is on vacation. Write what Kim is when doing that: "Manager".

One person can have two roles. Then look at both rows together. A clerk who is also a manager can approve their own work, even though neither row says so.

## Approving your own work

When the same role can create something and approve it, the approval checks nothing. The tool asks about that.

Sometimes it is right. In a bakery with one owner, nobody else is there. Then write that under "Why", so the next person knows that it was a choice.

## Deleting

Delete is the only one of the five that can't be taken back. So the tool asks for a reason each time. Good reasons are small: "Only a draft of their own" or "Only one that was never sent".

If you can't think of a reason, the answer is often "No", with a status such as "Canceled" in its place.

## Something nobody can do

A permit has to be approved, and every role has "No". That happens when each person thinks that somebody else does it. Find who, or say "N/A" if it never happens.

## How to use it

Look at "The whole matrix" with the person who owns the data. Go through it one thing at a time, and read each cell out loud as a sentence: "A clerk may not delete a supplier."

Then give the table to whoever tests. Each "No" is a test too: try it, and it must be refused.

## Keeping your work

- **"Copy as Markdown"** gives you the open matrix, for a ticket or a document. Import can read it.
- **"Copy table"** gives you the whole matrix, with a column for each role.
- **"Download CSV"** has every matrix, for a spreadsheet.

To move matrices to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the matrices already there.

To add matrices to what is already there, use "Import matrices". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file, such as "1-2" to a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave it there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
