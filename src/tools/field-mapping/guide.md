# The field nobody talks about

You move customers from an old system to a new one. In the meeting you talk about names, addresses and orders. It takes an hour, and everyone agrees.

Two weeks after the move, someone calls. "Where are the notes? That's where I wrote down which customers have to pay up front." The old system had a field called "Notes". Nobody said that it would be left behind, because nobody said anything about it.

## Five things that go wrong

**A required field that nothing fills.** The new system wants a country, and the old one never had it. Someone has to say what goes there. Better now than on the night of the move.

**Text that gets cut off.** The street field held 60 characters and now holds 40. Most streets fit. The ones that don't lose the apartment number, and nothing warns you.

**A code with no match.** The old system has "A", "B" and "X". The new one knows "Active" and "Closed". A and X are easy. What was B again?

**The same code with a different meaning.** In the old system 1 is "Active", and in the new one 1 is "Closed". Everything fits, and every customer is wrong. Write the meaning with the code, such as "1 = Active", and the tool sees it.

**An old field that nobody decided on.** This is the one from the meeting. "It stays behind" is a fine answer, as long as someone gave it.

## Start with the new system

What does it need? Go through its fields, and ask about each one: where does this come from?

Then turn it around, and go through the old fields: where does this go? The second pass finds what the first one can't. It is the one most people skip.

## Write what happens along the way

- **"Rule"** is for everything that isn't a copy: "Cut after 40 characters", "Always US", "A becomes Active". A field that stays empty has a rule too: "Stays empty".
- **"Left behind because"** is for an old field that doesn't move. "Not used since 2019" tells the next person that you looked.
- **Two into one.** When first name and last name become one field, choose the first under "Comes from". Name the other one in the rule, and write "Goes into Full name" as its reason.

## What the tool can't see

It compares lengths and codes, and it finds what is empty. It doesn't look at the data. "Phone" can fit perfectly and be full of email addresses, so look at the data too.

It also can't read a rule. When a rule names the code "B", the tool accepts it, whatever the rule says.

"Ready" means that every field has a decision. It doesn't mean that the decisions are good.

## Keeping your work

- **"Copy table"** gives you only the table of what moves, for a ticket.
- **"Copy as Markdown"** gives you the whole mapping, for a document. Import can read it.
- **"Download CSV"** has every mapping, for a spreadsheet.

To move mappings to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the mappings already there.

To add mappings to what is already there, use "Import mappings". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
