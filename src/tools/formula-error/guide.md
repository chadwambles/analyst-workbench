# The cell isn't being rude

You type a formula. The cell says #N/A.

It feels like a slap. It's closer to a note on the door: I went looking, and nobody was home.

An error is the only time a spreadsheet tells you that something's off. The rest of the time it gives you a wrong number, and says nothing.

## Read the note first

Each error says something else:

- **#N/A:** I looked for it, and it isn't there.
- **#REF!:** You point at something that's gone.
- **#VALUE!:** You gave me a word, and I needed a number.
- **#NAME?:** I don't know that word.
- **#DIV/0!:** You asked me to divide by nothing.

That's half the work. If you know it's #N/A, you can stop counting parentheses. The formula works. It looked, and it found nothing.

## Two that look the same

This is the one that gets everybody. A2 says 1042. The price list says 1042. You can see them both, and still it says #N/A.

One is a number. The other is text that looks like a number.

Put =ISNUMBER(A2) next to it, and do the same for the one in the list. If one says TRUE and the other says FALSE, you've found it.

The other classic is a space at the end. You can't see it. =LEN(A2) can.

## Don't paint over it

Somebody will tell you to put IFERROR around it. The error goes away, and everybody's happy.

But IFERROR doesn't only hide this error. It hides all of them. Next month someone deletes a column, and your sheet says "not found" for every product. It looks just as calm as today.

So find out why first. If it turns out that some products really aren't in the list yet, that's fine. Then IFNA is the smaller tool. It hides #N/A, and nothing else.

## A habit that helps

1. Look at one cell with the error, not at the whole column.
2. Check one thing at a time, and write down what you saw.
3. When it's solved, write one line about the cause. The same error comes back, mostly on a day when you're in a hurry.

This tool gives you the list for step 2, for your own formula. It can't see your cells, so it can't tell you which one it is. You can.

## Keeping your work

- **"Copy as Markdown"** gives you the error with what you checked, to send to a colleague or to import again.
- **"Download CSV"** gives you every error, for a spreadsheet, with a row for each check.

To move errors to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the errors already there.

To add errors to what is already there, use "Import errors". It takes the file from "Download CSV" or the text from "Copy as Markdown".

In the CSV, each formula has an apostrophe in front, so your spreadsheet shows it and doesn't run it. Leave the apostrophe there. Import takes it off again.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first. A formula can have the name of a file, a person or a customer in it.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
