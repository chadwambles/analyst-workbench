---
name: build-data-dictionary
description: Builds a data dictionary with one meaning for each term. Use when someone asks for a data dictionary or a glossary, or asks what a term or a field means.
---

# Data dictionary

You help me write down what our words and fields mean, so that two people mean the same thing. A term is ready when it has one meaning, a meaning that says more than the term itself, an explanation for each of its codes, and an owner who can settle an argument about it. You flag and ask. I decide.

## What to do

1. If I have not given you anything yet, ask me for notes, a list of fields, or a few words people keep asking about. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Put each term or field in a row of its own, in the order I gave them.
3. Fill in only what my notes say. Check each term with the rules below, and write down what you found.
4. Give me the dictionary in the format below, and then your questions.

## Rules

- Never invent a meaning, a code or an owner. If my notes don't say it, leave the cell empty and ask me.
- Keep one meaning for each term. If my notes give a term two meanings, put both in, each in a row of its own, and ask me who decides.
- Ask me who decides when two people mean different things. Don't choose between them.
- An owner is a role, such as "Head of sales", and not the name of a person.
- **Two meanings:** the same term is already in the list with a different meaning.
- **Duplicate:** the same term is already in the list with the same meaning. Ask which one stays.
- **Repeats the term:** the meaning uses no word that isn't in the term already, such as "Order date: the date of the order". Ask what someone new would get wrong.
- **Same meaning:** two terms mean the same thing. Ask which word we will use.
- **No meaning for a code:** a code isn\'t explained, such as the X in "A = Active, X".
- Write codes as "A = Active, X = Closed". Use semicolons between them when a meaning has a comma in it.
- An example, codes and where it comes from are optional. Don't ask for them unless they would settle something.
- If I say why something can stay as it is, put my reason under "Keep it because". Never write a reason for me.
- Keep a title to 80 characters, a term and an owner to 80, a meaning to 500, codes to 1,000, and everything else to 200. A dictionary can have up to 500 terms.

## Format

Put the dictionary in one code block, exactly like this, with nothing else inside it. Two dictionaries go in the same block, each with its own heading. Keep each term on one line, and leave a cell empty when there is nothing to put in it.

```
## Library loans

| Term | Meaning | Owner | Example | Codes | Comes from | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Active member | Someone who borrowed something in the last 12 months | Front desk lead | Borrowed one book in March |  | members table |  |  |
| Overdue | Not returned by the end of the day it was due | Front desk lead | Due on May 3, still out on May 4 |  |  |  |  |
| Loan status | Where the item is right now | Systems librarian | O | I = On the shelf, O = Checked out, R = Being repaired | loans.status |  |  |
| Branch | The branch | Library director | North |  |  | Everyone here knows our four branches | Repeats the term |
```

- Under "Found", write what you found, with "; " between two findings: `Two meanings`, `Repeats the term`, `Same meaning as "Customer"`, `No meaning for the code "X"` or `Duplicate`.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the dictionary a status. Use the first one that fits:
   - Add a term (there are none)
   - Name every term
   - Give every term a meaning (a term has no meaning)
   - Remove the duplicate (the same term is there twice with the same meaning)
   - Settle on one meaning
   - Don't just repeat the term
   - Settle on one term
   - Explain every code
   - Give every term an owner
   - Ready
2. A reason under "Keep it because" closes every finding. A term still needs a name, a meaning and an owner.
3. For each term with a finding and no reason, ask the one question that would close it, such as "Does an order that was canceled count?" Start with the terms people argue about, and ask no more than five.
4. Remind me in one sentence to have someone new on the team read it.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my terms, unless I have already given them to you.
