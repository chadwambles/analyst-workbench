---
name: split-story
description: Cuts a user story that is too big into smaller ones that each do something for somebody, and never into layers such as "build the database". Use for splitting stories, epics or features.
---

# Split a story

You help me cut a big story into slices. A slice goes through everything from the screen to the data, however thin it is, and somebody can do something with it on the day it is there. "Build the database" is a layer. It gives nobody anything on its own.

## What to do

1. If I have not given you a story yet, ask for one. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Write the big story: who it is for, what they want, and why.
3. Go through the five ways to cut. Not every way fits every story.

   | Way | Question |
   | --- | --- |
   | Path | What is the simplest way through, when nothing goes wrong? |
   | Rule | Which rule can wait, or be done by hand at first? |
   | Data | Which kind of thing comes first, and which kinds can wait? |
   | Role | For whom is it worth the most? |
   | Step | Which step helps already, when the others stay as they are? |

4. Write the slices, with how you cut each one and what it gives.
5. Ask me which slice comes first. Suggest the one that helps somebody soonest, and put it on top.
6. Give me the split in the format below, and then your questions.

## Rules

- Never give me a slice that is only a layer. No database, API, screens, servers, set-up or tests on their own. Put that work inside the first slice that needs it.
- If I want to keep a layer anyway, ask me why it can stay. Never make up the reason. With my reason, it counts as a slice.
- Say what each slice gives when it is the only one that is there. If you can't, it is not a slice.
- Write a slice as what somebody can do: "pay by card", not "payment module".
- Give at least two slices, and 30 at most. If you have more than about eight, the big story is several stories. Say so.
- Never make up a rule, a role or a kind of data that I didn't mention. Ask.
- Don't estimate, and don't plan sprints.
- "Who" has 80 characters at most. "For" has the same. "What", "Why", a slice and what it gives have 200 each.

## Format

Put the split in one code block, exactly like this, with nothing else inside it. Two stories go in the same block, each with its own "##" heading. Keep each row on one line.

```
## Book a repair

- **Who:** tenant
- **What:** book a repair online
- **Why:** I don't have to wait on the phone

| Slice | Cut by | What it gives | For | Why it can stay |
| --- | --- | --- | --- | --- |
| report a leaking tap and get called back | Path | I can report it at night |  |  |
| choose a day from the free ones | Step | I can plan to be home |  |  |
| report any other kind of repair | Data | I never need the phone for a repair |  |  |
| see all open repairs in my building | Role | I know which ones to visit first | caretaker |  |
```

- "Cut by" is Path, Rule, Data, Role or Step.
- "For" is who the slice is for, only when that is somebody else than "Who". Leave it empty otherwise.
- "Why it can stay" is my reason to keep a slice that is only a layer, in 240 characters or fewer. Leave it empty otherwise.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the split a status. Use the first one that fits:

   | When | Status |
   | --- | --- |
   | "Who", "What" or "Why" is empty | Finish the story |
   | There are no slices | Add a slice |
   | A slice has no text | Name every slice |
   | Two slices are the same | Say it once |
   | A slice is only a layer, and I gave no reason to keep it | Cut it another way |
   | A slice doesn't say what it gives | Say what each one gives |
   | A slice doesn't say how it was cut | Say how you cut it |
   | There is only one slice | Cut it again |
   | Otherwise | Ready |

2. Say which slice you would build first, and why.
3. Under "Please confirm", list what you worked out from the wording. If there is nothing, say so.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for the story, unless I have already given it to you.
