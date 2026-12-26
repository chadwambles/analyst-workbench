# Where does that number come from?

Two reports, one meeting, and two different totals for March. Everyone looks at you. "Which one is right?"

You can't tell from the reports. You have to know what's behind them.

## Start at the report and walk back

Pick one report. Ask what it gets its numbers from. Then ask the same about that, and again, until you get to a place where someone types a number in or a machine records it. That's a source.

People call this data lineage. It's a family tree for a number.

Don't try to map everything you have. One report is a good afternoon's work.

## Ask the person who builds it

Documents tell you how it should work. The person who sends the report every Monday knows about the extra file, and about the two stores that are added by hand.

## Look for five weak spots

- **Nobody owns it.** When it's wrong, who do you call?
- **Someone updates it by hand.** It works until they go on vacation, or type a 7 instead of a 1.
- **Nobody knows where it comes from.** Write "Unknown". An honest gap is better than a guess.
- **It goes in a circle.** When two files feed each other, a mistake can stay alive for years.
- **Everything depends on it.** If one step stops, every report stops.

## Not every weak spot needs fixing

A list that two people check on the first of the month is fine. Write that under "Keep it because", and the tool stops asking. The next person will be glad you did.

## Use it when something changes

Someone wants to replace the old cash register system. Follow the arrows from it to the end. The reports you reach are the ones to test, and the owners along the way are the people to tell.

## When the tool is wrong

It only knows what you type in. It doesn't look at your files or systems, so a map can say "Ready" and still be missing a step. Show it to the people who own the steps, and ask what's missing.

## Keeping your work

- **"Copy list"** gives you everything behind each report, as Markdown. **"Copy as plain text"** gives you the same without the Markdown symbols, for an email.
- **"Download picture"** saves the diagram as a PNG, for a document or a presentation.
- **"Copy as Markdown"** gives you everything you filled in for this map, to keep or to import again.
- **"Download CSV"** gives you every map, for a spreadsheet, with a row for each step.

To move maps to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the maps already there.

To add maps to what is already there, use "Import maps". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
