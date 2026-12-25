# The case nobody decided

"Members get free shipping, and so do orders of 50 dollars or more." Everyone nods. Then a developer asks what a guest pays for a 20-dollar order. Nobody has said. Until then nobody had noticed.

## An example

The rule depends on two things: is the customer a member, and how big is the order? Each has two answers, so there are four combinations.

- A member, under 50 dollars: free.
- A member, 50 dollars or more: free.
- A guest, 50 dollars or more: free.
- A guest, under 50 dollars: nobody decided.

The sentence sounded complete. Only the list shows the gap. A developer who finds it on a Friday afternoon will fill it with a guess, and the guess becomes the rule.

## Start with what it depends on

A condition is something that changes the outcome. Give it a short name: "Member", "Order", "Country".

Leave out what makes no difference. If the day of the week changes nothing, it isn't a condition. Each one you add at least doubles the work, so the limit here is four. If you need five, look for a part that could be its own rule.

## Answers without a gap

A condition's answers must cover everything, and never overlap.

- "Under 50" and "over 50" leave out 50 itself. Write "Under 50" and "50 or more".
- "Child" and "adult" need an age, or two people will draw the line in different places.
- Is "unknown" possible? Then it is an answer too. A form that can be left empty has one more answer than you think.

The tool compares words, not numbers, so it can't see a gap like this. You can.

## "Any" saves work

If a member always gets free shipping, the size of the order makes no difference. Choose "Any" for the order, and one row covers them all.

Use it when you know that it makes no difference. If you use it because you are not sure, you have hidden the question.

## When two rows disagree

One row says members ship for free. Another says that shipping to an island costs 10 dollars. What does a member on an island pay?

The tool doesn't let the first row win. A rule that depends on the order of its rows is easy to break by moving one. Someone has to choose, so ask the person who owns the rule.

## What "Ready" means

"Ready" means that every combination has one outcome. The tool can't tell if it is the right one.

Read the table out loud to the person who owns the rule, one line at a time. The line where they say "wait" is the reason you made it.

Then use it again. Each combination is a test case, and the outcome is what the test should expect.

## Keeping your work

- **"Copy table"** gives you every combination, for a ticket or a document.
- **"Copy as Markdown"** gives you the open rule with its conditions and rows. Import can read it.
- **"Download CSV"** has every rule, for a spreadsheet.

To move rules to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the rules already there.

To add rules to what is already there, use "Import rules". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-7" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
