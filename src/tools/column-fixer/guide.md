# Is that March or April?

Look at this date: 3/4/2027.

Is it March 4? In the United States it is. In most of Europe it's April 3. The date itself doesn't tell you. Nobody can tell you. Not your sheet, not an AI, not this tool.

And here's the bad part. When your sheet guesses wrong, you get no error. You get a nice, clean, wrong date.

## Look for the one that gives it away

One date can't tell you. A whole column often can.

Somewhere in the list is 14/3/2027. There is no month 14. So the 14 is the day, and if the same system wrote the whole column, the day comes first everywhere.

That's what this tool looks for. When it finds that value, it shows you which one it is and on which line. When it finds none, it asks you. Once.

And if one value says day first, and another says month first? Then two systems wrote this column. No formula can fix that. Ask where it came from.

## And 27-03-14?

This one is worse. It can be March 14, 2027, with the year in front. It can also be March 27, 2014. That's thirteen years.

Same trick. 85-03-14 gives it away, because there is no day 85. Is there nothing like that? Then the tool asks you, and changes nothing until you answer.

## Numbers have the same problem

1,234 can be over a thousand. It can also be a little more than one. It depends on who wrote it.

But 1,5 can only be one and a half. So if that's in the column too, you know. Same trick.

## Some things should stay as they are

- **00123** looks like a number. It's probably a code. Turn it into a number and the zeros are gone.
- **A number of 16 digits**, such as a card number. Excel keeps 15 digits. The rest become zeros.
- **31/4/2027**. April has 30 days. Somebody made a mistake, and you can't know which one.

The tool leaves these and tells you how many. You decide if that's fine. Then write down why, because next month somebody will ask.

## Paste the clean values, or use the formula?

**Copy the clean values** when you have to do this once. Paste them next to the old column and compare a few.

**Use the formula** when a new file comes every month. Put it in an empty column and copy it down. What it can't do says "check". Filter on that word, and you have your list.

One thing the formula can't do: repair a cell that your sheet already changed. If 3/4/2027 became a real date when you opened the file, the old text is gone. Put =ISTEXT(A2) next to it. TRUE means the formula can still help. FALSE means your sheet already made a number or a date of it. Compare a few of those with the source, because day and month may be swapped.

## Dates that turn into 46450

That's not broken. A sheet keeps a date as a number of days. Set the cells to Date, and it shows as one.

## Your values stay with you

You paste your column in this page, and it stays in this page. It's never saved. Refresh, and it's gone. What stays is what you chose, how many were clean and how many were left, and in which ways they were written, such as with € in front.

## Keeping your work

- **"Copy what was found"** gives you how the column was read and what was left, with the lines, for an email to whoever made the file. It has some of your values in it, and the page says so before you press.
- **"Copy as Markdown"** gives you the choices for one column, to send to a colleague or to import again.
- **"Download CSV"** gives you every column, for a spreadsheet, with a row for each reason that values were left.

To move your work to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the columns already there. Your values aren't in it, so paste them again.

To add columns to what is already there, use "Import columns". It takes the file from "Download CSV" or the text from "Copy as Markdown".

If you use an AI agent, what you paste into the chat leaves your device. Take out what is private first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
