# The value is in the other list

You have a list of orders. It has a product ID, and no price. The price is in another list.

So you need a formula that goes over there, finds the ID, and comes back with the price. That's a lookup. It's one of the best things a spreadsheet can do for you.

It's also the one that fools people the most.

## It never says it's unsure

Say product P-04 is in the price list twice. Once for 6.25, once for 7.10.

Your lookup finds the first one and stops. It gives 6.25. It doesn't say "by the way, there was another one". The cell looks as sure as every other cell.

That's why this tool wants to see both tables before it gives you an answer. It tells you:

- **What has no match.** P-17 isn't in the price list at all.
- **What is there twice.** And if the two rows say the same or not.
- **What almost matches.** "P-09" and "P-09 " with a space at the end look the same to you. Not to a formula.

You decide if that's fine. Sometimes it is. Then write down why, because in three months you won't remember.

## Number or text?

1042 can be a number. It can also be text that looks like a number. The two never match, and you can't see the difference.

The tool can't see it either, because pasted cells don't say. So it asks. Put =ISNUMBER(A2) in an empty cell. TRUE is a number.

## Which formula do I take?

You get up to three. For most tables they give the same. When one gives something else in a row, the page says so.

- **XLOOKUP** is the newest, and the easiest to read. It needs Excel 2021 or newer, Microsoft 365, or Google Sheets.
- **INDEX with MATCH** works in Google Sheets and in every version of Excel. With a text for "nothing found" it needs Excel 2013 or newer. If other people open your file, take this one.
- **VLOOKUP** is the one everybody knows. It can't look to the left, so sometimes it isn't there.

## Steps are something else

Sometimes you don't want an exact match. An amount of 12,500 falls in the band that starts at 10,000. For that, choose "Steps, such as tax bands". The steps have to go up, from small to large. If they don't, VLOOKUP and MATCH can take a wrong step, and say nothing.

## Your rows stay with you

You paste your rows in this page, and they stay in this page. They're never saved. Refresh, and they're gone. What stays is the name of each column, your choices, and how many values had no match.

One thing to know: the names of the columns are saved. If your first row looks like data instead of headings, the tool asks before it takes it. It can't always see that, so look at the names it shows.

## Keeping your work

- **"Copy what was found"** gives you what has no match and what is there twice, for an email to whoever owns the list. It has values from your tables in it, and the page says so before you press.
- **"Copy as Markdown"** gives you one lookup, to send to a colleague or to import again.
- **"Download CSV"** gives you every lookup, for a spreadsheet, with a row for each column to bring back.

To move lookups to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the lookups already there. Your rows aren't in it, so paste them again.

To add lookups to what is already there, use "Import lookups". It takes the file from "Download CSV" or the text from "Copy as Markdown".

If you use an AI agent, what you paste into the chat leaves your device. Give it the names of the columns, and keep the rows to yourself.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
