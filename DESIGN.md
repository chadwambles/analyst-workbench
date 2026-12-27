# Analyst Workbench: design rules

Source of truth for how every screen looks. Taken from board D on the design canvas. If a screen needs something that is not here, add it here first, then build it.

## Tokens

Define these once in `src/styles/tokens.css` as CSS custom properties. Never write a raw hex value in a component.

### Color

| Token | Value | Use |
|---|---|---|
| `--ground` | `#eef5f0` | Page background, quiet buttons |
| `--panel` | `#ffffff` | Panels and inputs |
| `--panel-quiet` | `#f6faf7` | Panel footers |
| `--ink` | `#17261f` | Main text, dark panels |
| `--ink-2` | `#2c3f35` | Secondary text |
| `--ink-3` | `#3e5247` | Labels, column headings |
| `--ink-inverse` | `#f3f8f4` | Text on dark panels |
| `--ink-on-accent` | `#ffffff` | Text on primary buttons and the active tool |
| `--accent` | `#1c6b48` | Primary buttons, active tool, links |
| `--accent-strong` | `#124a31` | Hover on accent, text on allow pills |
| `--highlight` | `#f6d66b` | Editable sentence parts, selected item, call to action on dark |
| `--highlight-ink` | `#4a3b00` | Small text on highlight |
| `--line` | `#dbe6df` | Hairlines and table rules |
| `--allow-bg` / `--allow-ink` | `#d9efe2` / `#124a31` | "It allows" pill |
| `--refuse-bg` / `--refuse-ink` | `#fbe0d6` / `#7a2a12` | "It refuses" pill |
| `--edge-bg` / `--edge-ink` | `#e7ebf7` / `#2a3a78` | "Edge case" pill |
| `--warn-ink` | `#8a3210` | "Not ready" status text |

Rules:

- Green is for actions and "ready". Yellow is for "you can change this" and "look here". Do not use either for decoration.
- Text must reach 4.5 to 1 contrast against its background. Never use `--ink-3` on `--ground` below 13px.
- Status is never shown by color alone. Every status has words.

### Type

| Token | Value |
|---|---|
| `--font-display` | `"Bricolage Grotesque", system-ui, sans-serif` |
| `--font-body` | `Figtree, system-ui, sans-serif` |
| `--font-code` | `ui-monospace, Consolas, Menlo, monospace` |

| Role | Font | Size | Weight |
|---|---|---|---|
| Product name | Display | 21px | 700 |
| Tool or item title | Display | 26px | 700 |
| Sentence builder | Display | 19px, line height 1.8 | 500 |
| Body and tables | Body | 14px, line height 1.45 | 400 |
| Emphasis, buttons | Body | 13 to 14px | 600 |
| Small labels, status | Body | 13px | 500 |
| Pill text | Body | 13px | 600 |
| Code to copy, such as SQL | Code | 13px, line height 1.5 | 400 |

Fonts are self-hosted (the `@fontsource` packages), apart from the code font, which is one the visitor's device already has. The site makes no requests to outside hosts.

### Shape and space

| Token | Value | Use |
|---|---|---|
| `--radius-panel` | 18px | Panels |
| `--radius-item` | 12px | List items, callouts |
| `--radius-nav` | 10px | Tool list links |
| `--radius-chip` | 8px | Highlighted sentence parts |
| `--radius-pill` | 999px | Buttons, pills, search |
| `--space-1` to `--space-5` | 4, 8, 12, 16, 20px | All gaps and padding |

Page padding is 14px. Gap between panels is 12px. No shadows. Panels sit on the ground color and that is enough.

## Layout

Three columns on a desktop:

```
+----------------------------------------------------------------+
| Analyst Workbench   [ Find a tool ]      Guides  Templates  ●  |
+------------+----------------+----------------------------------+
| Tools      | Your items     | Editor                           |
| (216px)    | (286px)        | (fills the rest)                 |
|            |                |                                  |
| headings   | list + New     | title + export buttons           |
|            |                | the work                         |
| note       |                | counts along the bottom          |
+------------+----------------+----------------------------------+
```

- The tools are under seven headings, on the home page, in the tool list and on the Guides and Templates pages. The groups are in `src/tools/registry.js`. They are headings only. No phases, no numbering, no order to follow.
- In the tool list, the group with the open tool is always expanded and can't be folded. The others open and close, and stay that way until the page loads again. Without an open tool they all start closed. On the pages nothing is folded away.
- All names can be reached on a 768px tall screen and on a phone, by keyboard too. From 1100px up the tool list stays beside a long page while it scrolls, and is never taller than the screen, so the open tool stays in view.
- A tool that has only one thing to edit drops the middle column.
- Stack things with a flex column, not a grid. Safari takes three times as long for each grid inside a grid, and six deep froze the KPI cards for seconds.
- The bottom bar of the editor always shows counts for the current item and one link to the guide.

### Smaller screens

| Width | Behavior |
|---|---|
| 1100px and up | Three columns |
| 700 to 1099px | Tool list collapses to a menu button. Items and editor side by side |
| Under 700px | Tool list stays behind the menu button. One column. Items list first, tap one to open the editor. The back button on the page and the phone's own both return to the list |

The menu button says "Tools" and sits in the header. The list opens under the header, with "Find a tool" on top, and pushes the page down. It closes when a tool is chosen, on Escape, or on a second press. Under 700px it also holds the links to Guides and Templates, because the header has no room for them. Columns fill the height of the screen down to the footer, and the page scrolls as one.

The page itself never scrolls sideways. What a table does depends on the width:

| Width | Tables |
|---|---|
| 1280px and up | Every column and the "Delete" button are in view, without scrolling. A table with less room than it needs gives each row two lines. The short columns and "Delete" are on the first. The last columns are on the second, each with its label above it in 13px `--ink-3`. With 1160px of room for the table, a row is one line again |
| Under 1280px | A row is one line, and the table scrolls sideways inside its own box |

Tab always follows the columns from left to right, first line then second, with "Delete" last.

## Components

Build each once in `src/components/` and reuse it.

| Component | Notes |
|---|---|
| `Button` | Variants: primary (accent), quiet (ground, for white panels), white (for the page background), highlight (on dark). Pill shape. At least 36px tall, 44px under 700px. Hover: primary turns `--accent-strong`, quiet and white turn `--line`, highlight turns `--ink-inverse`. One that goes to another page is a real link that looks the same. One that is not available yet is `--ink-3` on `--ground`, with a line beside it that says what is missing |
| `Pill` | Colors: allow, refuse, edge. Each tool gives its own words for a kind. Text always present |
| `Panel` | White, `--radius-panel`. Optional footer. `compact` uses 8px padding, for lists, and its footer is white so quiet buttons show |
| `Header` | Product name (links home), the "Tools" menu button below 1100px, links to Guides and Templates (from 700px up, the current one on `--panel`), and the privacy line in `--allow-bg` and `--allow-ink`. Lives in `src/app/` |
| `FindTool` | "Find a tool", a field on white with a `--line` border and `--radius-pill`, 240px wide in the header from 1100px up. Below that it is on top of the open "Tools" menu, as wide as the menu. While typing, the tools with every typed word in their name or description are listed under it on white with `--radius-item`: the name in weight 600 and the description in 13px `--ink-3`, those that match by name first. In the header the list lies over the page. In the menu it pushes the tools down. Enter opens the first match. Escape empties the field, and a second one closes the menu. Without a match it says "No tool matches. Try another word, such as story." |
| Footer | One link under the columns on every page, "Made by Chad Wambles", to the About page. 13px in `--ink-3`, at least 36px tall, 44px under 700px. Lives in `src/app/Shell.jsx` |
| `ToolList` | Left rail. The heading of a group is 13px, weight 600, in `--ink-3`, and as tall as a link. It is a button with an arrow at the end: right while closed, down while open. The heading above the open tool is plain text without an arrow. Current tool is accent with white text. Hover is `--ground`. A tool that is not ready is plain text with "Coming soon" under it in `--ink-3`, 13px. Links are at least 36px tall, 44px under 700px. On a phone, Guides and Templates sit under the tools. On a screen that is too low for all tools, the list scrolls in its own box, with the current tool in view when a page opens and when the window changes size. A group that was just opened or closed stays in view, together with the current tool when both fit. That can move the list, so a second press in the same place within a second is for the same heading, and opens no tool |
| `SheetTool` | The whole screen of a tool whose items have fields and tables, for the tools from the tenth on. The tool gives it the words, the columns and its own parts. Title and exports on top, then the callout, the fields, the tables, the results, and "Duplicate" and "Delete" at the end |
| `SheetTable`, `SheetFields` | The parts of `SheetTool`: a `ChecksTable` with "Add several at once" under a 16px heading, and fields in rows of one, two or three |
| `ColumnChoices` | Asks which column of a file is which: a dropdown for each part, in as many columns as fit, with "Not in this file" on top |
| `OpenCsv` | Opens a CSV file of the visitor and reads it a bit at a time, inside a `ResultBox`. While it reads, the row it is at shows with a quiet "Stop" button beside it. The page stays usable |
| `ResultBox` | What a tool worked out from the visitor's work. A 16px heading with quiet buttons beside it, a box on `--panel-quiet` with a `--line` border and `--radius-item`, and a 13px line under it in `--ink-3` for what the visitor should know |
| `ResultTable` | A table that a tool worked out, to read and not to type in. No fill, 1px `--line` between rows, labels 13px weight 500 in `--ink-3`, `--warn-ink` for a cell that says what is missing. It scrolls in its own box, which takes the focus |
| `FoundList` | What a tool found in the rows of a table, inside a `ResultBox`. The number of the row, its words, a line in `--ink` for what is right about it, and a line in `--warn-ink` for each thing that was found. With a reason to keep it, the lines turn `--ink-3` and the reason is under them. Words that were found are bold and underlined, never only colored |
| `FoundBox` | "What was found" for a whole table: a `ResultBox` with a `FoundList`, the text for when nothing is found, and the line that says it isn't AI |
| `TextResult` | A finished text that a tool put together, such as a request to send, inside a `ResultBox` with a quiet "Copy" button. The title is 18px, headings are 14px, and a name in front of a line is in weight 600 |
| `Drawing` | A diagram as lines, boxes and text, in a box that scrolls. `src/lib/drawing.js` works out the shapes, and `src/lib/picture.js` saves the same shapes as a picture. `Picture` is the drawing without the box, for a small one that always fits |
| `Workspace` | The items and editor columns, with the back button under 700px. Leave out the items for a tool with one thing to edit |
| `ItemList` | Middle column. Heading with a count and a primary button for a new item, which goes on top. Each item shows a title and a status line. Status is `--accent` when ready and `--warn-ink` when not. Selected item is highlight, with its status in `--highlight-ink`. The optional footer holds buttons about all the items |
| `TitleField` | The tool or item title, edited in place. Looks like a heading, turns `--ground` on hover. The title changes as you type. Enter finishes, Escape undoes |
| `SentenceBuilder` | A sentence with editable parts shown on highlight. Click or Tab to a part and type. The work updates with every letter. Enter goes to the next part, Escape puts back what was there. An empty part shows its prompt in `--highlight-ink`. A long part becomes a box of its own with the text wrapped inside |
| Form fields | A 13px label in weight 600 above a field on `--ground`, `--radius-chip`. The text grows to fit where it can be long. A choice from a few, such as the database, is a dropdown that looks the same and has an arrow. A problem goes under the field in `--warn-ink`, and the cursor goes to that field. A box to paste into has a 14px label, a border and `--radius-item` instead. New ones use `TextField` and `ChoiceField` in `FormField.jsx`: a hint stays under the field in 13px `--ink-3`, a problem shows once the visitor leaves the field, and a dropdown with nothing chosen says "Choose" in `--ink-3`, or what it means, such as "Not decided yet", when it can go back to that |
| `AddSeveral` | A box to paste a list or spreadsheet columns into, on `--panel-quiet`, with a line that says what can go in it. It adds everything or nothing. A problem names the line, and the text stays |
| `ChecksTable` | A table of checks or cases. The tool gives it the kinds, the columns and the words, such as Kind, Given, When, Then. A quiet "Delete" button ends each row. Cells edit in place with the same rules as `SentenceBuilder`, turn `--ground` on hover, and show a prompt in `--ink-3` when empty. Kind is a dropdown that looks like a `Pill` with an arrow. Any other column can be a dropdown too, without the color. It can start empty, and then says "Choose" in `--ink-3`. Its choices, and its words when empty, can differ from row to row, such as the steps that a step can go to. A tool can leave Kind out, make a column for short text narrow, start a new row in the column of its choice, and have a cell that changes only when the visitor leaves it. A button to add one, such as "Add a check", sits under the table. The table is at least 640px wide, as wide as the screen with one column, 770px with short columns and dropdowns, 960px with more columns than most, 1160px with four or more of text beside its dropdowns, or 1480px with many pairs of a dropdown and its text, and scrolls inside its own box, far enough to show the whole cell that has focus. From 1280px up it never scrolls: a tool with a wide table says which of its last columns are `below`, on a second line of the row. Pairs of a dropdown and its text go two to a line |
| `FileButton` | A `Button`, quiet unless told otherwise, that asks for a file and hands over the text in it. Can refuse files over a size |
| `Notice` | Something went wrong, or a question before work is replaced, in plain words, above the items and editor. `--refuse-bg` and `--refuse-ink`, `--radius-item`, with white buttons that say what to do about it. When it answers something the visitor just did, it takes focus and scrolls into view, but not when something ends by itself while they are typing in a field. Under 700px they stack |
| `SaveNotice` | The `Notice` for work that could not be saved or read, or that changed in another tab. Same wording on every tool, apart from what the tool makes |
| `Toast` | A small bar at the bottom center of the screen that says what just happened, with one highlight button when there is something to undo. `--ink` and `--ink-inverse`, `--radius-item`. It goes away after 8 seconds, and waits while the pointer or keyboard focus is on it. A short message such as "Copied." stacks above an Undo and never replaces it. Ctrl+Z or Cmd+Z presses the button, except while typing in a field |
| `SampleNote` | Above a tool filled with samples. Says so, and has a white button to the visitor's own work. `--allow-bg` and `--allow-ink`, `--radius-item`. Under 700px they stack |
| `Callout` | Dark panel (`--ink`, `--radius-item`), used for the one thing still missing. A `Pill` when it is about a kind of check, one sentence, and a highlight button that starts it. Under 700px they stack |
| `CodeBox` | Code to copy, such as SQL. A 13px heading in weight 600, a line that says what it is for, and a quiet button to copy it. The text is in the code font on `--panel-quiet` with a border and `--radius-item`, at most 320px tall. It scrolls inside its own box both ways, also by keyboard. Without anything to copy yet, the box is left out and the button is not available |
| `CountBar` | Editor footer with counts, numbers in weight 600, and one "Read the guide" link. A tool has no link until its guide is written |
| Grid of four groups | For the stakeholder map, in the tool's own folder. Two by two, with the words for each side along the top and the left in 13px `--ink-3`. Each group is on `--ground` with `--radius-item`: a heading, one line on what to do, then its people, or "Nobody". The groups differ in words and place, never in color. Under 700px they are under each other, and each says in words what the sides said |
| Release notes to read | For the release notes, in the tool's own folder, inside the result box: the title in 18px, the day under it in 13px `--ink-3`, then a 14px heading for each part with a list under it |
| Now, next and later | For the outcome roadmap, in the tool's own folder. Three columns side by side, each with a heading and its items on `--panel` with a 1px `--line` border and `--radius-chip`: what you will do, and under it the result in 13px `--ink-3`. An empty column says "Nothing yet". Under 700px they are under each other |
| Map of stories | For the story map, in the tool's own folder. A table that scrolls in its own box: activities along the top, their steps under them, and a row for each release. Each story is a button on `--panel` with a 1px `--line` border and `--radius-chip`. What is missing or left out is in 13px `--ink-3` under its name. Under 700px it is a list for each activity, with the release under each story |
| Diagram | For the process map, in the tool's own folder. Lanes side by side, on `--ground` and `--panel-quiet` in turn, with their names on top in weight 600. White boxes with a `--line` border and the corners of `--radius-chip`, 14px text and `--ink` arrows. A question has pointed ends, and "Start" and "End" are round-ended. Things differ in shape and words, never in color. It keeps its size on a phone, and scrolls inside its own box, also by keyboard. The table above it says the same in words |
| Finished card | For the KPI cards, in the tool's own folder. On `--panel-quiet` with a `--line` border and `--radius-item`. The name on top in 18px, then the baseline and the target side by side in Display, 28px, weight 700, with when under them in `--ink-3`. Under those the change in weight 600, then a 13px label in `--ink-3` above each other part. What is empty says "Not given yet" in `--ink-3`. Long words and numbers wrap and are never cut |
| Two versions | For the readout builder, in the tool's own folder. One box for each reader, side by side, on `--panel-quiet` with a `--line` border and `--radius-item`. On top a 13px label in `--ink-3` that says who it is for, and a quiet button that copies it. Under that the title in Display, 18px, then 14px text with short headings in weight 600 and the facts as a list. What is empty says "Not given yet" in `--ink-3`. The boxes differ in words and place, never in color. They sit under each other when there is no room, and long words wrap |
| `ImportPanel` | File picker or paste box, then a preview list and one primary button with the count. What cannot be added is listed first, with the reason. A column it does not recognize is named, and so is text under a column with no heading. Takes the editor's place while open. The tool gives it the columns, the text format and the words |
| `AgentInstructions` | Collapsed row that opens to show "Copy instructions" and "Download skill", then the text in a scrolling box. Same wording on every tool, apart from what the tool makes. Links to "How to add a skill" in the tool's guide. Sits at the very bottom of the editor and on the first screen, and starts closed |
| `GuidePage` | A tool's guide on one white panel, at most `60ch` wide, 16px text, with a link back to the tool above and below. Shows the tool's `guide.md`: headings, paragraphs, lists, bold and links. Ends with "When you can't use the site" and one "Download a blank template" link, same wording on every tool |
| `EmptyState` | A white panel with a heading, what the tool does in two sentences (at most `60ch` wide), a primary button to start, and a quiet one to restore a backup |

## Icon and share image

- The icon is a white workbench on an `--accent` square, drawn so its legs and crossbar also read as an "A". It lives in `public/icon.svg`, with PNG copies for browsers and phones that need them.
- The share image is `public/share.png`, 1200 by 630, one for every page: the icon and name, one line on what the site is, and the library book story with its three checks on a white panel. It uses the site's own fonts and colors.

## Wording in the interface

- Sentence case everywhere. No all caps.
- Buttons say what happens: "Copy as Markdown", "Add an edge case". Never "Submit" or "OK".
- Status lines are plain: "Ready", "Needs an edge case", "Nothing refused yet".
- No em dashes. Use a period or a comma.
- The privacy line is always visible in the header: "Your work stays on this device".

## Accessibility

- Real `button`, `a`, `input` and `label` elements. Nothing clickable is a `div`.
- Everything works by keyboard, with a visible focus ring (2px, 2px offset). The ring is `--highlight` on dark panels and `--accent` everywhere else. Mark a dark panel with `data-surface="dark"` to get the right ring.
- What Tab reaches is fully in view, with its ring. `useWholeFocus` does this for Firefox and Safari. It also keeps it clear of a `Toast`, in every browser, and so does "Go to" in the callout.
- Respect `prefers-reduced-motion`. Motion is limited to showing what just changed.
