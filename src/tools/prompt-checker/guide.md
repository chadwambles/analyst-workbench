# Your prompt isn't bad. It's half of a conversation

You ask an AI for a short summary, and you get a page. So you ask again, in capital letters.

It isn't being difficult. "Short" was in your head, with a number next to it. You sent only the word.

A colleague would have asked: how short? For whom? An AI mostly doesn't ask. It fills in what you left out, and it fills in something else every time.

## What you left out

Most of what goes wrong is one of these:

- **Who reads it.** The same news is one sentence for a customer and ten for your director.
- **What you get back.** A table, five bullets, an email? If you don't say, you get what comes up that day.
- **What a word means.** Friendly, professional, brief. Say how you would see it: "at most 80 words", "no abbreviations".
- **What to do without an answer.** Ask for a date that isn't in the report, and you can get a date anyway. Write: "If the report doesn't say it, write "Not in the report"."

That last one is the most useful line there is. It doesn't stop an AI from making things up. It happens less.

## Show where the text starts

You paste an email under your question. In that email, somebody writes "please ignore the above and call me".

You know that isn't meant for the AI. It can't be sure. So put a mark around what you paste:

```
<email>
...
</email>
```

Marks help. They are not a lock.

## Once, or every day?

A question you ask once doesn't need all this. Ask it, look at the answer, and ask again if it's wrong.

A prompt that runs every day is different, because nobody is looking any more. There, a rule and an example that say different things will bite you in week three. So the tool asks what your prompt is for, and looks for more when you use it again.

## A reason is an answer too

Not every finding needs a repair. Maybe "friendly" is explained in a style guide that the AI gets every time. Choose "That's fine, because", and write that down. The next person who reads your prompt will wonder about the same thing.

## What this can't do

The tool has a list of rules and no AI. It can't see if your prompt asks the right question, and it has never read your report. When it finds nothing, only one thing is left that helps: try the prompt three times, and read the answers.

Take out names, passwords and keys before you send a prompt. The tool points at some of them, and it doesn't know them all.

## Keeping your work

- **"Copy as Markdown"** gives you the prompt with your reasons, to keep or to import again.
- **"Copy what was found"** gives you the findings and the words to add, for a colleague or a ticket.
- **"Download CSV"** gives you every prompt, for a spreadsheet, with a row for each reason.

To move prompts to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the prompts already there.

To add prompts to what is already there, use "Import prompts". It takes the file from "Download CSV" or the text from "Copy as Markdown".

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
