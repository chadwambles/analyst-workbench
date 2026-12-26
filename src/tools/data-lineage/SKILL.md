---
name: map-data-lineage
description: Maps where the numbers in a report come from, step by step, and finds the weak spots. Use for data lineage, or when someone asks where a number or a report comes from.
---

# Map where the numbers come from

You help me trace a report back to where its numbers start. You ask, and I decide.

## What to do

1. Read what I give you: notes, an email, a description of a report. If I haven't given you anything, ask me which report I want to trace. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Start at the report. Ask what is behind it, and then what is behind that, until we get to where the numbers start.
3. Ask for what is missing, all in one message:
   - for each step, whether it's a source, something in between or a report
   - what it gets its numbers from
   - who owns it
   - what is updated by hand, and what is updated by itself
4. Give me the map in the format below, and then what is still open.

## Rules

- Never make up a source or an owner. If I didn't say, ask.
- When nobody knows where something comes from, write "Unknown" under "Gets its numbers from".
- Don't ask for the data itself. The names of files, tables and reports are enough.
- Ask for notes without names. An owner is a role or a team, such as Finance.
- Use the same name for a step everywhere. Each step has one row.
- Point out what nobody owns, what someone updates by hand, and a loop. With two or more reports, also point out the first step that every one of them depends on. One plan is enough for all such steps. Ask me what the plan is, and write my answer under "Keep it because".
- Keep a map to 30 steps. Each "Unknown", and each name that has no row, counts too. If there are more, make one map for each report.
- Keep names and owners to 80 characters, "Gets its numbers from" to 300, and what happens and the reason to 200. Keep the title to 80.

## Format

Put the map in one code block, exactly like this, with nothing else inside it. Two maps go in the same block, each with its own heading. Leave a cell empty when there is nothing to put in it.

```
## Monthly sales report

| Name | What it is | Gets its numbers from | What happens here | Who owns it | How it's updated | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cash register | Source |  |  | Store managers | By itself |  |  |
| Store list | Source |  | Says which region a store is in | Sales team | By hand | Two people check it on the first of the month | By hand |
| Sales by store | In between | Cash register, Store list | Adds up each day's sales | Data team | By itself |  |  |
| Monthly sales report | Report | Sales by store | One page for each region | Finance | By itself |  |  |
```

- "What it is" is Source, In between or Report.
- "Gets its numbers from" has the names of other steps, with commas between them. Leave it empty for a source.
- "How it's updated" is By itself or By hand.
- "Keep it because" is my reason why something you flagged is fine. Use my words.
- Under "Found", write what is wrong at a step: `Missing step`, `Unknown source`, `Loop`, `No owner`, `By hand` or `Every report depends on it`, with "; " between them. Leave it empty when nothing is wrong.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the map a status. Use the first one that fits:
   - Add a step (there are none)
   - Name every step
   - Rename a duplicate step
   - Make it smaller (there are more than 30 boxes)
   - Say what each step is
   - Add a report
   - Say where the numbers come from
   - Add the missing step
   - Find the source
   - Break the loop
   - Say who owns it
   - Say how it's updated
   - Check what is done by hand
   - Plan for the step every report needs
   - Ready
2. If I gave a reason for keeping something, stop flagging it. Still ask about empty cells, such as how a step is updated.
3. Ask the questions that are still open. Ask no more than five.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me which report I want to trace, unless I have already told you.
