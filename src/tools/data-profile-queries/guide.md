# Why every column needs a rule that can fail

Most people check a table by looking at it. They count the rows, scroll through a few and decide it looks fine. Wrong data looks fine too, until someone adds it up.

## An example

A library has a table of loans. Every row looks normal. Then someone asks which members pay the most in late fees, and one of them owes 900.

The fee was 9.00, typed without its decimal point. Nobody had ever said how high a fee can be, so nothing could notice. One line would have caught it: a late fee is 0 to 50.

## Ask what would be wrong

"Check the fee" is not a rule. "A fee is 0 to 50" is, because a row can break it. For each column, ask one question: what value here would make me stop?

- **Never empty:** a loan without a member. Make the column Required.
- **Too low, too high, too early, too late:** a fee of -5, or a loan from next year. Set the type to Number or Date, then type the limits, such as "0 to 50" or "up to today".
- **Not on the list:** a status of "retruned". Type the words that are allowed.
- **Points to nothing:** a loan for a member who does not exist. Say where it has to be found.

If no value could ever be wrong, write why under "Not checked because". That is an answer too, and nobody has to ask twice.

## Start with what makes a row unique

If the same loan is in the table twice, every total is too high, and each row still looks right. So first name the column that is never the same in two rows, and make it a Key. Sometimes it takes two columns together, such as an order number and a line number. Then make both a Key.

## Reading the results

The tool writes the SQL, and you run it where you run your other queries. It never connects to your database, and its queries only read.

Run "See what is in the table" first. The lowest and highest values often show a problem before any rule does.

Then run "Count what is wrong". A check passes when wrong_rows is 0. If it is not, use "Copy query" beside that check, and run it to see the rows. A wrong row is a question for whoever owns the data. Sometimes the row is right and your rule is wrong.

"Ready" means the table has a Key, and every column has a rule or a reason. It doesn't mean the data is good. Only running the SQL tells you that.

## What your database decides

Databases don't all agree on what is the same. Yours decides:

- whether "Paid" and "paid" are the same value, and "Jose" and "José"
- whether spaces at the end of a word count
- which day "today" is, when you and the server are in different time zones

A big table takes time to check. Ask whoever runs the database before you try it on a busy one.

## Moving your work

To move tables to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the tables already there.

To send tables to someone who uses the tool, use "Download CSV". It holds all your tables. To send only one, use "Copy as Markdown". They choose "Import tables", which adds what you sent to what they have.

Excel changes some text when it opens a CSV file. For example, "mar2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
