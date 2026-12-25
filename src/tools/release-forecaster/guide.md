# When will it be done?

"When will it be done?" You think about it, and you say "the end of June". From then on it is a promise. Nobody remembers that you were thinking out loud.

There is a better answer: "Probably by mid June, and almost surely by mid July."

## Why one date is always wrong

A team finished 6 stories last week, 9 the week before and 4 before that. On average that is a little over 6. With 40 left, the average says a little over six weeks.

But an average is a date you miss about half the time. It is like telling everyone to meet at a time you only make every other day.

## How the forecast works

The tool plays out the future with your own past. It does this:

- First, it draws one of your past weeks at random, say the one with 9.
- Then it takes 9 off what is left.
- It draws again, until nothing is left, and counts the weeks.

That is one run. It does 10,000 of them. In some, the good weeks come first. In others, the bad ones do. Then it looks at how many runs were done by each date.

You don't estimate how long the work takes. You count what was finished, and the past does the rest.

## Which date to give

- **50 percent** is an even chance. Use it to know where you stand, not to promise.
- **85 percent** is a date you can promise. If the coming weeks are like the past ones, you miss it at most one time in seven.
- **95 percent** is for when missing it costs a lot, such as a printed date or a law.

Only full weeks count, so a date can be more certain than its row says.

Give two of them together. "It's 50-50 by June 13, and we would promise June 27." People will ask about the gap between the two. That is the conversation you want.

## A date that someone asked for

Fill it in under "Asked for", and the tool says how likely it is. "31 percent" says more than "that will be tight".

There are only three honest answers to a date that is not likely: do less, move the date, or accept the risk. Working harder isn't in your history.

## What to count

Count what was finished, and never what was planned or started. Stories work, and so do points. What is left must be counted in the same way.

A week in which nothing was finished counts as 0. Leave it in. Weeks like that come back.

The tool needs at least five weeks. Ten is better. With so few, you will miss dates more often than the numbers say.

## When it is wrong

The forecast assumes that the next weeks will look like the last ones. It is wrong when:

- someone leaves or joins the team
- the work that is left is a different kind
- new work keeps coming in
- bad weeks come in a row, because the tool draws each week on its own

If new work keeps coming in, count what you expect to be added. Then look again every week. A forecast is a snapshot, not a contract.

## Keeping your work

- **"Copy as Markdown"** gives you the open forecast, for a ticket or a document. Import can read it.
- **"Copy table"** gives you the four dates.
- **"Download CSV"** has every forecast, for a spreadsheet.

To move forecasts to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the forecasts already there.

To add forecasts to what is already there, use "Import forecasts". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
