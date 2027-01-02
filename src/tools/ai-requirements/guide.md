# What happens when the AI is wrong?

The demo goes well. It answers ten questions, and everybody claps. So the plan says: "The assistant answers questions about returns."

But what does a customer see when the answer is wrong? What happens on the morning when the AI service is down? And who can switch it off?

Ordinary software is often right or broken. An AI can be wrong and sound fine. That is why a feature with AI needs a few requirements that other features don't.

## Thirteen things that people forget

Press "Add the 13 topics". Each one asks something, such as "After how many seconds does what show?" Say what should happen, in your own words.

Does a topic not matter here? Choose "No" and say why. A tool that runs at night doesn't have to be fast. That is a good answer, and it saves you the same talk next month.

One topic can't be "No": **a person takes over**. Somebody has to be able to correct it, overrule it or switch it off. Write down which team or role that is. "The team" isn't anybody.

## Write what somebody sees

| Hard to test | You can test this |
| --- | --- |
| It must be accurate | Right on 95% of our 200 test questions |
| It is fast | After 3 seconds it says that it is looking. After 15, the form shows |
| People will notice a mistake | Under each answer is a link to the line it came from |
| It never makes mistakes | It may be wrong in 5 of 100 answers. "This is wrong" sends one to support |
| It can give refunds | Refunds up to 20 euro, at most ten a day. Above that it asks a colleague |

"People will notice" is the sneaky one. An answer that sounds sure is easy to believe, also when it is wrong. So say what the feature does to help them see it.

The tool looks for sentences like those on the left. It looks for certain words, so it can miss one, and it can be wrong. Then write why under "Why".

## A number needs a test

"Right 95% of the time" sounds clear. But on which questions, and who decides what is right? Write that down too, or nobody will ever know if you got there.

The AI test set builder can help you with the questions.

## Known risks

OWASP is an open group of people who work on safe software. It keeps a list of ten risks of applications with a language model. Under "Known risks" is the list of 2026, with a plain question for each.

Choose "Yes" and say what you do about it, "No" and say why not, or "I don't know". The last one is a real answer. It goes in your list as an open question, so somebody can look.

Is your reason for "No" something that has to stay true, such as "it can't send anything"? Then choose "Yes", and write it as a rule. Only what is under "Yes" goes in the list for whoever builds it.

Three of the risks ask the same as a topic. If you wrote something there, you don't have to do it twice.

A code such as LLM03 means another risk in the list of 2025. So always write the year with it.

## Take the list with you

Each answer becomes a requirement with a number, such as AI-4. The words are yours.

- **"Copy the requirements"** is for a document or a ticket.
- **"Download for the requirement checker"** is for the tool on this site that looks for vague words.
- **"Download for the traceability matrix"** is for the one that shows which requirement has no test.

Nothing goes to those tools by itself. You import the file there. A long requirement is cut in parts that fit, such as AI-3a and AI-3b.

The numbers follow the order of the page. If you delete a topic, the ones behind it move up. So copy the list when it is finished.

## What this can't do

There is no AI in this tool, and it never sees yours. It can't tell if your answers are wise, and it doesn't know your laws. In some places, a law says that people must be told that they talk to an AI, or that a person has to look at a decision. Ask somebody who knows that.

It also leaves out what every system needs, such as how fast pages open and who can log in. The quality requirements tool is for that.

Is it clear yet that AI is the right way to do it? The AI fit check asks that first.

## Keeping your work

- **"Copy as Markdown"** gives you one feature with all its answers, for a document or a message.
- **"Download CSV"** gives you every feature.

To move your features to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the features already there.

To add features to what is already there, use "Import features". It takes the file from "Download CSV" or the text from "Copy as Markdown".

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
