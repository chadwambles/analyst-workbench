# Fast is not a requirement

Everyone in the meeting agrees that the page must be fast. The developer thinks of three seconds. The store manager thinks of half a second. Nobody notices until the page is built, and then both are right.

## An example

A store writes this down:

**"The order must be sent quickly and the customer must be informed if needed."**

It sounds finished. Now give it to someone who has to test it. They will ask who sends the order, how quick is quick, who tells the customer, and who decides if it is needed. That is one sentence with four questions in it.

Here is the same need, written so that it can be tested:

- The warehouse must hand over an order to the carrier within 1 working day.
- The store must email the customer when an order is handed over.

Nothing about the store changed. Only the guessing is gone.

## Who does it

"The total must be shown" does not say by what. The register, the website or the person behind the counter? Someone will fill in the answer, and it may not be yours.

Start with the one who acts: "The register must show the total". If you can't say who it is, you have found a question that was going to be asked much later.

## One need in each

"The store must pack and send the order" is two needs. When the order is packed and not sent, is the requirement met? Half of a requirement can't pass a test.

Split it. Each part gets its own row, its own test and its own place in the plan. The one that can wait is then free to wait.

## Give the number

"Within the time agreed" and "up to the maximum" point to a number without saying it. Write the number, or say where it is written down.

If nobody knows the number yet, that is worth knowing too. Ask the person who will be unhappy when it is wrong.

## Words that two people measure differently

Fast, easy, clear, secure, some, often, normal and "if needed" all feel like information. Try this: ask two people how they would check it. If you get two answers, the word has to go.

- "Easy to use" can become "A new employee can sell a ticket without help on their first day".
- "Some discount codes" can become "Up to 2 discount codes for each order".
- "Regularly" can become "Every Monday before 9 AM".

## When the word can stay

A list of words does not understand your work. Sometimes the word is right: the law uses it, or your team has a standard that says exactly what "secure" means.

Then write down why it can stay. Your reason stays with the requirement, so nobody has to ask again. The finding still shows, but it no longer counts.

## What "Ready" means

"Ready" means that nothing on the list of words and rules was found, or that you said why it can stay. The tool can't tell if the requirement is right, or if anyone wants it.

So do one more thing. Give the list to the person who has to test it, and ask how they would. Their first question is worth more than this tool.

## Keeping your work

- **"Copy as Markdown"** gives you the open list, for a document or a ticket.
- **"Download CSV"** has every list, for a spreadsheet, with what was found in each requirement.

To move lists to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the lists already there.

To add lists to what is already there, use "Import lists". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
