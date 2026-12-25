# "Various bug fixes and improvements" tells nobody anything

On Monday morning, forty people called the front desk. Their card numbers had stopped working.

It was in the release notes. Line eleven, right after "refactored the login flow" and "various bug fixes", said: "Legacy IDs deprecated." The team thought everyone knew.

## Write for the person who opens it

People read release notes for two reasons: to see if anything changes for them, and to see if they have to do something. So tell them:

- **What is different.** Say what they can do now, or what they will notice.
- **Who it is for.** Then everyone else can skip it.
- **What they need to do,** and by when. This goes first.

## An example

Before:

- **"LIB-214: Legacy IDs deprecated."**

After:

- **"The old card numbers stop working on June 1. Ask for a new card at the desk. For: people with a card from before 2020."**

It's the same change. The second version saves you forty calls.

## Leave out what nobody notices

You cleaned up the code, and that was good work. But the person who uses your app can't see it.

Give a change like that the kind "Not in the notes". It stays in your list, so nobody on the team wonders if it was forgotten.

## What the tool finds

- Words only your team knows, such as "refactored", "endpoint" or "cache".
- Ticket numbers, such as "SHOP-214".
- Words that say nothing, such as "various" and "minor improvements".
- Words that sound like people have to do something, such as "you need to" or "will stop working", when you said they don't.

It looks for certain words, so it can be wrong. If your readers are developers, they know what an API is. Write that under "Keep it because". The tool still shows what it found, with your reason, and stops asking.

## Three kinds are enough

- **New:** people couldn't do this before.
- **Improved:** it was already there, and it works better now.
- **Fixed:** it was broken, and now it works. Say what works again, not what was wrong with the code.

## Before you send it

Read it out loud to someone who isn't on your team. When they ask "what does that mean?", you have found a line to change.

## Keeping your work

- **"Copy notes"** gives you the notes for a web page or a help center.
- **"Copy as plain text"** gives you the same notes for an email.
- **"Copy as Markdown"** gives you the whole table, with everything that was found. That one is for you, not for your readers.
- **"Download CSV"** gives you every release, for a spreadsheet.

To move releases to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the releases already there.

To add releases to what is already there, use "Import releases". It takes the file from "Download CSV" or the text from "Copy as Markdown".

Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
