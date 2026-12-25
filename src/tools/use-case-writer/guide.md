# What if the card is declined?

Everyone in the room agrees on how it goes. The customer chooses a gift, gives an address and pays. Twenty minutes, done.

Three months later someone calls: "My card was declined, and now my cart is empty." Nobody had talked about that. The person who built it had to decide on their own, on a Thursday evening.

A use case makes you talk about it first.

## One person, one goal

Start with who wants something, and what. "Customer" and "Send a gift to a friend". The customer doesn't want to fill in a form. That is only how they get there.

If you find two goals, write two use cases.

## Write how it goes when all goes well

This is the main path: four to eight steps, from the start until the person has what they want. Each step says what happens and who does it. "Who" can be a person or a system: the customer pays, and the shop sends a message. Some people call this the actor.

A step that doesn't say who does it is where work gets forgotten. "The book is taken off the list." By whom?

## Leave the screen out

"Clicks the red button on the map screen" is about one design. When the button moves, your text is wrong. "Reports the pothole" is still right in five years, and it leaves the design to the designer.

Sometimes the button is the point, such as on a scanner that has only one. Then keep it, and say why.

## Go back and ask: what could happen instead?

Now walk through the steps again. At each one, ask what else can happen.

- **Chooses a gift:** it is sold out.
- **Gives an address:** we don't deliver there.
- **Pays:** the card is declined.

For each, write what happens then, and whether it goes back to a step or ends there. A path that just stops is a question that someone else will have to answer later.

The tool lists the steps where nothing else can happen yet. That doesn't mean something is wrong. It's a place to look again.

## Say what is true after

"The gift is paid for, and the friend gets a message." Now everyone knows when it worked, and a tester knows what to check.

## When the tool is wrong

The tool looks for words. It doesn't understand your work. If a step needs its screen word, write why under "Keep it because". If there really is nothing else that can happen, say why under "Why nothing else can happen".

## Keeping your work

- **"Copy use case"** gives you the finished text as Markdown, for a document or a ticket. **"Copy as plain text"** gives you the same without the Markdown symbols.
- **"Copy as Markdown"** gives you everything you filled in for this use case, to keep or to import again.
- **"Download CSV"** gives you every use case, for a spreadsheet, with a row for each step and each path.

To move use cases to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the use cases already there.

To add use cases to what is already there, use "Import use cases". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
