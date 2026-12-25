# Cut the cake, not the layers

A story is too big for one sprint. So the team cuts it in three: the database, the service behind it, and the screen. After two sprints two of the three are done, and nobody can do anything with them yet.

It looked like a split. It was one big story in three parts.

## Slices and layers

Think of a layer cake. It has cake, filling and frosting. Nobody wants to eat only the filling. You cut a slice, and it has a bit of everything.

A slice of a story goes through everything, from the screen to the data. It may be very thin. But the day it is ready, someone can do something they couldn't do before.

The test is one question: "What does someone get if this is the only one you build?" If the answer is "nothing yet", it is a layer.

## Five ways to cut

Take "As a customer, I want to order a cake online".

- **By path.** What is the simplest way through, when nothing goes wrong? Order one cake, and pay at the bakery.
- **By rule.** Which rule can wait, or be done by hand at first? No discount codes yet.
- **By data.** Which kind of thing comes first? Only the birthday cakes. People still order wedding cakes by phone.
- **By role.** Who is it worth the most to? Customers first. The baker reads the orders in an email. Later the baker gets a slice too: say so under "For".
- **By step.** Which step already helps if the others stay as they are? See the cakes and prices online, and still call to order.

You don't need all five. One or two usually give enough slices.

## Which one goes first

Put the slice that helps someone soonest at the top. Often it is the simplest path.

It will feel too small. "Is that all?" someone will say. Yes, and it works next week. You will learn more from five real orders than from two months of plans.

## What to do with the technical work

It doesn't go away. It goes into the first slice that needs it, and only as much as that slice needs. One cake needs a very small database.

## What the tool does

It turns away a slice such as "build the database" or "the API". It finds them with a list of words, so it can miss one. It can't tell if a slice is really useful. That is what "What it gives" is for: write it down, and read it out loud.

Sometimes a layer is right, or the list of words is wrong. Then say why under "Why it can stay", and the slice counts as a story.

## Keeping your work

- **"Copy as Markdown"** gives you the open story with its slices, for a ticket or a document. Import can read it.
- **"Copy stories"** gives you each slice as a story, in a numbered list.
- **"Download CSV"** has every story, for a spreadsheet.

To move stories to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the stories already there.

To add stories to what is already there, use "Import stories". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
