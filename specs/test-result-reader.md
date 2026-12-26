# Spec: Test result reader

Tool id: `test-result-reader`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Reads the result of an A/B test. The visitor types how many people were in each group and how many of them did something, and gets the difference, the range it is likely in, and what they can and can't say. The tool's point of view: a test never settles something for good, a difference without its range says little, and how the test was run matters as much as the numbers.

## What the visitor can do

1. Create, rename, duplicate and delete test results.
2. Type the counts of two groups, for up to 20 numbers.
3. See the difference in points, with a 95 percent range.
4. Read in plain words what the result says, and what it doesn't.
5. See when the groups are not the size they should be, when the test ended early, when there are too few people, and when the winner was picked from many numbers.
6. Keep a result that was flagged, with a reason.
7. Copy the result for a report.
8. See at a glance which test results are ready and what each unready one is missing.
9. Export one test result or all of them.
10. Import test results from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:test-result-reader:v1`.

```
{
  "results": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "changed": "string, up to 200 characters",
      "old": "string, up to 13 characters",
      "new": "string, up to 13 characters",
      "split": "string, up to 5 characters. A new one has 50",
      "planned": "string, up to 13 characters",
      "matters": "string, up to 6 characters",
      "looked": "empty, no, looked, stopped or unknown",
      "picked": "empty, before or after",
      "whySize": "string, up to 200 characters",
      "whyFew": "string, up to 200 characters",
      "whyEnd": "string, up to 200 characters",
      "whyPicked": "string, up to 200 characters",
      "numbers": [
        {
          "id": "string, unique within the test result",
          "what": "string, up to 100 characters",
          "oldCount": "string, up to 13 characters",
          "newCount": "string, up to 13 characters",
          "good": "more or fewer",
          "main": "yes or no"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A test result holds up to 20 numbers.

## Rules

### R1. Status of a test result

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | Nothing under "What you changed" | "Say what you changed" |
| 2 | "People with the old version" or "People with the new version" is not a whole number from 1 to 1,000,000,000 | "Fill in the number of people" |
| 3 | "Planned for the new version" is not a number from 1 to 99 | "Check the planned split" |
| 4 | There are no numbers | "Add what people did" |
| 5 | A number has nothing under "What people did" | "Name every number" |
| 6 | A count is not a whole number from 0 to the number of people with that version | "Fill in the counts" |
| 7 | "Smallest difference that matters" has something in it that is not a number from 0.01 to 100 | "Check the smallest difference" |
| 8 | There are two numbers or more, and not exactly one is the main one | "Pick the main number" |
| 9 | "People you planned" is not a whole number from 0 to 1,000,000,000 | "Say how many people you planned" |
| 10 | Nothing is chosen under "Did anyone look before the end" | "Say if anyone looked early" |
| 11 | There are two numbers or more, and nothing is chosen under "When you picked the main number" | "Say when you picked the number" |
| 12 | The groups are not the size they should be (R11), and there is no reason under "Why the group sizes are fine" | "Check the group sizes" |
| 13 | The main number has too few people (R10), and there is no reason under "Why so few people is fine" | "Get more people" |
| 14 | The test ended early (R12), and there is no reason under "Why the end is fine" | "Look at how it ended" |
| 15 | There are two numbers or more, the main one was picked after seeing the results, and there is no reason under "Why picking it later is fine" | "Look at when you picked the number" |
| 16 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first number with the problem counts. With one number, that one is the main number, whatever is chosen.

### R2. Title

New test results are added at the top of the list, titled "Untitled test result". A title can't be empty: clearing it gives "Untitled test result" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the test result is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Say what you changed | What did people with the new version see that the others didn't? | Go to "What you changed" |
| Fill in the number of people | How many people were in the test with the old version? Use a whole number, such as 4,000. Count people, not visits. | Go to "People with the old version" |
|  | How many people were in the test with the new version? Use a whole number, such as 4,000. Count people, not visits. | Go to "People with the new version" |
| Check the planned split | What percent of people were supposed to get the new version? Use a number from 1 to 99. An even split is 50. | Go to "Planned for the new version" |
| Add what people did | What did you count? Start with the number that decides, such as "Paid for an order". | Add a number |
| Name every number | Number 2 has no name. What did people do? | Go to number 2 |
| Fill in the counts | How many of the 4,000 people with the old version did this: "Paid for an order"? Use a whole number, up to 4,000. | Go to number 2 |
|  | How many of the 4,000 people with the new version did this: "Paid for an order"? Use a whole number, up to 4,000. | Go to number 2 |
| Check the smallest difference | How many points does a difference have to be before it matters to you? Use a number from 0.01 to 100, such as 1, or leave it empty. From 10 to 12 percent is 2 points. | Go to "Smallest difference that matters" |
| Pick the main number | Which number decides? Choose "Yes" under "Main number" for one of them. | Go to number 1 |
|  | There are 3 main numbers. Only one can decide. Which one did you pick before the test? | Go to number 4 |
| Say how many people you planned | How many people did you plan to include, both versions together? Use a whole number. If nobody planned it, use 0. | Go to "People you planned" |
| Say if anyone looked early | Did anyone look at the results before the test ended? A test that is stopped at a good moment looks better than it is. | Go to "Did anyone look before the end" |
| Say when you picked the number | You counted 3 numbers. When did you pick "Paid for an order" as the main one? | Go to "When you picked the main number" |
| Check the group sizes | 4,000 people had the old version, and 3,600 had the new one. With your split it should be about 3,800 and 3,800. Chance alone rarely makes a gap that big, so something may have gone wrong. If you know why it's fine, say so under "Why the group sizes are fine". | Go to "Why the group sizes are fine" |
| Get more people | "Paid for an order" has fewer than 10 people who did it, or who didn't, with one of the versions. With so few, one or two more change a lot. Get more people, or say why this is enough under "Why so few people is fine". | Go to "Why so few people is fine" |
| Look at how it ended | Someone stopped the test because of what they saw. A good moment can be luck. Run it again, or say why this is fine under "Why the end is fine". | Go to "Why the end is fine" |
|  | Nobody planned how many people to include, so nobody can tell if the test ran long enough. Run it again with a plan, or say why this is fine under "Why the end is fine". | Go to "Why the end is fine" |
|  | You planned for 10,000 people, and there were 7,600. Let the test run to the end, or say why this is fine under "Why the end is fine". | Go to "Why the end is fine" |
| Look at when you picked the number | You picked "Paid for an order" after seeing the results. With 3 numbers, one can look good by luck. Test it again, or say why this is fine under "Why picking it later is fine". | Go to "Why picking it later is fine" |

### R4. Counts

The bottom bar shows, for the open test result: the number of numbers ("3 numbers"), the number of people in both groups together ("8,000 people"), and how many things about the test were flagged ("1 to look at"). One number is written as "1 number". The people are 0 while one of the two isn't good. Flagged are the group sizes, too few people for the main number, the end and the picking of statuses 12 to 15, each counted once, without the ones with a reason. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a test result

"The test" has:

| Field | What it is for |
|---|---|
| What you changed | What people with the new version saw |
| People with the old version | How many were in that group |
| People with the new version | How many were in that group |
| Planned for the new version | In percent. A new test result has 50 |
| Smallest difference that matters | Optional, in points. From 10 to 12 percent is 2 points |

"What people did" is a table with:

- "What people did", such as "Paid for an order".
- "Old version" and "New version": how many people did it. Each person counts once.
- "Better is": "More people" or "Fewer people". A new one has "More people".
- "Main number": "Yes" or "No". A new one has "No".

"How it went" has:

| Field | What it is for |
|---|---|
| People you planned | Both versions together, or 0 without a plan |
| Did anyone look before the end | "Nobody looked", "Someone looked, and we kept going", "We stopped because of what we saw" or "I don't know" |
| When you picked the main number | "Before the test" or "After seeing the results". Only needed with two numbers or more |

"If something was flagged" has four fields for a reason, all optional: "Why the group sizes are fine", "Why so few people is fine", "Why the end is fine" and "Why picking it later is fine".

A whole number can have commas between groups of three digits, such as 4,000. A percentage or a number of points can have two digits after the point. In a callout and in the result, a name is cut at 60 characters, with "..." behind it.

### R8. The difference and its range

For each number with a name and good counts:

- The share of each version: the count divided by the people of that version.
- The difference in points: the share of the new version minus the share of the old one.
- The 95 percent range of that difference, with the method of Newcombe (1998, method 10, "hybrid score", without a correction for continuity). It takes the 95 percent range of Wilson for each share, l to u, and joins them:

from = d - √( (p2 - l2)² + (u1 - p1)² )
to = d + √( (u2 - p2)² + (p1 - l1)² )

Here 1 is the old version, 2 is the new one, d is p2 - p1, and z in the ranges of Wilson is 1.959964.

It gives the published values:

| New version | Old version | From | To | Source |
|---|---|---|---|---|
| 56 of 70 | 48 of 80 | 0.0524 | 0.3339 | Newcombe 1998, and R, DescTools, BinomDiffCI with method "score" |
| 9 of 10 | 3 of 10 | 0.1705 | 0.8090 | The same |
| 5 of 56 | 0 of 29 | -0.0381 | 0.1926 | Newcombe 1998 |

The range is also the verdict, so the two never disagree:

- The whole range is above 0: up. The whole range is below 0: down. Otherwise: too close to call. A range that starts or ends at exactly 0 is too close to call.
- Up is better when "Better is" has "More people", and worse when it has "Fewer people". Down is the other way around.

### R9. Numbers on the page

- Shares, differences and ranges have one digit after the point, and no ".0" at the end: "12 percent", "0.5 points".
- When that would make 0 of a difference, a start or an end of the range, or a share that isn't 0, or 100 of a share that isn't 100, all five of that number get one more digit, up to six. The same goes for a start and an end that would look the same, and for an end of the range that would land on the other side of the smallest difference that matters. So a result never says "0" for something that isn't.
- Only 1 and -1 are "1 point". Everything else is "points".
- Whole numbers have commas: "4,000".

### R10. Too few people

A number has too few people when, with one of the two versions, fewer than 10 people did it or fewer than 10 didn't. It is a rule of thumb for this kind of sum. For the main number it is flagged. For the others it only shows in the table.

### R11. The size of the groups

The tool works out how many people should have been in each group: all people together, times the planned split. Then it compares that with what there was, with the usual chi-square test for one split:

x = (old - expected old)² ÷ expected old + (new - expected new)² ÷ expected new

When x is more than 10.828, the groups are not the size they should be. That happens by chance in 1 of 1,000 tests. In the callout and the result, the expected numbers are rounded to whole people.

### R12. How the test ended

The test ended early when the first of these is true:

1. "We stopped because of what we saw" is chosen.
2. "People you planned" is 0, so there was no plan.
3. There were fewer people than 95 percent of the plan.

"Someone looked, and we kept going" and "I don't know" are not flagged. They are named in the result.

### R13. What you can say

When "What you changed" has text and the main number can be worked out, "What you can say" has the result to send:

1. The title.
2. While something is flagged without a reason: "Don't decide on this yet. There is a problem with how the test was run. See "Keep in mind" below." Otherwise, while the status isn't "Ready": "This isn't finished yet. Something about the test still has to be filled in."
3. "What we changed:" and what was changed.
4. "Paid for an order: 480 of 4,000 people with the old version (12 percent), and 560 of 4,000 with the new version (14 percent)."
5. The verdict, one of these:
   - "The new version did better: up 2 points. The real difference is likely a rise of 0.5 to 3.5 points."
   - "The new version did worse: down 2 points. The real difference is likely a drop of 0.5 to 3.5 points."
   - "Too close to call: up 0.5 points. The real difference is likely between a drop of 1 point and a rise of 2 points." A side that is exactly 0 is "no change". Without any difference it starts with "Too close to call: no difference."
6. With a "Smallest difference that matters", one more sentence about it:
   - Better or worse, and the end of the range that is closest to 0 is at least that far from it: "Even at the low end, that is at least the 1 point that matters to you."
   - Better or worse, and the other end is less than that: "That is likely less than the 1 point that matters to you."
   - Better or worse, otherwise: "It could also be less than the 1 point that matters to you."
   - Too close to call, and both ends are less than that far from 0: "If there is a difference, it's likely less than the 1 point that matters to you."
   - Too close to call, otherwise: "A difference that matters to you is still possible. This test was too small to rule it out."
7. "You can say", with one point:
   - Better or worse: "In this test, a larger share of people did this with the new version: "Paid for an order". That is unlikely to be only luck." Or "a smaller share". When something about the test was flagged, also with a reason, it ends with "With how the test was run, that could still be luck."
   - Too close to call: "This test doesn't show which version is better."
8. "You can't say", with points. Each is in double quotes, because it is a sentence that isn't true:
   - Better or worse: "The difference is exactly 2 points." and "It will stay this way later, or with other people."
   - Too close to call: "Both versions perform the same." and, when there is any difference, "The new version is better, because it was ahead." Or "The new version is worse, because it was behind." Ahead means a difference on the good side.
   - With two numbers or more: "One of the other numbers shows a winner."
9. "Keep in mind", with a point for each of these that is true. A reason stands behind it, as its own sentence, starting with "Our reason:".
   - "The groups were not the size they should be: 4,000 and 3,600, instead of about 3,800 and 3,800."
   - "The counts are very small, so one or two people more or less change a lot."
   - "The test was stopped because of what someone saw.", "Nobody planned how many people to include." or "The test ended with 7,600 of the 10,000 planned people."
   - With over 5 percent more people than planned: "The test had 8,000 people, and 800 were planned. Going on until the numbers look good is also a way to be lucky."
   - "Someone looked at the results before the end, but the test kept going." or "Nobody knows if someone looked before the end."
   - "The main number was picked after seeing the results."
   - With two numbers or more: "We counted 3 numbers. Only the main one decides, and the others are ideas for the next test. Even without any real difference, there is a chance of up to about 14 percent that at least one of them looks better or worse." It is 100 × (1 - 0.95 to the power of the number of numbers), rounded to a whole percent.

"Copy result" copies it as Markdown. "Copy as plain text" copies it without marks. The word "proven" is never in it.

### R14. The numbers side by side

When a number can be worked out, "The numbers side by side" shows a table with a row for each one that can: "What people did", "Old version", "New version", "Difference", "Likely range" and "What it says".

- The versions are written as "12 percent (480)". The difference is "+2", "-2" or "0", and the range is "+0.5 to +3.5" or "-1 to +2", in points.
- "What it says" for the main number: "Better", "Worse" or "Too close to call".
- For another number: "Too few people" when it has too few (R10), then "Maybe better. Test it again.", "Maybe worse. Test it again." or "Too close to call".
- Under it: "Differences are in points: from 10 to 12 percent is 2 points. The range is a 95 percent range: if you ran the same test many times, about 95 out of 100 of those ranges would include the real difference."

### R15. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R16. Sample test results

- A "See it with sample test results" button on the empty state opens `/tools/test-result-reader/sample`: the same tool with 20 invented test results, some ready and some with something missing.
- A line at the top of that page says "These are sample test results. Change anything you like. Your own test results are kept separately.", with a "Go to your own test results" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's test results.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample test results" puts them all back.

## Import

### R17. Import

- An "Import test results" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a test result already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each test result found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 test results" (the real number).
- CSV: column names may be in any order and any letter case. Required column: test result. Ignored, because the tool works them out: old percent, new percent, difference, from, to, missing.
- Rows with the same "test result number" belong together. Without that column, neighboring rows with the same title become one test result.
- "better is" is More people or Fewer people in any letter case, or also more or fewer. An empty one is More people.
- "main number" is Yes or No. An empty one is No.
- "did anyone look before the end" has the words of the page, or also no, looked, stopped or unknown. "when you picked the main number" has the words of the page, or also before or after. Empty is not chosen yet.
- An empty "planned for the new version" is 50.
- A number that isn't good comes in as it is, and the status asks for it.
- The parts above and under the table are on each row of the test result in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new test result. Code block marks around the text are ignored. Text that is not part of a test result is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That test result is listed as not imported, with the part that is too long. So is one with more numbers than fit.
- Imported test results get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported test result is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R18. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to read a test result the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a test result." | Downloads `read-test-result.zip` |

- Both come from one file, `src/tools/test-result-reader/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `read-test-result/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open test result | The layout below |
| Download CSV | All test results | `test-results.csv`. One row for each number, and one for a test result without any. Columns: test result, what you changed, people with the old version, people with the new version, planned for the new version, smallest difference that matters, people you planned, did anyone look before the end, when you picked the main number, why the group sizes are fine, why so few people is fine, why the end is fine, why picking it later is fine, row, what people did, old version, new version, better is, main number, old percent, new percent, difference, from, to, missing, test result number |
| Download backup | All test results | The saved JSON, as a file |
| Restore backup | All test results | Reads a backup file. Asks before replacing existing work |

"old percent", "new percent", "difference", "from" and "to" have the numbers of R9, such as 12, 14, 2, 0.5 and 3.5, or -1 for a drop. They are empty while they can't be worked out. "missing" is the status of the test result, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy result" is for the readers.

```
## Pay button at the top

- **What you changed:** The pay button is at the top of the cart too
- **People with the old version:** 4,000
- **People with the new version:** 4,000
- **Planned for the new version:** 50
- **Smallest difference that matters:** 1
- **People you planned:** 8,000
- **Did anyone look before the end:** Nobody looked
- **When you picked the main number:** Before the test

| What people did | Old version | New version | Better is | Main number | Old percent | New percent | Difference | From | To |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Paid for an order | 480 | 560 | More people | Yes | 12 | 14 | 2 | 0.5 | 3.5 |
| Asked for help | 92 | 88 | Fewer people | No | 2.3 | 2.2 | -0.1 | -0.8 | 0.6 |
```

An unfinished test result exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No numbers yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your test results" with a New test result button, and the editor.

- **Empty state:** "What does the test really say?", then "Ran an A/B test? Type how many people saw each version, and how many did what you hoped for. The tool shows the difference, the range it is likely in, and what you can and can't say. It also checks how the test was run: the size of the groups, when it ended, and when you picked the number that decides.", with "Start your first test result", "See it with sample test results", "Import test results" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "The test" with its fields, "What people did" with "Add a number" and "Add several at once", "How it went" with its fields, "If something was flagged" with its fields, then "What you can say", then "The numbers side by side", then "Duplicate test result", "Delete test result" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a test result shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the test result open, and a new visit starts at the list.

## Acceptance criteria

### Test results

- **AC-1 (allows)** Given no test results, when I choose "Start your first test result", then a new test result called "Untitled test result" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a test result, when I choose "New test result", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a test result, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a test result, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled test result" again.
- **AC-6 (allows)** Given a test result, when I choose "Add a number", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a test result with three numbers, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a test result with 20 numbers, then no more can be added, and the tool says so.

### The test and the counts

- **AC-11 (refuses)** Given nothing under "What you changed", then the status is "Say what you changed". Given 0 or 4.5 people, then it is "Fill in the number of people", and the button goes to the field with the problem.
- **AC-12 (refuses)** Given a split of 0 or 100, then the status is "Check the planned split".
- **AC-13 (refuses)** Given more people who did it than there were, then the status is "Fill in the counts", and the callout names the most it can be.
- **AC-14 (allows)** Given 4,000 with a comma, then it is read as 4000.
- **AC-15 (refuses)** Given 0 or a word under "Smallest difference that matters", then the status is "Check the smallest difference". Given nothing, then it is fine.
- **AC-16 (refuses)** Given two numbers and none or both are the main one, then the status is "Pick the main number". Given one number, then nothing is asked.

### The difference

- **AC-17 (allows)** Given 480 of 4,000 and 560 of 4,000, then the result says up 2 points, and a rise of 0.5 to 3.5 points.
- **AC-18 (allows)** Given 48 of 80 and 56 of 70, then the table shows +20 and a range of +5.2 to +33.4.
- **AC-19 (allows)** Given the same counts with "Fewer people", then the result says that the new version did worse.
- **AC-20 (edge)** Given a range that holds 0, then the result says "Too close to call", and never that both do the same.
- **AC-21 (edge)** Given a difference of 0.02 points, then it shows as 0.02 and not as 0.
- **AC-22 (allows)** Given a smallest difference that matters, then the result says how the range compares with it.
- **AC-23 (refuses)** Given any result, then the word "proven" is not in it.

### How the test was run

- **AC-24 (refuses)** Given 4,000 and 3,600 people with a split of 50, then the status is "Check the group sizes", and a reason closes it. The result still says so, with the reason.
- **AC-25 (edge)** Given 5,164 and 4,836 people with a split of 50, then the sizes are fine. Given 5,165 and 4,835, then they are not.
- **AC-26 (refuses)** Given 9 people who did it with one version, then the status is "Get more people", and a reason closes it. Given 10, then it is fine.
- **AC-27 (refuses)** Given nothing under "People you planned", then the status is "Say how many people you planned". Given 0, then it is "Look at how it ended" once the rest is filled in.
- **AC-28 (refuses)** Given fewer people than 95 percent of the plan, or "We stopped because of what we saw", then the status is "Look at how it ended", and a reason closes it.
- **AC-29 (allows)** Given "Someone looked, and we kept going", then the status goes on, and the result says it.
- **AC-30 (refuses)** Given two numbers and nothing chosen under "When you picked the main number", then the status is "Say when you picked the number". Given "After seeing the results", then it is "Look at when you picked the number", and a reason closes it.
- **AC-31 (refuses)** Given something flagged without a reason, then the result starts with "Don't decide on this yet."

### What you can say

- **AC-32 (allows)** Given a result, when I choose "Copy result", then the clipboard holds it as Markdown, and "Copy as plain text" gives it without marks.
- **AC-33 (allows)** Given three numbers, then the table has a row for each, and another number that looks good says "Maybe better. Test it again."
- **AC-34 (allows)** Given three numbers, then the result names the chance of about 14 percent.
- **AC-35 (allows)** Given everything is filled in and nothing is flagged, then the status is "Ready", no callout shows, and the bottom bar shows "0 to look at".

### Saving

- **AC-36 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same test result is open.
- **AC-37 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-38 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-39 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-40 (allows)** Given a Ready test result, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-41 (allows)** Given test results with and without numbers, when I download CSV, then it has the columns in the listed order, one row for each number, and one row for a test result without any.
- **AC-42 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-43 (refuses)** Given existing test results, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-44 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-45 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two test results with the same title.
- **AC-46 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that test result, and adding it gives the same work.
- **AC-47 (refuses)** Given I have two test results, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-48 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-49 (refuses)** Given a CSV with no "test result" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-50 (edge)** Given a file with one good test result and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-51 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-52 (refuses)** Given a CSV with text after the last column, then that test result is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-53 (refuses)** Given pasted text with a note after the numbers, when I preview it, then the note is named and is not in any field.
- **AC-54 (refuses)** Given I have just imported three test results and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-55 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-56 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-57 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready test result with no errors.
- **AC-58 (refuses)** Given `SKILL.md`, then it says never to call a result proven, never to make up a count, never to say a difference without its range, and to work the range out with the method of the tool or leave it out, and to ask for notes without names.
- **AC-59 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-60 (allows)** Given the row is open, when I choose "Download skill", then I get `read-test-result.zip`, which holds only `read-test-result/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-61 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-62 (allows)** Given only a keyboard, then I can make a test result, copy it, delete it and bring it back.
- **AC-63 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a test result, then the page does not scroll sideways.

### Sample test results

- **AC-64 (allows)** Given no test results, when I choose "See it with sample test results", then the tool opens with 20 sample test results, some "Ready" and some not, and every status is there.
- **AC-65 (refuses)** Given I have test results of my own, when I change or delete a sample, then my own test results are unchanged, and "Go to your own test results" shows them.

## Out of scope

- Sending test results to another tool, or importing another tool's files
- Any AI on the site
- How many people a test needs. The experiment planner does that
- Averages, such as the amount of an order. Only people who did something, or didn't
- More than two versions
- A test that is made for looking early, or one that starts from what was known before (Bayesian)
- A p-value. The range says the same and more

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Which method? | The 95 percent range of Newcombe, for the verdict too. It works for small and lopsided numbers, and never goes past 0 or 100 percent |
| When are the groups the wrong size? | When chance does that in fewer than 1 of 1,000 tests. That is a common line, and gives few false alarms |
| How few people is too few? | Fewer than 10 who did it, or who didn't, with one version. A rule of thumb |
| When did a test end early? | With less than 95 percent of the planned people, when it was stopped because of what someone saw, or without a plan |
| Is looking early always flagged? | No. Looking and going on as planned is only named in the result |
| Are the ranges wider with more numbers? | No. Only the main number gets a verdict. The others are ideas for a next test, and the result names the chance of a lucky winner |
| What are the versions called? | Always the old version and the new version |
| Can a flagged result be used? | Yes, with a reason. The warning and the reason both stay in the result |
