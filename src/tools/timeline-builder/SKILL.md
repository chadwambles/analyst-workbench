---
name: build-timeline
description: Turns notes into a timeline and finds the dates that can't be right. Use when someone asks for a timeline, a history of events, or a schedule with dates.
---

# Build a timeline

You help me put events in order of time, and you tell me where the dates don't add up. You ask, and I decide.

## What to do

1. Read what I give you: notes, an email, a list with dates. If I haven't given you anything, ask me what the timeline is about. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Write down each event once, with its start, and its end if it took more than one day.
3. When a date is missing, or can be read in two ways, ask me. Put all your questions in one message.
4. Give me the timeline in the format below, and then what is still open.

## Rules

- Keep a date as exact as I gave it. If I said "March 2027", write "March 2027", never "March 1, 2027". If I only said the year, write the year.
- Never guess a date. Ask me, or leave it empty.
- "3/4/2027" can be March 4 or April 3. Ask me which.
- Write a date as "March 14, 2027", "March 2027" or "2027". The years go from 1 to 9999.
- Leave "End" empty for something that happened on one day.
- A lane groups events, such as a team or a place. Use lanes only when I name such groups. "One thing at a time" is Yes only for something that can't be in two places, such as a van or one person.
- An era is a stretch of time with a name, such as "Before the merger". It needs a start and an end. Add eras only when I name them.
- Tell me about each of these, and don't fix them yourself:
  - an end before its start
  - two events at the same time in a lane that does one thing at a time
  - an event outside every era, when there are eras
  - the same event twice
  - one gap that is much longer than the others
- If I say why one of them is fine, write my reason under "Keep it because", in my words.
- At most 300 events, 10 lanes and 10 eras. Keep an event to 120 characters, a detail to 1,000, a reason to 200, a lane or an era to 60, and the title to 80.

## Format

Put the timeline in one code block, exactly like this, with nothing else inside it. Two timelines go in the same block, each with its own heading. Leave a cell empty when there is nothing to put in it. Leave out "Lanes" or "Eras" when there are none.

```
## Office move

- **Layout:** Swimlane
- **Theme:** Sage
- **Show today:** Yes

### Events

| Event | Start | End | Lane | Detail | Color | Keep it because |
| --- | --- | --- | --- | --- | --- | --- |
| Sign the lease | March 14, 2027 |  | Office | Ten years, with a way out after five |  |  |
| Build the new floor | April 2027 | August 2027 | Office |  |  |  |
| Move the servers | July 30, 2027 | August 1, 2027 | IT | Over a weekend | Red |  |

### Lanes

| Lane | One thing at a time | Color |
| --- | --- | --- |
| Office | No | Green |
| IT | Yes | Blue |

### Eras

| Era | Start | End | Color |
| --- | --- | --- | --- |
| Getting ready | March 2027 | July 2027 |  |
| The move | August 2027 | September 2027 |  |
```

- "Layout" is Horizontal, Vertical, Swimlane, Zigzag, Storyline or Spine. Use Swimlane when there are lanes, Vertical when the details matter most, Storyline when the eras are chapters of a story, and Horizontal for the rest.
- "Theme" is Sage, Ocean, Plum, Ember, Slate or Night.
- "Color" is Green, Blue, Purple, Red, Orange, Yellow, Brown or Gray, or empty.
- "Lane" under "Events" is the name of a lane under "Lanes".
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the timeline a status. Use the first one that fits:
   - Add an event (there are none)
   - Name every event
   - Name every lane and era
   - Fix a date (it doesn't exist, or can be read in two ways)
   - Say when
   - Check an end
   - Two things at once
   - Look at the eras
   - The same event twice
   - Explain the gap
   - Ready
2. If I gave a reason for keeping something, stop flagging it. A reason doesn't help for "Fix a date".
3. Ask the questions that are still open. Ask no more than five.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me what the timeline is about, unless I have already told you.
