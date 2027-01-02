# Spec: AI cost estimator

Tool id: `ai-cost`
Status: approved

## Purpose

Works out what an AI feature or tool costs in a month, as low, likely and high. The tool's point of view: it knows no price. The visitor types the prices, with where they were found and on which day.

## What the visitor can do

1. Create, rename, duplicate and delete estimates.
2. Say how many people use it, how often, and how long the texts are.
3. Type the prices for tokens, or for each person and month.
4. See the cost per month and per use, as low, likely and high, with every sum.
5. See which guess matters most, and what happens when twice as many people come.
6. Count the time that somebody needs to check the answers.
7. See at a glance what each estimate is still missing.
8. Export one estimate or all of them.
9. Import estimates from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:ai-cost:v1`.

```
{
  "estimates": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "what": "string, up to 400 characters",
      "pay": "empty, tokens or person",
      "unit": "words or tokens",
      "several": "empty, no or yes",
      "currency": "string, up to 3 characters",
      "priceIn": "string, up to 13 characters",
      "priceOut": "string, up to 13 characters",
      "priceCached": "string, up to 13 characters",
      "priceWrite": "string, up to 13 characters",
      "pricePerson": "string, up to 13 characters",
      "source": "string, up to 300 characters",
      "day": "date or empty",
      "hour": "string, up to 13 characters",
      "checked": "string, up to 5 characters",
      "amounts": [
        {
          "id": "string, unique within the estimate",
          "what": "one of the guesses in R7",
          "low": "string, up to 13 characters",
          "likely": "string, up to 13 characters",
          "high": "string, up to 13 characters",
          "from": "string, up to 200 characters"
        }
      ],
      "keep": "string, up to 200 characters",
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

An estimate has one row for each of the 11 guesses.

**Saved:** everything that the visitor fills in, as in the list above. Nothing else. "from" is where a guess comes from, and "keep" the reason why a price of more than 90 days is fine.

**Never saved:** the results and the sums. They are worked out each time.

## Rules

### R1. Status of an estimate

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | "How do you pay?" has no answer | "Say how you pay" |
| 2 | A guess that counts has no likely number, or a text that is no number, or you pay for tokens and "Does one use have several steps?" has no answer | "Fill in the guesses" |
| 3 | A low number is higher than the likely one, or the likely one higher than the high one | "Check low and high" |
| 4 | A price that counts is empty or no number, the price from the cache is higher than going in or than writing to the cache, or there is no currency | "Type the prices" |
| 5 | There is no source or no day | "Say where the price is from" |
| 6 | The day is more than 90 days ago, and there is no reason | "Look the price up again" |
| 7 | "Minutes to check one answer" has no number, or it is over 0 and "Cost of an hour" or "Answers that somebody checks" is empty | "Count the time to check" |
| 8 | Otherwise | "Worked out" |

Text that is only spaces counts as empty.

When low or high is empty, the likely number counts for it. A zero is a number.

### R2. Title

New estimates are added at the top of the list, titled "Untitled estimate". A title can't be empty: clearing it gives "Untitled estimate" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Worked out" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Say how you pay | Do you pay for what goes in and out, or for each person and month? | Go to "How do you pay?" |
| Fill in the guesses | How many people will use it? A guess is fine. | Go to "People" |
| Check low and high | For "People", low is higher than likely. | Go to "People" |
| Type the prices | What does a million tokens that go in cost? Look at the price page of the maker. | Go to "Going in" |
| Say where the price is from | Where did you find this price, and when? | Go to "Found at", or to "On" when only the day is missing |
| Look the price up again | This price is from 2 January, 104 days ago. Is it still the same? | Go to "Found at" |
| Count the time to check | How many minutes does somebody need to check one answer? If nobody does, type 0. | Go to "Minutes to check one answer" |
|  | What does an hour of the person who checks cost? | Go to "Cost of an hour" |

### R4. Counts

The bottom bar shows, for the open estimate: the likely cost in a month with its currency with the time to check ("USD 412 a month, likely, with the time to check", or "and nobody checks" when that is 0), and the range ("USD 137 to 2,472"). From a billion on it is short: "USD 1.235 trillion", and from a million billion on only "more than a million billion". Before everything is there, it says how many numbers are missing ("3 to fill in").

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The guesses

Each has "Low", "Likely" and "High", and "Where it comes from", which can be empty.

| Guess | Unit | Counts when |
| --- | --- | --- |
| People | who use the AI, in a month. When you pay for each person: who have an account | Always |
| Uses | for each person in a month: 30 a day for 20 days is 600 | You pay for tokens, or the minutes to check are over 0 |
| Goes in | words or tokens for each use: the question and the material. With steps: the first question and the material, which go along with every step | You pay for tokens |
| Comes out | words or tokens for each use, or each step, with what the model thinks | You pay for tokens |
| Instructions | words or tokens that are sent each time, with the descriptions of tools | You pay for tokens |
| Tokens for 100 words | a new estimate has 130, 150 and 200 | You pay for tokens, and "Words" is chosen |
| From the cache | percent of everything that goes in, in all steps together | You pay for tokens |
| Tried again | percent of the uses that are done once more | You pay for tokens |
| Steps | for each use | You pay for tokens, and one use has several steps |
| Added with each step | words or tokens: each next question, or what a tool gives back | You pay for tokens, and one use has several steps |
| Minutes to check one answer | of somebody's time | Always |

- "Does one use have several steps?" has "No, one question and one answer" and "Yes, a conversation or an agent".
- A number can have commas between groups of three and digits after the point. Percentages are from 0 to 100. Steps are whole numbers from 1 on, and nothing is negative.
- Under "Comes out": "Many models think before they answer. You pay for that as what comes out, also when you don't see it, and it can be many times longer than the answer. Don't know if yours does? Type the length of the answer, and ask the supplier. With the count of a real try, choose "Tokens" under "Counted in"."
- Under "Tokens for 100 words": "A token is a piece of a word. This is a guess for plain English. Other languages take more, often half as much again, and some many times more. For Chinese, Japanese or Thai, or for code and tables, choose "Tokens" and use the counter of the supplier."
- Under "From the cache": "The share that the supplier reads from its cache. Don't know? Type 0. Short texts aren't kept, and what is kept is often gone after some minutes. The bill or the usage page shows the real share."
- Under "Tried again": "For when an answer failed, or wasn't good enough. Don't know? Type 0."
- Under "Steps": "For a conversation: how many questions one person asks in a row. If a few uses take many more steps, put that in "High"."
- "Answers that somebody checks", in percent, and "Cost of an hour" stand under the table, and have no low and high. A new estimate has 100 percent. An import without it leaves it empty, and it is asked for.

### R8. The prices

"How do you pay?" has "For what goes in and out" and "For each person and month".

- **For tokens:** going in, coming out, read from a cache and written to a cache, each for a million tokens. The two for a cache show when "From the cache" is over 0. An empty price for writing to the cache means that it costs the same as going in. The page says that everything that isn't read from the cache counts at this price, so the cost can come out too high.
- Under the prices: "Can it wait a day? Many suppliers have a lower price for that. Type that price here."
- **For each person:** the price for one person in a month. Under it: "Count everybody who has an account, also those who don't use it. Some plans have a smallest number of accounts, or bill the use on top. For that, make a second estimate."
- "Currency" is a code of three letters, such as USD. "Found at" is an address or the name of a contract, shown as text. "On" is the day.
- **The tool knows no price, no model and no maker**, and suggests none. An empty price is never a zero.
- After 90 days it asks to look again, with the day. A reason closes it, such as a contract with a fixed price.

### R9. How it is worked out

For one use without steps, with F for the instructions, I for what goes in, O for what comes out and c for the share from the cache:

- tokens in = F + I, tokens out = O
- cost of one use = ( in × (1 - c) × N + in × c × price from the cache + O × price out ) ÷ 1,000,000
- N is the price for writing to the cache when one is typed and any of the three shares is over 0. Otherwise it is the price in. So what isn't read from the cache counts as written to it, which is exact or a little high.

**With several steps, each one sends everything before it again.** With s steps, and R for what is added after each step:

- tokens in = s × (F + I) + (O + R) × s × (s - 1) ÷ 2
- tokens out = s × O
- With F = 800, I = 400, O = 300 and R = 600 that is 1,200 tokens in for 1 step, 3,300 for 2, 6,300 for 3 and 52,500 for 10.
- The page says: "More steps cost more than the same number of single uses, because earlier text is sent again. Here 10 steps cost 2.7 times as much as 10 single uses." The number is the one of this estimate, and the line stays away under 1.1.
- The most that can come from the cache, when what goes in is new each time, is ( in - I - (s - 1) × (O + R) ) ÷ in. When the share is higher, a remark says so: "With these numbers, about 84 percent is the most that can come from the cache, if what goes in is new each time." It doesn't change the status.

**Low is cheap and high is dear.** Each of low, likely and high uses its own column, apart from the share from the cache: the low cost uses the highest share, and the high cost the lowest.

- **Tried again** makes each use (1 + share) as many.
- **In a month:** people × uses × the cost of one use. For each person: people × the price.
- **The time to check:** people × uses × share that is checked × minutes ÷ 60 × what an hour costs. It is shown next to the cost of the AI, and in the total, and never hidden in it.
- Nothing is rounded before the end. Amounts show two digits after the point. Under 0.01 they show their first two digits that aren't zero, such as 0.000055.
- **"What isn't in it"** is a folded list: storing a cache by the hour, pictures, sound and video, fees for a search or a tool, a higher price for very long texts, a fixed region or speed, a second AI that checks the first, your own tests, searching and hosting, use by people you didn't plan for, discounts, taxes and what it costs to build.

### R10. What is shown

Nothing is shown while something of the first four lines of R1 is missing, or the time to check can't be worked out. A cost without its largest part would be read as the whole.

- **The cost** for low, likely and high: one use, a month, a month with the time to check, and a year as 12 months.
- **"How this was worked out"** is a folded part with each sum and its numbers, so it can be done again with a calculator.
- **Which guess matters most:** each guess goes from its low to its high while the others stay at likely. They are listed from the largest difference down: "Steps: between USD 90 and USD 1,450 a month." Under it: "Find out more about the first one. These aren't in this list, because their low and high are the same or make no difference: Steps.", with their names.
- **Few ranges:** when fewer than half of the guesses that aren't 0 have a low and a high: "Only 1 of your 9 guesses has a low and a high. The others count as exact, so the real cost can be much further from likely than this shows."
- **Twice as many people:** the cost of a month with double the people, with the same uses.
- A line under the range says: "Low has every guess at its cheapest, and high every guess at its dearest. A month can still fall outside, when a guess is wrong."
- Always: "These are written rules, not AI. Nothing here is sent anywhere. It is an estimate, and not an offer. Set a limit at your supplier, and check that it stops the use and doesn't only send a message."

### R11. Against the other tools

The guide says that this gives one amount for the business case, which compares the idea with doing nothing. Nothing is passed on by itself.

### R12. Sample estimates

- A "See it with sample estimates" button on the empty state opens `/tools/ai-cost/sample`: the same tool with 8 invented estimates, some finished and some with something missing. Every status is there.
- A line at the top of that page says "These are sample estimates. Change anything you like. Your own estimates are kept separately.", with a "Go to your own estimates" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's estimates.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample estimates" puts them all back.

## Import

### R13. Import

- An "Import estimates" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces an estimate already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each estimate found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 estimates" (the real number).
- CSV: column names may be in any order and any letter case. Required column: estimate. Ignored, because the tool works them out: the four costs and missing.
- Rows with the same "estimate number" belong together. Without that column, neighboring rows with the same title become one estimate.
- Each row is a guess. The prices and the other fields can't differ from row to row.
- A number with a decimal comma, such as 0,15, is named in the preview, and nothing is guessed.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new estimate. Code block marks around the text are ignored. Text that is not part of an estimate is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That estimate is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported estimates get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported estimate is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R14. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to work out what an AI costs in a month the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for an estimate of what AI will cost." | Downloads `estimate-ai-cost.zip` |

- Both come from one file, `src/tools/ai-cost/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `estimate-ai-cost/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open estimate | The layout below |
| Download CSV | All estimates | `ai-costs.csv`. One row for each guess, and one for an estimate without any. Columns: estimate, what it is for, how you pay, words or tokens, several steps, currency, price in, price out, price from the cache, price to write to the cache, price for each person, found at, on, why the price is fine, cost of an hour, answers that are checked, guess, low, likely, high, where it comes from, cost of one use, cost of the AI in a month, cost of the time to check, cost of a month, missing, estimate number |
| Download backup | All estimates | The saved JSON, as a file |
| Restore backup | All estimates | Reads a backup file. Asks before replacing existing work |

```
## Returns helper

- **What it is for:** Answers about returns in the web store
- **How you pay:** For what goes in and out
- **Counted in:** Tokens
- **Several steps:** No
- **Currency:** USD
- **Price in:** 3.10
- **Price out:** 12.40
- **Price from the cache:** 0.31
- **Price to write to the cache:** 3.90
- **Found at:** The price page of our supplier
- **On:** 2027-01-02
- **Cost of an hour:** 40
- **Answers that are checked:** 10

| Guess | Low | Likely | High | Where it comes from |
| --- | --- | --- | --- | --- |
| People | 500 | 1,000 | 3,000 | Visitors of the returns page |
| Uses | 1 | 1.5 | 3 | |
| Goes in | 500 | 500 | 500 | Counted in 20 real questions |
| Comes out | 500 | 500 | 500 | |
| Instructions | 1,500 | 1,500 | 1,500 | |
| From the cache | 0 | 0 | 0 | |
| Tried again | 0 | 0 | 0 | |
| Minutes to check one answer | 4 | 4 | 4 | |

Cost of the AI in a month, likely: USD 18.60
Time to check, likely: USD 400.00
Together: USD 418.60
A month, from low to high: USD 139.53 to USD 2,511.60
A year, likely: USD 5,023.20
A year, from low to high: USD 1,674.40 to USD 30,139.20
```

The results are in the Markdown and the CSV, and import leaves them out, because the tool works them out. An unfinished estimate exports too.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your estimates" with a New estimate button, and the editor.

- **Empty state:** "What will the AI cost?", then "Type your guesses and the prices that you found. You get the cost of a month as low, likely and high, with every sum. The tool knows no prices. These are written rules, not AI. Nothing here is sent anywhere.", with "Start your first estimate", "See it with sample estimates", "Import estimates" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate estimate" and "Delete estimate" beside it, then "What it is", "Your guesses", "The prices", "What it costs", "Which guess matters most", "How this was worked out", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening an estimate shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the estimate open, and a new visit starts at the list.
- **Words that find it:** "how much does AI cost", "token cost", "AI budget", "API cost calculator", "cost of a chatbot", "words to tokens".

## Acceptance criteria

### Estimates (step 88.4)

- **AC-1 (allows)** Given no estimates, when I choose "Start your first estimate", then a new estimate called "Untitled estimate" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given an estimate, when I choose "New estimate", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given an estimate, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given an estimate, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled estimate" again.

### The sums (step 88.1)

- **AC-6 (refuses)** Given the examples that `ai-checker` worked out by hand, at least 40, then every result for a month is the same to the cent, and for one use to eight digits after the point.
- **AC-7 (allows)** Given one step, then it costs the same as without steps. Given 10 steps, then the tokens that go in are those of R9.
- **AC-8 (edge)** Given 0 people, a share of 100 percent from the cache, or a price of 0, then the result is a number.
- **AC-9 (refuses)** Given random numbers with low up to likely up to high, also with a cache, then the low cost is never above the likely one, and that never above the high one.

### The prices (step 88.2)

- **AC-10 (refuses)** Given an empty price, then there is no result, and no price, model or maker is named or suggested anywhere on the page.
- **AC-11 (refuses)** Given a price of 91 days ago, then it asks to look again, and a reason closes it. Given one of 90 days, then it doesn't.

### What is shown (step 88.3)

- **AC-12 (allows)** Given three guesses with different ranges, then the one that changes the cost most is on top.
- **AC-13 (allows)** Given "How this was worked out", then doing its sums by hand gives the result above it.
- **AC-14 (allows)** Given minutes to check, then that cost stands apart from the cost of the AI, and is in the total.
- **AC-15 (allows)** Given twice as many people, then the page shows that month too.

### Status (step 88.4)

- **AC-16 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-17 (allows)** Given everything that is needed, then the status is "Worked out" and no callout shows.

### Saving (step 88.4)

- **AC-18 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same estimate is open.
- **AC-19 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-20 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-21 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 88.5)

- **AC-22 (allows)** Given an estimate, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-23 (allows)** Given estimates with and without rows, when I download CSV, then it has the columns in the listed order, and one row for an estimate without any.
- **AC-24 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-25 (refuses)** Given existing estimates, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-26 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 88.5)

- **AC-27 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two estimates with the same title.
- **AC-28 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that estimate, and adding it gives the same work.
- **AC-29 (refuses)** Given I have two estimates, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-30 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-31 (refuses)** Given a CSV with no "estimate" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-32 (edge)** Given a file with one good estimate and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-33 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-34 (refuses)** Given a CSV with text after the last column, then that estimate is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-35 (refuses)** Given pasted text with a note after the estimate, when I preview it, then the note is named and is not in any field.
- **AC-36 (refuses)** Given I have just imported three estimates and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 88.5)

- **AC-37 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-38 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-39 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one estimate with nothing missing, with no errors.
- **AC-40 (refuses)** Given `SKILL.md`, then it says never to name a price from memory, to ask for the price with its source and its day, to count every step of a conversation or an agent, to count thinking as what comes out, and to add the time that somebody needs to check.
- **AC-41 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-42 (allows)** Given the row is open, when I choose "Download skill", then I get `estimate-ai-cost.zip`, which holds only `estimate-ai-cost/SKILL.md`, with a name and a description that agents accept.

### Use (step 88.4)

- **AC-43 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-44 (allows)** Given only a keyboard, then I can make an estimate, copy it, delete it and bring it back.
- **AC-45 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open an estimate, then the page does not scroll sideways.
- **AC-46 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample estimates (step 88.5)

- **AC-47 (allows)** Given no estimates, when I choose "See it with sample estimates", then the tool opens with 8 sample estimates, and every status is there.
- **AC-48 (refuses)** Given I have estimates of my own, when I change or delete a sample, then my own estimates are unchanged, and "Go to your own estimates" shows them.

## Out of scope

- Sending estimates to another tool, or importing another tool's files
- Any AI on the site
- Prices, and which AI is cheapest
- Counting the tokens of a text
- What it costs to build or to train
- What it earns. That is the business case
- Taxes and discounts

## Decisions

Chosen as the simplest option that fits the notes, and the one that saves the least. Waiting for the product owner.

| Question | Choice |
| --- | --- |
| How many tokens are 100 words? | A new estimate has 130, 150 and 200, which the visitor can change. The makers' own pages give 125 to 180 for English, and 150 is our choice between them |
| After how many days is a price old? | 90, from your notes. It is a choice |
| Does writing to a cache have a price of its own? | Yes, and it can stay empty |
| Is the time to check in the total? | Yes, and it is shown apart too |
| What are low and high? | Every guess low, and every guess high. The simplest to check by hand |
