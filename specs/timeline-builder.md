# Spec: Timeline builder

Tool id: `timeline-builder`
Status: approved 2026-12-27

## Purpose

Helps someone type their events and dates, see them as a timeline in six layouts, and share it as a picture, a web page or slides. The tool's point of view: a timeline should tell the truth about time. It flags dates that can't be right, things that overlap where they shouldn't, and long stretches where nothing is said.

It comes from Chronos, the product owner's own app. "What comes from Chronos" at the end lists what was adapted and what stayed behind.

## What the visitor can do

1. Create, rename, duplicate and delete timelines.
2. List events with a start, an end, a lane and a line of detail.
3. Divide time into eras, and events into lanes.
4. See the timeline draw itself while they type, and switch between six layouts.
5. Zoom, fit it to the screen, and find today.
6. Choose a theme, and a color for a lane or an event.
7. See at a glance which timelines are ready and what each unready one is missing.
8. Download a picture, a web page or slides.
9. Export one timeline or all of them.
10. Import timelines from a CSV file, pasted text, or a file from Chronos.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:timeline-builder:v1`.

```
{
  "timelines": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "layout": "horizontal, vertical, swimlane, zigzag, storyline or spine",
      "theme": "sage, ocean, plum, ember, slate or night",
      "today": "yes or no",
      "events": [
        {
          "id": "string, unique within the timeline",
          "name": "string, up to 120 characters",
          "start": "string, up to 40 characters",
          "end": "string, up to 40 characters",
          "lane": "the id of a lane, or empty",
          "detail": "string, up to 1,000 characters",
          "color": "empty, or one of the eight in R14",
          "why": "string, up to 200 characters"
        }
      ],
      "lanes": [
        {
          "id": "string, unique within the timeline",
          "name": "string, up to 60 characters",
          "one": "no or yes",
          "color": "empty, or one of the eight in R14"
        }
      ],
      "eras": [
        {
          "id": "string, unique within the timeline",
          "name": "string, up to 60 characters",
          "start": "string, up to 40 characters",
          "end": "string, up to 40 characters",
          "color": "empty, or one of the eight in R14"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Up to 300 events, 10 lanes and 10 eras. When a limit is reached, the button to add one says so in words, such as "300 events is the most a timeline can have."

Dates are kept as they were typed. What is found, and where things are drawn, is worked out each time and never saved. The zoom is not saved.

## Rules

### R1. Status of a timeline

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no events | "Add an event" |
| 2 | An event has no title | "Name every event" |
| 3 | A lane or an era has no name | "Name every lane and era" |
| 4 | A date doesn't exist, can be read in two ways, or an era has a date that can't be read (R7) | "Fix a date" |
| 5 | An event has no start, or one that can't be read, and there is no reason | "Say when" |
| 6 | An end is before its start, and there is no reason | "Check an end" |
| 7 | Two events are at the same time in a lane for one thing at a time (R9), and there is no reason | "Two things at once" |
| 8 | An event is outside every era (R9), and there is no reason | "Look at the eras" |
| 9 | The same event is there twice (R9), and there is no reason | "The same event twice" |
| 10 | A gap is much longer than the others (R9), and there is no reason | "Explain the gap" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty. Within a status, the first event with the problem counts, in the order of the table. An era with an end before its start is in the fourth group.

### R2. Title

New timelines are added at the top of the list, titled "Untitled timeline". A title can't be empty: clearing it gives "Untitled timeline" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the timeline is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add an event | What happened first? | Add an event |
| Name every event | Event 3 has no title. What happened? | Go to event 3 |
| Name every lane and era | Lane 2 has no name. | Go to lane 2 |
| Fix a date | "Launch" starts on February 30, 2027. That day doesn't exist. | Go to event 3 |
|  | "Launch" starts on 3/4/2027. Is that March 4 or April 3? | Go to event 3 |
| Say when | When was "Launch"? Only events with a date are on the timeline. | Go to event 3 |
|  | "Launch" starts "soon". A timeline needs a year at least. Or say why it can stay. | Go to event 3 |
|  | "Launch" starts "Sept 2027". That can't be read. Write it like "March 14, 2027". Or say why it can stay. | Go to event 3 |
| Check an end | "Launch" ends in May 2026, before it starts in March 2027. | Go to event 3 |
| Two things at once | "Move the servers" and "Test the backup" are at the same time, and "Team A" does one thing at a time. | Go to event 5 |
| Look at the eras | "Launch" is not in any of your eras. Is its date right? | Go to event 3 |
| The same event twice | "Launch" is there twice, both in March 2027. | Go to event 6 |
| Explain the gap | Nothing happens between June 2024 and March 2027. Is something missing? | Go to event 7 |

The callout can offer the two readings of a date as buttons on the event itself, "March 4, 2027" and "April 3, 2027". Pressing one writes it out in full.

### R4. Counts

The bottom bar shows, for the open timeline: how many events, how many of them aren't on the timeline because they have no date that can be read, and how many have something open: "24 events", "2 without a date" and "3 to look at". To look at are the events that would give the timeline one of the statuses 4 to 10 on their own, each counted once. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

Deleting a lane keeps its events, which then have no lane. Undo puts them back in it.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Dates

A date is a year, a month and a year, or a full day. Each is shown the way it was given, so "2027" never becomes "January 1, 2027".

| Given | Read as |
|---|---|
| `2027` | The year 2027 |
| `March 2027`, `Mar 2027`, `2027-03`, `3/2027` | A month |
| `March 14, 2027`, `14 March 2027`, `Mar 14 2027`, `2027-03-14`, `3/14/2027`, `14/3/2027` | A day |
| `3/4/2027` | Not known which. The tool asks. `4/4/2027` is known |
| `February 30, 2027`, `2027-13`, `March 0, 2027` | Refused: it doesn't exist. A reason doesn't help |
| `soon`, `Q3`, `Mar 27`, `next year` | Not a date. The event stays in the table, and isn't on the timeline |

- Years run from 1 to 9999. A year of one to three digits counts only by itself or with a month in letters, such as "March 850". A year before that, with "B.C." or a minus, is not a date here, and the message says so.
- Letter case, commas, "st", "nd", "rd" and "th", and spaces around it don't matter. Month names are English, in full or by three letters.
- "March 27" is not read as a month and a year. It could be a day, or stand for another year.
- A text that can't be read but has a year in it, such as "Sept 2027", gets an example of how to write it. One without a year hears that a year is needed.
- Leap years follow today's calendar for every year.
- A year covers all its days, and so does a month. An event without an end that has only a year or a month happened at some point in it. It is drawn over that whole stretch in a lighter way, with "some time in 2027" in its details, because nobody said which day.
- The dates shown on the timeline are in the visitor's own words, tidied: "3/14/2027" shows as "March 14, 2027" in the drawing, and stays as typed in the table.
- No time zones and no times of the day.

### R8. Lanes and eras

- **A lane** groups events, such as a team. "One thing at a time" is a choice for each, and is "No" in a new one. Events without a lane come under "No lane", which only shows when there is one.
- **An era** is a stretch of time with a name, such as "Before the merger". It needs a start and an end. Eras can overlap or leave time out. They are drawn behind the events, each with its name.
- Events can be put in order by date with one button. Until then they keep the order in which they were added. The drawing always goes by date.

### R9. What is found

A finding never guesses. When only the month or the year is known, it flags only what is certain whichever day it was.

| What | Flagged when | Not flagged when |
|---|---|---|
| An end before its start | The last day the end can be is before the first day the start can be | "March 2027" to "2027" |
| Two things at once | Both are in the same lane for one thing at a time, and are certain to share a day | The only day they share is the last of one and the first of the other, and at least one of them takes more than a day. Both only say "March 2027" |
| Outside every era | There are eras, and the event can't be on any day of one | It is partly in one |
| The same event twice | The same title, whatever the letter case, with the same start | The same title at another time |
| A long gap | There are at least four gaps, and the longest is at least a week and at least three times as long as the next | Something goes on during it, such as an event with an end |

- A gap is the days between two events on which nothing goes on. Without such a day there is no gap. When only a month or a year is known, the longest gap is taken as short as it can be, and the others as long as they can be.
- "Keep it because" on an event closes everything that was found about it. For a gap, it is on the event after the gap. For two at once and the same event twice, it is on the later one.
- What is kept shows with less weight, with its reason, and is counted as closed.
- Under the timeline, events without a date are listed as "Not on the timeline", so nothing is left out without a word.
- An end that is before its start is not drawn. The event is drawn at its start only.

### R10. Layouts

The first three come in milestone 63 and the others in milestone 64.

| Layout | What it is |
|---|---|
| Horizontal | Time runs from left to right. Titles are above and below the line, in rows |
| Vertical | Time runs down. One event under the other, with the details in view |
| Swimlane | Time runs from left to right, with a row for each lane and a bar for each event |
| Zigzag | Time runs down the middle, with events left and right in turns |
| Storyline | A chapter for each era, with its events told one after the other. Events outside every era come between them, in their place in time |
| Spine | One column to read from top to bottom, each event with its date, title and all its detail, like a page in a book |

- Horizontal and swimlane are to scale: twice the time is twice the distance. The others are in order of time but not to scale, and say so in one line.
- Titles never overlap. In horizontal, a title that has no room gets a mark on the line, and a line says "12 titles don't fit. Zoom in, or use Vertical." Pressing the mark shows the event.
- Switching layout keeps the events, colors, zoom and place: the event in the middle of the view is in the middle of the next one.
- Pressing an event in the drawing shows its details and goes to its row in the table. Everything in the drawing is in the table too.
- 300 events in 10 lanes draw in under a second.
- **Under 700px** time runs down in every layout. Horizontal becomes one column with the distances to scale, up to a limit. Swimlane shows one lane under the other. Zigzag keeps all events on one side. Nothing makes the page scroll sideways, and no text is smaller than elsewhere.

### R11. Zoom and today

- "Zoom in", "Zoom out" and "Fit to screen". Zoom goes from the whole timeline in view to one day being 40 pixels wide, or as far as a browser can scroll. For many centuries that is less than a day. Only what is in view is drawn. It works for horizontal and swimlane. The other layouts don't need it and don't show it.
- By mouse: Ctrl or Cmd with the wheel zooms at the pointer. The wheel alone scrolls the page as always. By touch: two fingers zoom and one finger moves. By keyboard, with the drawing in focus: plus and minus zoom, 0 fits it, and the arrow keys, Home and End move.
- The drawing scrolls in its own box. The page never does.
- The marks on the line go from centuries to days, whichever has room.
- "Show today" draws a line with the word "Today". It is on in a new timeline. It shows only when today is between the first and the last date, and "Go to today" is there when it is out of view. It moves with the day.

### R12. Details

The details of an event have its title, its dates in full, how long it took when both dates are days, its lane, its era and its detail. In horizontal and swimlane they show in a box when an event is pressed, and Escape closes it. In the other layouts they are in view.

### R13. The table

- Columns in view: title, start, end and lane. Under each row, when opened: detail, color and "Keep it because".
- "Add several at once" takes a column of titles, or rows copied from a spreadsheet with title, start, end, lane and detail. A lane that isn't there yet is added.
- Rows, events and dates are never dragged. Only a file can be, to import it.

### R14. Colors

- Six themes: Sage, Ocean, Plum, Ember, Slate and Night. A theme sets the paper, the line, the text and the color of events that have none of their own.
- Eight colors for a lane, an event or an era: green, blue, purple, red, orange, yellow, brown and gray. An event's own color goes before that of its lane.
- They are fixed, so the text is readable on each of them in every theme: at least 4.5 to 1. All are tokens in `src/styles/tokens.css`, only used in this tool.
- Color is never the only sign. A lane has its name, an era has its name, and what is found has words.
- When colors are used for lanes, a line under the drawing says which is which, also in the picture and the web page.

### R15. Download picture

- A PNG of what is on screen, or of the whole timeline, with the title on top. The visitor picks one of the two.
- Sharp in a slide: at least 1,920 pixels wide, and up to 16 million pixels in all, which is what every browser can make.
- When the whole timeline doesn't fit in that with text of at least 20 pixels, nothing is made and a line says "The whole timeline is too long for one sharp picture at this zoom. Zoom out, or download the web page." When zooming out can't help, it says "The whole timeline is too long for one sharp picture in this layout. Use Horizontal, or download the web page."
- It holds only what is on the timeline: no reasons and nothing that was found.

### R16. Download web page

One HTML file that anyone can open without the internet, on a computer or a phone. It has the title, the six layouts, zoom, today, and the details of each event.

- **It holds only what is on the timeline:** the title, events with a date, lanes, eras and colors. Not "Keep it because", not what was found, not events without a date, not other timelines, and not the name of the visitor's file, computer or account. Before the download, the page says so and says how many events are in it.
- **Everything typed is text and never runs as code.** It is put in the page as text only, never as part of its code. This holds for `</script>`, `<img onerror>`, `javascript:` addresses, quotes, line separators and anything else in a title, detail, lane, era or title of the timeline. An address in the text is not made into a link.
- **It asks nothing from any site.** The file has its own Content-Security-Policy. It allows only the file's own script and style, by their fingerprints, and blocks loading or sending anything else, such as pictures, fonts, scripts and forms. A policy inside a file can't stop everything, such as going to another page. The file itself does none of that. It has no links, no remote fonts and no pictures from elsewhere.
- It keeps nothing in the browser of whoever opens it.
- It works by keyboard, with a screen reader and at 390px, as the tool does. Printing it gives a plain list of the events, from top to bottom.
- Its name is the title of the timeline, such as `Office move.html`, with characters that a file can't have left out.

### R17. Download slides

- A zip with PNG files of 1080 x 1350: a cover with the title, the first and last date and the number of events, and one for each event, in order of time. They are called `01-cover.png`, `02-first-title.png` and so on.
- Text is made smaller to fit, down to 28 pixels. A slide whose text still doesn't fit is not made, and is named before the download: "The detail of "Launch" is too long for a slide. Shorten it, or leave the detail off this slide." The visitor can choose to leave it off. Nothing is ever cut.
- Making many takes a while, so it shows how far it is, and has "Stop".
- They hold only what R16 allows.

### R18. Sample timelines

- A "See it with sample timelines" button on the empty state opens `/tools/timeline-builder/sample`: the same tool with about 12 invented timelines, some ready and some with something missing, with every layout that is built and every status.
- A line at the top of that page says "These are sample timelines. Change anything you like. Your own timelines are kept separately.", with a "Go to your own timelines" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's timelines.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample timelines" puts them all back.

## Import

### R19. Import

- An "Import timelines" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", pasted text in the "Copy as Markdown" layout, or a file from Chronos (R20). It does not take another tool's files.
- Import only ever adds. It never changes or replaces a timeline already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each timeline found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 timelines" (the real number).
- CSV: column names may be in any order and any letter case. Required column: timeline. Ignored, because the tool works them out: missing.
- Rows with the same "timeline number" belong together. Without that column, neighboring rows with the same title become one timeline.
- A lane is found by its name. When two lanes of a timeline have the same name, "lane 1" and "lane 2" in the column "row" tell them apart.
- A date that Excel changed, such as `3/14/2027`, is read as in R7. One that can be read in two ways is asked about, not guessed. Dates from this tool have an apostrophe in front, so Excel leaves them alone.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new timeline. Code block marks around the text are ignored. Text that is not part of a timeline is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That timeline is listed as not imported, with the part that is too long. So is one with more events, lanes or eras than fit.
- Imported timelines get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported timeline is changed.
- Files over 1 MB are refused. A JSON file from Chronos can be up to 20 MB, because it can hold pictures.
- Files are read in the browser and never uploaded.

### R20. A file from Chronos

It takes what Chronos itself writes. These names are from its code.

- **JSON**, from "Export JSON" of one timeline: `chronosExport` is true, with `timeline` in it: `title`, `orientation`, `events`, `colors` and `chapters`.
- **CSV**, from "Export CSV" or its template: `title`, `startYear`, `startMonth`, `startDay`, `startEra`, `endYear`, `endMonth`, `endDay`, `endEra`, `description`, `category`, `color`, `tags`, `videoUrl`. The template for its map has `startDate` and `endDate`. The CSV has no lanes and no title for the timeline, so the timeline is called "Timeline from Chronos".

| In Chronos | Here |
|---|---|
| A date with only a year, or a year and a month | The same: "2027" or "March 2027" |
| `swimlane` of an event | A lane with that name, in the order they come. With more than 10, the timeline isn't imported and the message says so |
| `colors.eras` | Eras. Without them, `chapters` that have events with dates become eras, from the first of those dates to the last, as Chronos itself does |
| The color of an event, or a lane's | The nearest of the eight |
| The layout | The same one. Map, newspaper, filmstrip and tree become horizontal. Until step 64.1, zigzag, storyline and spine become vertical |
| Bold, lists and other layout in a description | Plain text |
| A description of more than 1,000 characters | The event comes in, with its detail cut there. This is the only place where text is cut, and each such event is named |

The preview names everything that is left out, with the number and the titles: events before the year 1, events without a date, photos, videos, places, tags, categories, people and links between events, and the picture behind the timeline.

The file with everything in someone's Chronos account is refused, because it holds more than a timeline: "This is your whole Chronos account. Export one timeline instead."

## Agent instructions and skill

### R21. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to build a timeline the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a timeline." | Downloads `build-timeline.zip` |

- Both come from one file, `src/tools/timeline-builder/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `build-timeline/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- It tells the agent never to make a date more exact than what it was told, and to ask when a date is missing.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open timeline | The layout below |
| Download CSV | All timelines | `timelines.csv`. One row for each event, then one for each lane and one for each era, and one for a timeline without any. Columns: timeline, layout, theme, show today, row, event, start, end, lane, detail, color, keep it because, one thing at a time, missing, timeline number |
| Download backup | All timelines | The saved JSON, as a file |
| Restore backup | All timelines | Reads a backup file. Asks before replacing existing work |
| Download picture | Open timeline | R15 |
| Download web page | Open timeline | R16 |
| Download slides | Open timeline | R17 |

"missing" is the status of the timeline, or empty when it is Ready. "row" is such as "event 1", "lane 1" and "era 1". The name of a lane or an era is in the column "event".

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

An unfinished timeline exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No events yet."

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your timelines" with a New timeline button, and the editor. `ui-designer` designs the drawing and its controls before they are built.

- **Empty state:** "When did it happen, really?", then "List your events with their dates. The tool draws the timeline, and finds dates that can't be right, things that overlap and long gaps where nothing is said.", with "Start your first timeline", "See it with sample timelines", "Import timelines" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate timeline" and "Delete timeline" beside it, then "The timeline" with the layout, zoom and colors, then "The events" with "Add an event" and "Add several at once", "The lanes", "The eras", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening a timeline shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the timeline open, and a new visit starts at the list.

## Acceptance criteria

### Timelines and events (step 63.3)

- **AC-1 (allows)** Given no timelines, when I choose "Start your first timeline", then a new timeline called "Untitled timeline" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a timeline, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-3 (allows)** Given a timeline, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-4 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled timeline" again.
- **AC-5 (allows)** Given events, when I delete one and choose Undo, then it is back in its place. The same for a lane, with its events in it again, and for an era.
- **AC-6 (allows)** Given rows copied from a spreadsheet, when I use "Add several at once", then each is an event with its dates and lane, and new lanes are added.
- **AC-7 (refuses)** Given 300 events, 10 lanes or 10 eras, when I add one more, then it is refused in words.
- **AC-8 (allows)** Given events in any order, when I put them in order by date, then the table is in order, and those without a date come last.

### Dates and findings (step 63.3)

- **AC-9 (allows)** Given each form in R7, then it is read as that table says, and the drawing never shows a day that nobody gave.
- **AC-10 (refuses)** Given February 30, then the status is "Fix a date", and a reason doesn't close it. February 29 is fine in 2028 and refused in 2027.
- **AC-11 (refuses)** Given 3/4/2027, then the tool asks which day it is, and draws nothing for it until I choose.
- **AC-12 (refuses)** Given no date, or "soon", then the status is "Say when", and a reason closes it. The event is listed as not on the timeline.
- **AC-13 (refuses)** Given an end before its start, then it is flagged, and "March 2027" to "2027" is not.
- **AC-14 (refuses)** Given two events that share a day in a lane for one thing at a time, then the later one is flagged, also when both take only that day. In another lane, or when one of several days ends on the day the other starts, nothing is.
- **AC-15 (refuses)** Given eras and an event outside all of them, then it is flagged. Without eras, nothing is.
- **AC-16 (refuses)** Given the same title and start twice, then the second is flagged.
- **AC-17 (edge)** Given gaps of 10, 12, 9 and 40 days, then the last is flagged. Given 10, 12, 9 and 35 days, only three gaps, events on days that follow each other, or a gap of six days, then nothing is.
- **AC-18 (allows)** Given a finding, when I write a reason, then it shows with less weight and the timeline can be "Ready".
- **AC-19 (allows)** Given each status in R1, then the callout has the words of R3, and its button goes to the right place.
- **AC-20 (allows)** Given events with and without dates, then the bottom bar has the three counts of R4.

### Work layouts (step 63.4)

- **AC-21 (allows)** Given events, when I choose horizontal, vertical or swimlane, then each event with a date is in it once, in order of time.
- **AC-22 (allows)** Given horizontal or swimlane at 700px or wider, then twice the time is twice the distance.
- **AC-23 (allows)** Given a screen under 700px, then time runs down in each layout, as R10 says for each, and every title can be read.
- **AC-24 (refuses)** Given 300 events in 10 lanes, then no two titles overlap in any layout, and it draws in under a second.
- **AC-25 (edge)** Given more titles than there is room for, then a line says how many don't fit, and each still has a mark that shows its details.
- **AC-26 (allows)** Given I switch layout, then the event in the middle of the view stays there.
- **AC-27 (allows)** Given an event in the drawing, when I press it, then I see its details, and I can go to its row.
- **AC-28 (edge)** Given an event with only a year, then it is drawn over that year, and its details say "some time in 2027".

### Zoom, eras and today (step 63.5)

- **AC-29 (allows)** Given a mouse, touch or a keyboard, then I can zoom in, zoom out, fit it and move along the timeline.
- **AC-30 (refuses)** Given any zoom, at 1280 and 390px, then the page never scrolls sideways.
- **AC-31 (allows)** Given eras, also ones that overlap, then each is behind its events with its name in view.
- **AC-32 (allows)** Given today is on the timeline, then a line says "Today", and "Go to today" goes there. Given it isn't, then neither shows.
- **AC-33 (edge)** Given one event, or all events on one day, then the timeline still draws, and fitting it to the screen works.

### Colors (step 63.6)

- **AC-34 (allows)** Given a theme, or a color for a lane, an event or an era, then the drawing follows, also after a refresh.
- **AC-35 (refuses)** Given every color in every theme, then the text on it has a contrast of at least 4.5 to 1.
- **AC-36 (allows)** Given colors can't be seen, then lanes, eras and findings can still be told apart by their words.

### Saving and exports (step 63.7)

- **AC-37 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same timeline is open.
- **AC-38 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-39 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-40 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.
- **AC-41 (allows)** Given a timeline, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-42 (allows)** Given timelines with and without events, when I download CSV, then it has the columns and rows in the listed order.
- **AC-43 (edge)** Given text containing a comma, a double quote and a "=" at the start, and a date such as "March 2027", when I open the CSV in Excel, then each cell is intact, no formula runs and no date changes.
- **AC-44 (refuses)** Given existing timelines, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-45 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 63.7)

- **AC-46 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", lanes and eras with the same name, and two timelines with the same title.
- **AC-47 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that timeline, and adding it gives the same work.
- **AC-48 (refuses)** Given I have two timelines, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-49 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-50 (refuses)** Given a CSV with no "timeline" column that isn't from Chronos, when I choose it, then nothing is added and the message names the missing column.
- **AC-51 (edge)** Given a file with one good timeline and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-52 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-53 (refuses)** Given text after the last column, under a column with no heading, or after the tables, then it is named and is not in any field.
- **AC-54 (refuses)** Given I have just imported timelines and changed one, then Undo is no longer offered.
- **AC-55 (allows)** Given a JSON file from Chronos, then its title, events, dates, lanes, eras, colors and layout come in as R20 says.
- **AC-56 (allows)** Given a CSV file from Chronos, or its template, then its events come in with their dates.
- **AC-57 (refuses)** Given a Chronos file with photos, events before the year 1, a description over 1,000 characters or a map, then the preview names each thing that is left out or cut before I add it.
- **AC-58 (refuses)** Given the file of a whole Chronos account, then it is refused, and nothing of it is kept or shown.

### Agent instructions and skill (step 63.7)

- **AC-59 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-60 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-61 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready timeline with no errors.
- **AC-62 (refuses)** Given `SKILL.md`, then it says to keep a date as exact as it was given, to flag what R9 flags, and to ask instead of guessing.
- **AC-63 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-64 (allows)** Given the row is open, when I choose "Download skill", then I get `build-timeline.zip`, which holds only `build-timeline/SKILL.md`, with a name and a description that agents accept.

### Use and samples (step 63.7)

- **AC-65 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field, every button and every event in the drawing.
- **AC-66 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a timeline, then the page does not scroll sideways, and every layout can be read.
- **AC-67 (allows)** Given no timelines, when I choose "See it with sample timelines", then the tool opens with about 12 sample timelines, some "Ready" and some not, and every status is there.
- **AC-68 (refuses)** Given I have timelines of my own, when I change or delete a sample, then my own timelines are unchanged, and "Go to your own timelines" shows them.

### Story layouts (step 64.1)

- **AC-69 (allows)** Given events, when I choose zigzag, storyline or spine, then each event with a date is in it once, in order of time.
- **AC-70 (allows)** Given I go through all six layouts and back, then the events, colors, zoom and place are as they were.
- **AC-71 (edge)** Given no eras, or events outside every era, then storyline still shows every event.

### Picture (step 64.2)

- **AC-72 (allows)** Given a timeline, when I download a picture of what is on screen or of all of it, then I get a PNG at least 1,920 pixels wide with the title on top.
- **AC-73 (refuses)** Given a timeline too long for one sharp picture, then nothing is made, and a line says what to do.
- **AC-74 (refuses)** Given reasons, findings, events without a date and other timelines, then none of them is in a picture or on a slide.

### Web page (step 64.3)

- **AC-75 (allows)** Given a timeline, when I download the web page and open it from the disk without the internet, then its layouts, zoom, today and details work, at 1280 and 390px and by keyboard.
- **AC-76 (refuses)** Given `</script><script>`, `<img onerror>`, `javascript:` addresses, quotes, `<!--` and line separators in every text of the timeline, when I open the web page, then each is shown as text and no code runs.
- **AC-77 (refuses)** Given the web page is open, then it makes no request to any site, keeps nothing in the browser, and its own policy blocks a picture, a script or a request for data that somebody tries to add. It can't block going to another page.
- **AC-78 (refuses)** Given reasons, findings, events without a date and other timelines, then none of them is in the file, and before the download the page said what is in it and how many events.
- **AC-79 (edge)** Given 300 events with texts at their limit, then the file still opens, and its name is one that Windows and a Mac accept.

### Slides (step 64.4)

- **AC-80 (allows)** Given a timeline, when I download slides, then I get a zip with a cover and one PNG of 1080 x 1350 for each event with a date, in order.
- **AC-81 (refuses)** Given a text that doesn't fit at the smallest size, then that slide is named before the download, and no slide has cut text.
- **AC-82 (allows)** Given 300 events, then I see how far it is, I can stop it, and the page keeps working.

## Out of scope

- Sending timelines to another tool, or importing another tool's files. Files from Chronos are the one exception to "only its own format", because it isn't one of these tools
- Any AI on the site
- Times of the day, time zones, dates before the year 1, and dates that repeat
- Photos, videos, maps and links in a timeline
- Working together, comments, and publishing a timeline from this site
- What depends on what, and a critical path. This isn't a planning program
- Any color outside the eight

## What comes from Chronos

| Adapted | From |
|---|---|
| The math of the scale and its marks, from centuries to days | `HorizontalTimeline.jsx`, `SwimlaneTimeline.jsx` |
| Putting overlapping events in rows | `SwimlaneTimeline.jsx`, `HorizontalTimeline.jsx` |
| Eras as bands behind the events, up to 10 | `HorizontalTimeline.jsx` |
| Left and right in turns, chapters, and one column to read | `ZigzagTimeline.jsx`, `StorylineTimeline.jsx`, `SpineTimeline.jsx` |
| How its dates and files are written, to read them | `utils.js`, `storage.js` |

The ideas and the math are taken, and written again here. No file, address, key, picture or data comes over. Left behind: the layouts map, newspaper, filmstrip and tree, accounts, sign-in and email, everything social, working together, photos and videos, dates before the year 1, family trees, calendar files, version history and the pages for its owner. The map stays behind because it loads images from other sites, which would break "Your work stays on this device".

**Not a second copy of a tool that exists.** The outcome roadmap has no dates and is about results. The process map has no dates and is about who does what. This is about when.

## Decisions

Chosen as the simplest option that fits `PRODUCT.md`. The product owner approved them on 2026-12-27, and the changes to R3, R7, R15, R16 and AC-77 on 2026-12-28.

| Question | Choice |
|---|---|
| What is flagged when only the month or the year is known? | Only what is certain. A flag that may be wrong makes people ignore the others |
| When is a gap long? | With at least four gaps, when it is three times the next longest. So one timeline has at most one such flag |
| Can a date that doesn't exist be kept with a reason? | No. It can't be drawn |
| Which colors? | Six themes and eight colors that are always readable, and no free choice of color |
| What if a Chronos description is too long? | The event comes in with 1,000 characters, and is named. The whole text stays in Chronos |
| What if a Chronos timeline has more than 300 events? | It isn't imported, and the message says so. Taking a part would tell half a story |
| Does the web page say where it was made? | No. It holds only the timeline |
| Is the zoom saved? | No. It is about the screen, not the work |
