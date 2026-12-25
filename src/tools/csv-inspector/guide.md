# Ask before you fix it

Someone sends you a file. You open it, and one cell in the price column says "abc". You change it to 0, so the total works.

Now the average is wrong, and nobody knows why. The cell was wrong in a way that everyone could see. Now it's wrong in a way that nobody can.

## A file is an answer to a question you didn't ask

You see an empty cell. It can mean that nobody knows, that there is nothing, or that someone forgot. Those are three different things, and the file doesn't say which.

Only the person who owns the data can tell you. So the most useful thing to make from a file is a list of questions.

## What is worth a look

- **Empty cells.** What does empty mean here?
- **Words for empty.** Is "n/a" the same as empty, or did someone choose it?
- **The same row twice.** Two real sales, or one that was sent twice? You can only tell if you know what one row is.
- **Words among numbers.** "12 pcs" and "abc" break every total.
- **3/4/2027.** March 4 or April 3? If every date in the file is like this, the file can't tell you.
- **January 1, 1900.** Nobody was born then. It is what a program writes when it has no date.
- **A number far from the others.** A big customer, or a typo?
- **"Paid" and "paid".** One status for you, and two for a computer.

## What is one row?

It is the first question to ask, and the one people forget. "One order" or "one line of an order" is the difference between 340 sales and 1,200.

Write it down at the top. Many of the other questions go away once you know.

## What the tool does

It reads the file on your device, up to 10 MB and 100,000 rows, and turns everything odd into a question. Copy the questions and send them to the owner. Then write down the answers.

The file itself is not saved, and it never leaves your device. The tool keeps only the column names, their counts and the questions. The names come from the first row, even when that row is data. A question can quote a value from the file as an example, and the lowest and highest are real values too. Keep that in mind before you share an inspection.

"Ready" means that every question has an answer. It doesn't mean that the file is good. The tool catches some odd things, not all of them.

## Keeping your work

- **"Copy questions"** gives you the open questions as a list, for an email.
- **"Copy as Markdown"** gives you the whole inspection, for a ticket or a document. Import can read it.
- **"Download CSV"** has every inspection, for a spreadsheet.

To move inspections to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the inspections already there.

To add inspections to what is already there, use "Import inspections". It takes the file from "Download CSV" or the text from "Copy as Markdown". It is not for the file you want to check. For that, use "Open a CSV file".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
