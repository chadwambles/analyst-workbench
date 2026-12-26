# It worked for John Smith

The form was tested with John Smith, john@example.com, born on January 1, 1980. Everything worked.

On the first day, someone called O'Dell signed up, and the page crashed. Then came a customer with no birth date, and a company name 120 characters long.

## Neat rows hide bugs

When people make up test data by hand, they make it neat. Every field is filled in, every name is short, and every date is a Tuesday in spring.

Real data isn't like that. So the rows that find bugs are the ones nobody thinks of typing.

## The rows to always try

- **Empty.** Everything that can be empty is empty. Does the page say "null", or fall apart?
- **Longest.** Exactly as many characters as fit. Is the end cut off?
- **Shortest.** There are people whose last name has one or two letters. Is that refused?
- **Accents and other alphabets.** Does Zoë come back as ZoÃ«?
- **Quotes and commas.** O'Dell can break a search. A comma can break a file.
- **Lowest and highest.** If the age goes from 18 to 120, try 18 and 120. "More than 18" instead of "18 or more" is one of the oldest bugs there is.
- **February 29.** It comes every four years, and it breaks something each time.

This tool mixes in the ones that fit your columns, and tells you which row each one is in.

## Ask where the edges are

What is the highest amount? How long can a name be? Can the phone number be empty?

Often nobody knows. Then you've found a problem before testing has even started. Ask the person who built it, or the person who asked for it, and write the answer down in the story.

## Don't test with real customers

A copy of the live data is quick, and it feels realistic. It also puts names and addresses of real people on test systems, on laptops and in screenshots.

And one day a test sends an email to all of them. Here every email address ends in example.com or example.org. Those are reserved for examples, so nobody gets that email.

## Keep the rows that found something

When a test fails, you want the same rows again after the fix. The same settings always give the same rows. So keep the settings, and change the version only when you want different rows.

## Keeping your work

- **"Download the rows as CSV"** and **"Download the rows as SQL"** give you the rows. They aren't saved here, but the same settings always give the same rows.
- **"Copy as Markdown"** gives you everything you filled in for this data set, to keep or to import again.
- **"Download CSV"** gives you every data set, for a spreadsheet, with a row for each column. It has the settings, not the rows.

To move data sets to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the data sets already there.

To add data sets to what is already there, use "Import data sets". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
