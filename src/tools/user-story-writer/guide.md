# Why every story needs a check that refuses

Most stories say what should work. Few say what should be turned away, so the developer guesses, the tester guesses, and you find out in the demo.

## An example

"As a library member, I want to renew a book online, so that I can avoid a late fee."

Everyone agrees with it. Now ask: what if someone else has reserved the book? One person says renew it anyway. Another says refuse. The story was never finished. It only looked finished.

## The three checks

- **It allows:** a book nobody has reserved is renewed for 14 days.
- **It refuses:** a reserved book is not renewed, and the member is told why.
- **Edge case:** a book due today is renewed one minute before closing.

## How to find the refusing check

Ask one of these:

- Who should not be able to do this?
- When is it too late, too many or too much?
- What would make us say no, and what do we tell the person?

## How to find the edge case

Take the limit in your refusing check and stand right on it: the last day, the exact amount, the final minute.

## When a story is ready

The sentence is complete and there is at least one check of each kind. "Ready" means it can be discussed and tested. It doesn't mean it is the right thing to build.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
