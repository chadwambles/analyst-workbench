# You took out the names. Everyone still knows who it is.

The agency needs last year's orders to build a report. You delete the column with the names and send the file.

Row 212 says: born in 1931, lives in Millbrook, bought a wheelchair in March. Anyone in Millbrook can tell you who that is.

## Decide about every column

Names and email addresses are easy to spot. The columns that cause trouble look harmless: a ZIP code, a birth date, a job title, a time.

So go through the columns one by one, and ask: would this help someone find out who a row is about? And does the person you're sending it to need it? If not, remove it. A column that isn't there can't give anything away.

## Hide the name, but keep the rows connected

Often people don't need the name, but they do need to know that these five orders came from the same customer. That's what masking is for. Each name gets a made-up value, such as "Client 12", and the same name gets the same one each time.

The list that says who Client 12 is can undo all of that. If you don't need it, don't make it. If you do, never send it along with the file.

## Make it less exact

Nobody needs a birth date to see that older customers order more. The year is often enough. For very old people even the year can be too much, so remove it when there are only a few of them. An age can be "30" for everyone in their thirties, and an amount can be rounded down to hundreds.

Less exact means that more people share the same values. That's what protects them.

## Look for names in the wrong place

You masked the column "customer". Then someone typed "Ann Lee called twice" in the notes.

Text that people type can have anything in it: names, phone numbers, a diagnosis. The safest choice for such a column is to remove it.

Names hide in other columns too. A login such as "mokonkwo" is Mary Okonkwo. The last 4 digits of a card number can be enough to find the customer. So look for parts of what you hide, not only for the whole value.

A computer can do most of that search, but it can't tell what a word means. "Will" can be a person or just a word. Look at each one it finds, with the row it's in, and decide. If a column has many, remove the column.

And it can't find everything. It misses nicknames, misspelled names, initials, and anyone who isn't in a column you hide. So read the copy yourself before you send it.

## Count the rows that stand out

A row stands out when no other row has the same mix of values. Each value can be common on its own: a town, a year, a job. But only one person may have all three.

Count those rows before you send the file. If there are many, make a column less exact, or take one out.

## Don't call it anonymous

A masked file is safer. It isn't anonymous, because you don't know what the other person already knows.

Say what you did with each column, and ask people not to look for who is in it. Send the file only to those who need it, and ask them to delete it when they're done. If the file is about health, money or children, ask the person at work who handles privacy first.

## Keeping your work

- **"Download the masked copy"** gives you the file to share. **"Copy the note"** gives you a text to send along, which says what was done with each column.
- **"Copy as Markdown"** gives you everything you filled in for this masking plan, to keep or to import again.
- **"Download CSV"** gives you every masking plan, for a spreadsheet, with a row for each column. It never has a value from your file in it.

To move masking plans to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the masking plans already there.

To add masking plans to what is already there, use "Import masking plans". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
