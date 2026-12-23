# Why every limit needs a test on each side

Most people test a value that should work and one that clearly shouldn't. The mistakes hide in between, right where the answer changes.

## An example

"Members can borrow up to 5 books." Someone tests 3 books, and it works. They test 50, and it is refused. The rule looks proven.

Then a member brings a fifth book to the desk and is turned away. The code said "fewer than 5" where the rule meant "5 or fewer". Nobody had tested 5.

## The three kinds of case

- **Positive:** a member with no books on loan borrows 3.
- **Negative:** a member whose card has expired is refused. The reason has nothing to do with the limit.
- **Boundary:** the fifth book is accepted, and the sixth is refused.

## How to find the boundary

Take the last value that is accepted and the first one that is refused. They sit one smallest step apart: 1 book, 0.01 in money, 1 minute.

If the rule has a lowest and a highest value, do this at both ends. Fill in the limit in the tool, and it works out the values for you.

A rule without a number has a boundary too. For "Only managers can approve refunds", try someone whose manager role ended a minute ago.

## Say what happens instead

The tool leaves the expected result of a refusal empty, because only you can answer it. "It fails" is not an answer. Say what the person sees and what stays the same.

## When a test set is ready

The rule is filled in, every case is finished, and there is at least one of each kind. "Ready" means someone else could run it. It doesn't mean the rule is the right one.

## Moving your work

To move test sets to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the test sets already there.

A CSV is for working in Excel, but Excel changes some values as it opens one. "007" becomes 7, and "1/2" becomes a date. Before you save, type those cells again with an apostrophe in front, such as '007. Then choose "CSV UTF-8" so that every letter survives.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
