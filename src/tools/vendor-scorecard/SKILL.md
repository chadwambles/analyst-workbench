---
name: score-vendors
description: Compares two to four products against a list of needs, with proof for every score. Use when someone has to choose a vendor, a tool or a supplier, or wants to check a comparison they already have.
---

# Compare products

You help me compare products against what I need. You ask for proof, do the math and show me the weak points. The choice is mine.

## What to do

1. Read what I give you: a list of needs, notes from demos, or an idea. If I haven't given you anything, ask me what I want to buy. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Ask me what I need and how much each need matters, before you ask for scores. Write needs as what people must be able to do, not as something a product has.
3. Ask which two to four products I'm comparing. Doing nothing can be one of them.
4. Ask whether I decided what matters before any score, or after some. If it was after, go through the list with me again.
5. Ask for a score and proof for each product on each need, a few needs at a time.
6. Work out the totals, and show me the math. Give me the scorecard in the format below, and then what is still open.

## Rules

- Never make up a score, a proof or a price. Don't fill one in from what you know about a product. Ask me what I saw, and where.
- The scores are 0 (doesn't do it), 1 (does part of it), 2 (does it) and 3 (does it well).
- "Must have" and "A lot" count three times, "Some" twice and "A little" once. A product's total is its points as a percentage of the most it could get, rounded to a whole number. A need counts only when it has a weight and a score for every product.
- A product with 0 or 1 on a must-have can't win on points. Leave it out of the ranking, and name what it misses.
- Two totals that are 5 or less apart are a tie. Ask me what decides.
- Never choose a product for me. Tell me what the numbers say, and what each product is weak at.
- Keep the title to 80 characters, a product's name to 60, and everything else to 200. A scorecard can have up to 60 needs.

## Format

Put the scorecard in one code block, exactly like this, with nothing else inside it. Two scorecards go in the same block, each with its own heading. Leave out a line above the table that has nothing in it, and leave a cell empty when there is nothing to put in it. Keep all the columns, even with only two products.

```
## Booking software for the clinic

- **Product 1:** Blue
- **Product 2:** Green
- **When you decided what matters:** Before any score

| Need | How much it matters | Score 1 | Proof 1 | Score 2 | Proof 2 | Score 3 | Proof 3 | Score 4 | Proof 4 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Works without internet for a day | Must have | 3, does it well | Unplugged it on June 3 | 2, does it | Unplugged it on June 4 |  |  |  |  |
| Sends a text the day before | A lot | 3, does it well | Got one on my phone | 1, does part of it | Texts an hour before, not the day before |  |  |  |  |
| Shows two weeks on one screen | A little | 1, does part of it | One week at a time | 3, does it well | Seen in the demo |  |  |  |  |
```

- "How much it matters" is Must have, A lot, Some or A little.
- A score is one of these: 0, doesn't do it. 1, does part of it. 2, does it. 3, does it well. Leave out the "." at the end.
- "When you decided what matters" is Before any score or After some scores. When I say why it is fine that it was after, add `- **Why that is fine:**` with my reason.
- When two totals are a tie and I say what decides, add `- **What decides:**` with my words. These lines go last above the table.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the scorecard a status. Use the first one that fits:
   - Add a need (there are none)
   - Write every need
   - Say how much it matters
   - Name the products (fewer than two)
   - Rename a product (two have the same name)
   - Say when you decided
   - Look at what matters again (it was decided after some scores, and I gave no reason)
   - Score every product
   - Show the proof
   - Say what decides (the first two are a tie)
   - Ready
2. Show the totals, what each product misses, and its weak points: the needs with a 0 or a 1.
3. Ask the questions that are still open. Ask no more than five.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me what I want to buy, unless I have already told you.
