# What must be refused

An order is paid. Then a customer changes the address, and the order jumps back to "Draft". The money is in, the order is gone from the list, and nobody knows what to send.

Nobody had said that this could happen. Nobody had said that it could not.

## What a status map is

A status map is about one thing: an order, a request, a ticket. It has two lists.

- **Statuses:** the states the thing can be in, such as "Draft", "Sent" and "Paid".
- **Moves:** how it gets from one to the next, and who can do that.

Everything that isn't in the second list must be refused. That is the part most people forget to write down, and it is usually the longest.

## An example

An order can be Draft, Sent, Paid or Canceled. There are four moves: from Draft to Sent, from Draft to Canceled, from Sent to Paid, and from Sent to Canceled.

Four statuses have twelve possible moves. Four are allowed, so eight must be refused. One of those is "from Paid to Draft", the one from the story above.

## A status is not a step

"Check the invoice" is something people do. "Checked" is what the invoice is after that. A map of statuses has only the second kind.

If you find yourself writing verbs, you are making a process map. That is worth having too, but it is something else.

Three questions help you find the statuses:

- What would you see if you looked it up in the system right now?
- Where can it wait for a day, or a month?
- What do people ask on the phone? "Has it been sent yet?" is a status.

## Dead ends and lost statuses

The tool looks for two kinds of holes.

- **A dead end:** a status that is not an end, and has no way out. "On hold" is a common one. Everyone knows how a request gets there, and nobody knows how it gets back.
- **A lost status:** one that nothing leads to. Someone remembers it from the old system. Either a move is missing, or the status can go.

There is a third, harder to see. Two statuses can lead to each other forever, such as "Sent back" and "Changed". Each has a move that leaves it, but you never reach an end.

## Who can do it

"It gets approved" is half a rule. Who can approve it? If the answer is "the system", write what the system checks, under "When".

Two people can make the same move under different conditions. Then write it twice, once for each. When one person can do it for two reasons, write it once, with both under "When".

## How to use it

Go through "What to refuse" with the person who owns the process, one line at a time. They will stop you at one: "No, a manager can do that." Then you have found a move that was missing.

Take the rest to whoever tests. Each line is a test: try it, and it must be refused.

## Keeping your work

- **"Copy as Markdown"** gives you the open map, for a ticket or a document. Import can read it.
- **"Copy table"** gives you what to refuse.
- **"Download picture"** gives you the diagram.
- **"Download CSV"** has every map, for a spreadsheet.

To move maps to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the maps already there.

To add maps to what is already there, use "Import maps". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
