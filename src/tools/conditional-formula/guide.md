# What about exactly 100?

"Under 100 is small. Over 100 is large."

It sounds complete. You type it as a formula, you copy it down, and it works. For weeks. Then somebody orders for exactly 100, and the cell says something strange, or nothing.

Nobody did anything wrong. You had two rules, and there were three cases.

## Write the rules first

You fill in a small table. One line for each rule: when is it, and what does it get? You read it from top to bottom, and **the first rule that fits wins**.

You don't have to write a formula. The tool does that, when your rules are finished.

## What it tells you

- **What no rule covers.** "No rule covers exactly 100." You can add a rule, or use "Otherwise" for everything that is left. "Check this" is a fine answer there. It's honest.
- **Which rule never counts.** You have "at least 50 is Pass", and under it "at least 85 is Excellent". Nobody ever gets Excellent, because 90 is also at least 50. Put it higher, and it works.
- **What an empty cell gets.** This is the one that surprises people.

## An empty cell is a 0

To a formula, a cell with nothing in it counts as 0. And 0 is under 100. So an order without a total gets "Small", and it looks like a real answer.

Add a rule for empty cells, at the top. Or say why it's fine. Sometimes it is: nothing filled in means none in stock.

## Text in a column of numbers

Somebody types "n/a" where you expect a number. A spreadsheet thinks any text is larger than every number. So "n/a" is over 500, and gets "Large".

You can't see that in your rules. Look at **"Try it"**. It shows a value below, on and above each limit, an empty cell and a text, with what each one gets. Read those lines before you trust the formula.

## Two formulas, one answer

For a label you get two. They give the same.

- **IFS** is easier to read. It needs Excel 2019 or newer, Microsoft 365, or Google Sheets.
- **IF in IF** works in every version. If other people open your file, take this one.

Would you rather count or add up? Choose "Add up or count the rows that fit". Then you get COUNTIFS, SUMIFS or AVERAGEIFS, and one rule says which rows are in it. For that you fill in the whole range, such as B2:B500.

## A bonus of 5%

The tool gives fixed answers. It doesn't calculate one. So let it give the rate, and do the sum around it: write 0.05 and 0.08 as the answers, copy the formula, and put `B2*` in front of it, as in `=B2*IFS(...)`.

## Is your answer a cell?

Q1 can be the first quarter. It's also a cell, in column Q. The tool tells you how it read your answer, and you can change it with one press.

## Keeping your work

- **"Copy as Markdown"** gives you one rule set, to send to a colleague or to import again.
- **"Download CSV"** gives you every rule set, for a spreadsheet, with a row for each rule.

To move rule sets to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the rule sets already there.

To add rule sets to what is already there, use "Import rule sets". It takes the file from "Download CSV" or the text from "Copy as Markdown".

If you use an AI agent, what you paste into the chat leaves your device. Rules are often fine to share. The rows of your sheet often aren't, and it doesn't need them.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
