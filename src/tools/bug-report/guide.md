# "It doesn't work" is only the start

A message comes in on Friday afternoon: "The checkout doesn't work. Please fix!!" The developer opens the checkout, buys a mug, and it works. They write back: "Works for me." On Monday three people are annoyed, and the bug is still there.

The message was true. It just didn't tell anyone how to see the same thing.

## Say what you did

Write each thing you did on its own line, in order. Start somewhere anyone can get to, such as the home page.

- Put one mug in the cart
- Choose "Pay later"
- Press "Place order"

Now the developer can do the same. Their first try was different: they paid by card.

"Log in as usual" is not a step. Nobody else knows what is usual for you. Words such as "somehow", "something" and "play around" have the same problem, so the tool points them out.

Then do your own steps once more, from the start. Half the time, you'll find one you forgot.

## Say what you saw

Write what was on the screen, in its own words. "The page shows 'Error 500', and the order is not in my list" gives someone a place to look. "I get an error" doesn't.

## Say what you expected

This is the part people skip, because it seems obvious. It often isn't. Maybe the week really is meant to start on Sunday. If you write "The week starts on Monday, as I set it", everyone can see where you and the program disagree.

## One bug at a time

"The map is wrong, and the search is also empty" is two bugs. One may be fixed today and the other in June. If they share a report, nobody can close it until both are fixed. Write two.

## Where, which version, how often

"On the page with the map" and "Version 4.2, iPhone 13" save a round of questions. So does "Sometimes": it tells the developer not to give up after the first try.

If you don't know the version, write "I don't know". That is an answer too.

## Leave out what is private

Everyone who can open the ticket will see what you paste. Take out passwords, card numbers, and names and email addresses of real people. Use a made-up address such as sam@example.com.

The tool points out some of these. It can't find them all, so look for yourself too.

## When the tool is wrong

The tool looks for words. It doesn't understand your work. If it flags something that is right as it is, write why beside it: under "Keep it because" for a step, and under "Why it can stay as it is" for the rest.

## Keeping your work

- **"Copy report"** gives you the finished report as Markdown, which most ticket systems can read. **"Copy as plain text"** gives you the same report without the Markdown symbols.
- **"Copy as Markdown"** gives you everything you filled in for this report, to keep or to import again.
- **"Download CSV"** gives you every report, for a spreadsheet, with what was found in each step.

To move reports to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the reports already there.

To add reports to what is already there, use "Import reports". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
