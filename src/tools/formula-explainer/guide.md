# The formula nobody dares to touch

Every team has one. It's 300 characters long, it's in column H, and the person who wrote it left in March.

Nobody knows what it does. So nobody changes it, and everybody copies it.

You can read it, though. You only have to start in the right place.

## Start in the middle

A spreadsheet works from the inside out. It finishes the innermost parentheses first, and hands that answer to what is around it.

So take =IFERROR(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),"not found"). It looks like it starts with IFERROR. It starts with VLOOKUP.

1. VLOOKUP looks for A2 in the price list, and brings back column 3.
2. IFERROR takes that answer. If it's an error, you see "not found".

Two steps. The long ones are the same, with more steps.

## No error doesn't mean no problem

An error is the friendly kind of wrong. You can see it. These don't show themselves:

- **A near match.** VLOOKUP without FALSE at the end takes a row that comes close when yours isn't there. You get a price. It's the price of something else.
- **A range that slides.** Copy =VLOOKUP(A2,F2:G50,2,FALSE) one row down, and the list starts at F3. The first product is gone, and nobody told you. Write $F$2:$G$50.
- **An empty cell.** To =IF(B2=0,"free","paid"), a row that nobody filled in is free.

## The trouble with IFERROR

People add IFERROR to hide #N/A. It hides everything else too: a misspelled name, a deleted column, a number that is really text.

Take it off for a minute and look at what's behind it. If only #N/A was in the way, use IFNA.

## A habit that helps

Before you trust a formula you didn't write:

1. Read it from the inside out, one step at a time.
2. Pick one row where you know the answer, and check it by hand.
3. Then pick a strange row: an empty one, or one that isn't in the list.

This tool does the first for you. It can't do the other two, because it never sees your cells. When it finds nothing, that only means none of its 11 traps is in there.

## Keeping your work

- **"Copy as Markdown"** gives you the formula with every step and your reasons, to keep or to import again.
- **"Download CSV"** gives you every formula, for a spreadsheet, with a row for each reason.

To move formulas to another computer, use "Download backup", then "Restore backup" on the other one. It keeps everything exactly as it is, and it replaces the formulas already there.

To add formulas to what is already there, use "Import formulas". It takes the file from "Download CSV" or the text from "Copy as Markdown".

In the CSV, each formula has an apostrophe in front, so your spreadsheet shows it and doesn't run it. Leave the apostrophe there. Import takes it off again.

If you use an AI agent, what you paste into the chat leaves your device. Take out names and private details first. A formula can have the name of a file, a person or a customer in it.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

- [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Claude Code](https://code.claude.com/docs/en/skills)
- [OpenAI Codex](https://learn.chatgpt.com/docs/build-skills)
- [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)
