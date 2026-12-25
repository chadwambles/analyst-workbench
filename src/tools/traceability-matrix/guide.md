# Why every story needs someone who asked for it

Teams rarely forget the big things. What slips through is the requirement nobody picked up, and the story nobody asked for. Neither shows until you put the lists side by side.

## An example

A library wants three things in its app: renew a loan, get a reminder, pay a fee by card. The team builds renewals, reminders and a dark background. Every story is finished, and everyone is pleased.

Then a member asks how to pay a fee. Nobody built it. The time went into a dark background that no one had asked for.

## What to link

- **Requirement:** what someone asked for. "Members can renew a loan online."
- **Story:** what will be built. It is for at least one requirement.
- **Test:** what will be checked. It checks a story.

Some requirements have no story, such as "Pages load in two seconds". Link the test directly to the requirement.

## How to read the gaps

- **No story or test:** something was asked for, and nobody is building it. Plan it, or agree to leave it out.
- **No requirement:** something is being built, and nobody asked for it. Find out who wants it, write down the requirement, or stop.
- **No test:** it is being built, and nobody has said how to tell that it works.

Don't add a link just to make a gap go away. A gap is a question for someone, and the matrix tells you which one to ask.

## Leaving something out on purpose

A requirement can wait. Write why under "Left out because", such as "Moved to release 2, agreed on May 4". It stays in the matrix, so nobody has to ask about it twice.

## When a matrix is ready

Every requirement is covered or left out for a reason, every story has a requirement and a test, and every test checks something. "Ready" means nothing is missing from the lists. It doesn't mean the tests have passed.

## Moving your work

To move matrices to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the matrices already there.

To send matrices to someone who uses the tool, use "Download CSV". It holds all your matrices. To send only one, use "Copy as Markdown". They choose "Import matrices", which adds what you sent to what they have.

Excel changes some text when it opens a CSV file. For example, "007" becomes 7. The tool protects references like 1.10 and DEC-1 with an apostrophe in front, and import takes it off again. Leave the apostrophe there.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
