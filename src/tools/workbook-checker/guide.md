# "I only changed one number"

Your colleague leaves on Friday. On Monday you get the workbook. Four sheets, 1,240 formulas, and a total at the bottom that everybody believes.

Is it right? You don't know. And you can't see it either, because the worst mistakes in a workbook look exactly like the right answers.

## What you can't see

Click on a cell and it shows a formula. Click on the one under it: a formula. The next one: 412. Just a number.

Somebody needed another price that day and typed it over the formula. It was right that day. It's been wrong ever since, and nothing turns red.

These are the ones that cost money:

- **A number typed over a formula.** It no longer changes with the rest.
- **A formula that differs from its neighbors.** Often a copy that went wrong.
- **A total that leaves out rows.** Somebody added a row at the bottom, and SUM still stops at the one above it.
- **Numbers stored as text.** They look like numbers. A SUM of these cells skips them.
- **A fixed number in a formula,** such as =A2*1.07. What is 1.07? Who changes it next year?

And there's what you were never told: a hidden sheet, a hidden row, a link to a file on somebody else's computer, macros.

## Twelve things, and not one more

The tool opens the file, looks for 12 things and gives you a list, each with its sheet and cell. It doesn't change the file. It runs nothing in it.

It also doesn't know what your numbers should be. A price of 412 that had to be 214 looks fine to it. So when the list is empty, that means only this: none of these 12 things is there. It never means that the workbook is right.

## For each one, two answers

**It's fine.** Then say why. "Dana typed it on purpose, the supplier gave a discount." In three months somebody asks again, and it could be you.

**Has to be fixed.** Then copy the list for the owner. They get the sheet, the cell and what is wrong, and don't have to look for it.

You don't have to fix it yourself. In a file of somebody else, you'd better not.

## When the new version comes

Open it in the same place. What was fixed is marked "Gone", what is new is on top, and your answers stay, also when a row was added above them.

Sometimes it says "Not found again". Then the tool isn't sure if it was fixed or moved. Look at it yourself.

## What stays, and what doesn't

The file isn't saved. Not in this browser, not anywhere. What stays is the name of the file, the names of its sheets and of the files it links to, and the cells and the formulas that were found.

Read that last one again. A formula can have a name in it, or a price. So look at the list before you send it.

The values of cells aren't kept, until you turn that on.

## Files that don't open

- **An older file,** with .xls at the end. Open it in Excel and save it as .xlsx.
- **A file with a password.** Take the password off in Excel, on a copy.
- **A Google sheet.** Choose File, Download, Microsoft Excel.

A very large file is only read in part, and the page keeps saying which part.

## Keeping your work

- **"Copy what was found"** gives you the whole list as text, also what is fine and why. "Copy the list for the owner" has only what has to be fixed.
- **"Copy as Markdown"** gives you one workbook, to send to a colleague or to import again.
- **"Download CSV"** gives you every workbook, for a spreadsheet, with a row for each finding.

To move your work to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the workbooks already there. The files aren't in it.

To add workbooks to what is already there, use "Import workbooks". It takes the file from "Download CSV" or the text from "Copy as Markdown".

If you use an AI agent, what you give it leaves your device. Take out what is private first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
