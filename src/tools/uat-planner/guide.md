# The people who built it can't test it for you

The new checkout works. The team tested it for two weeks. On the first morning, a cashier gets a customer who pays half in cash and half by card. There is no button for that.

Nobody on the team had ever stood behind a register.

User acceptance testing, or UAT, is when the people who will use something try it before it goes live. It isn't the team's own testing done again.

## Start with what people do

List what people need to be able to do: sell something, refund an order, close the day. Put the most important one first. If time runs out, at least that one is done.

## Pick real users

For each thing, find someone who will do it at work. A developer knows which button to press, so they never press the wrong one. A tester from outside can help, but can't tell you that the line at the register is getting too long.

Write roles, not names. The plan gets passed around.

## Give them something to work with

"Test the refunds" stops after five minutes when there are no orders to refund. Write down what each tester needs: accounts, orders from last week, a test card. Someone has to get that ready before day one.

## Do the math

Twenty tests at ten minutes each take more than three hours. Your cashier has two hours a day for this, and customers the rest of the time. The tool adds it up for each tester, and says when it doesn't fit.

Leave room. Some tests will fail, and then you test again.

## Decide when you are done

Do it before you start, while nobody is in a hurry. "Every test is done, and no open problem stops a sale" is clear. "When it works" is not.

Then name one person who says yes or no. When five people have to sign off, nobody really decides.

## When the tool is wrong

Sometimes the only person who can test something is the one who built it. Write why under "Keep it because". If your plan looks too full and you know that it isn't, say so under "Why it still fits".

## Keeping your work

- **"Copy plan"** gives you the plan with a list for each tester, as Markdown. **"Copy as plain text"** gives you the same without the Markdown symbols, for an email.
- **"Copy as Markdown"** gives you everything you filled in for this test plan, to keep or to import again.
- **"Download CSV"** gives you every test plan, for a spreadsheet, with a row for each area.

To move test plans to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the test plans already there.

To add test plans to what is already there, use "Import test plans". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
