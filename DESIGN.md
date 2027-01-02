# Analyst Workbench: design rules

Source of truth for how every screen looks. If a screen needs something that is not here, add it here first, then build it.

The visitor's words are the loudest thing on the screen: a white page, one quiet sidebar, rows of plain text that unfold, and one line at the bottom that says what is next. Space and alignment do the work of boxes.

## Tokens

Define these once in `src/styles/tokens.css` as CSS custom properties. Never write a raw color, text size or radius in a component.

### Color

| Token | Value | Use |
|---|---|---|
| `--panel` | `#ffffff` | The page and menus |
| `--ground` | `#f5f5f2` | The sidebar, the row you are in, hover on the page, code |
| `--pick` | `#e6e9e2` | You are here: the open item, tool or group |
| `--line` | `#e4e4df` | Lines between rows and sections, hover on `--ground` |
| `--field-line` | `#82827a` | The line under a field, the edge of a box to type in and of a menu |
| `--ink` | `#22231f` | The visitor's words, headings, buttons, links |
| `--ink-3` | `#62635b` | Everything else the site says: labels, hints, prompts, statuses, counts |
| `--ink-on-accent` | `#ffffff` | Text on the filled button and on the `Toast` |
| `--accent` | `#1c6b48` | The filled button, the focus ring, the chosen step in a diagram, the edge of the place where a dragged file lands |
| `--accent-strong` | `#124a31` | Hover on the filled button |
| `--warn-ink` | `#9c3a12` | Something is wrong |

- A tool at rest has two text colors, `--ink` and `--ink-3`. The filled button adds one, and something wrong adds one. Never more than four.
- **One filled button at a time:** the next step in the `NextBar`, the first button of an `EmptyState`, or the one that goes on in the `ImportPanel` or `RestorePanel`.
- `--warn-ink` is for wrong: a number that can't be read, a finding without a reason, too much planned, a must-have that is missed. Not filled in yet is `--ink-3`.
- Links are `--ink` and underlined. `--accent` is never a text color.
- Text reaches 4.5 to 1, and `--field-line` and the focus ring 3 to 1, on all four backgrounds. `--line` is never the only sign of something to press.
- Status is never shown by color alone. Every status has words.

### Type

| Token | Value | Use |
|---|---|---|
| `--font-body` | `Figtree, system-ui, sans-serif` | Everything |
| `--font-code` | `ui-monospace, Consolas, Menlo, monospace` | Code, on the visitor's device already |
| `--text-title` / `--text-title-line` | `22px` / `28px` | Size and line height, weight 600. The title of an item or a page, the two numbers of a KPI card |
| `--text-heading` / `--text-heading-line` | `16px` / `22px` | Weight 600. Headings, the sentence builder, the site's name |
| `--text-body` / `--text-body-line` | `14px` / `20px` | Weight 400 for text and fields, 600 for buttons, the open item and small headings |
| `--text-small` / `--text-small-line` | `13px` / `18px` | Weight 400. Labels, hints, counts, statuses, code |

These are five styles: title, heading, strong, body and small. A tool uses no other pair of size and weight. Figures in a column of numbers have equal width (`tabular-nums`). Guide pages set their text at 16px on 22px, weight 400. Fonts are self-hosted (`@fontsource`), and the site makes no requests to outside hosts.

### Shape, space and sizes

| Token | Value | Use |
|---|---|---|
| `--radius-item` | 6px | Buttons, fields, rows, boxes |
| `--radius-panel` | 10px | What lies over the page: menus, the `Toast` |
| `--space-1` to `--space-6` | 4, 8, 12, 16, 24, 32px | All gaps and padding. 24 between parts of a page, 32 between results |
| `--press` | 32px | The least height of anything to press |
| `--sidebar` | 264px | The sidebar |
| `--page` | 32px | Padding at the sides of the page |
| `--number` | 44px | The column with the number of a row |
| `--read` | 720px | The widest a text or a field on its own gets |

These differ on a smaller screen:

| Width | Token | Value |
|---|---|---|
| Under 1100px | `--page` | 16px |
| Under 700px | `--press` | 44px |
| Under 700px | `--text-body` / `--text-body-line` | 16px / 22px, because a phone zooms in on a field with smaller text |

No shadows, gradients or cards. A fill or a border needs a reason from the color table.

## Layout

```
+-----------------+----------------------------------------------+
| Workbench       | Title                          Export   ...  |
| [Find a tool  ] |                                              |
| Risk log  Tools | Risks                                        |
| Your logs New ..|   1  words    words    words                 |
|   the open one  |   2  words    words    words                 |
|   others        | Add a risk   Add several at once             |
|                 | What was found                               |
| Guides ...      |----------------------------------------------|
| privacy line    | o What is next  [Button]   counts    guide   |
+-----------------+----------------------------------------------+
```

**The sidebar** is on `--ground`, as tall as the window, and stays while the page scrolls. From top to bottom:

1. "Analyst Workbench", a link home. 16px, 600.
2. `FindTool`.
3. The name of the tool in 600, and a button "All tools". It puts the `ToolList` in place of the items, and then says "Back to your logs". Choosing a tool, or leaving, puts the items back.
4. "Your logs" with the count, "New", and a `Menu` with "Import logs", "Download backup", "Restore backup", "Pin to the home page" and "Back up everything", see The pin. The full words of "New" for a screen reader are "New log".
5. The `ItemList`. Only this part scrolls. The open item is in view when the page opens.
6. At the foot, always in view, 13px: links to "Guides", "Templates" and "Made by Chad Wambles" (the About page), and "Your work stays on this device" in `--ink-3`.

**What the sidebar shows elsewhere.** A tool without items: 1 to 3 and 6. Guides, Templates, About, a guide and "Page not found": 1 and 2, then the `ToolList`, open at the tool of the guide, and 6 with `--pick` behind the current page. The home page has no sidebar, because it is the list of tools itself.

**The page** is `--panel`, as wide as the window allows, with `--page` at the sides. In order: the `SampleNote`, a `Notice`, the title with "Export" and the item menu, then the tool's own parts in the order its spec gives, then the `AgentInstructions` row. The `NextBar` sticks to the bottom. The page scrolls as one.

| Width | Behavior |
|---|---|
| 1100px and up | Sidebar and page |
| 700 to 1099px | The page alone. A line above the title has "Your logs" on the left, and "Export" and the menu on the right. "Your logs" opens the sidebar over the page, 300px wide with a `--field-line` edge. The focus goes to the open item. It closes on "Close" beside the site's name, Escape, a press outside, a choice, or when the focus leaves it, and the focus goes back to the button |
| Under 700px | One column. The sidebar is a page of its own and comes first. Pressing an item opens its page. The line above the title has "Back to your logs" on the left, and "Export" and the menu on the right. That button and the phone's own back button both return |

- Under 1100px, a page that belongs to no tool, and a guide, shows "All tools" on the line above its title, and that opens the sidebar the same way. A tool without items shows parts 1 to 3 on top, the `EmptyState`, and part 6 at the end.
- The privacy line is on every screen: at the foot of the sidebar, in the `NextBar` when the sidebar is not beside the page, on the line above the title where a page has no `NextBar`, and at the top of the home page.
- The page itself never scrolls sideways. Rows of the visitor's work never do either, see Rows. A result table, a diagram, a map and code scroll inside their own box.
- Stack things with a flex column, not a grid. Safari takes three times as long for each grid inside a grid, and six deep froze the KPI cards for seconds. A row may be a grid. What is in it may not.
- What appears never moves what the visitor is typing in or pressing. It waits until a press is over (`useAfterPress`).

### The home page

A line with "Analyst Workbench" on the left and "Your work", "Guides" and "Templates" on the right. The links are the same with and without work. Under it, at most 1080px wide and in the middle, one of two tops, then the groups, then at the very end, 32px lower, "Made by Chad Wambles" as a 13px link.

**First visit,** and whenever nothing is pinned and nothing opened still exists:

1. The heading, the two sentences on what this is, then in 600 "Your work stays on this device. There is no account and nothing is uploaded.", and in 13px how many tools are ready. `FindTool`, 320px wide, sits to the right of this from 900px up, and under it below that.
2. The groups.

**With work,** the introduction steps back, so the visitor's titles are what stands out:

1. `FindTool` on the left, at most 480px wide. Under it, in 13px `--ink-3`, "Your work stays on this device. There is no account and nothing is uploaded." The heading, the two sentences and the number of tools are not there. "Analyst Workbench" in the first line is the `h1`, and looks the same.
2. 24px lower, two columns with 32px between them, at least 120px tall together, so the groups don't come up so far that more tools are in view:
   - "Your work", a 16px heading, with the plain link "All your work" at the end of its line. Under it a `WorkList` with up to 5 items, the last opened first.
   - "Pinned", a 16px heading, 240px wide, with up to 8 tools under each other in the order they were pinned: the name in 400, `--press` tall, `--ground` on hover.
   - Without pins, "Your work" is as wide as the page. With only pins, "Pinned" is, and has "All your work" at the end of its line.
3. The groups.

**The groups:** nine on the left, and eight on the live site until the first tool under "Working with AI" opens, 240px wide, each with its count in 13px, and the tools of one group on the right. The first group is chosen at the start. The chosen one is on `--pick` in 600. The group's name is a heading above its tools. Each tool is a link as wide as the column, with its name in 600 and its description under it in 13px `--ink-3`, a `--line` between them, and `--ground` on hover.

- The groups are a `tablist`. One Tab reaches the chosen group, the arrow keys, Home and End choose another, and the next Tab goes to its tools. So all tools are reached by keyboard. With work, Tab goes from the field to "All your work", the items, the pins, and then the groups.
- The chosen group is in the address, such as `/#planning`, so Back from a tool returns to it.
- While something is typed in `FindTool`, the tools it finds take the place of everything under it but the last link. When nothing fits, all of that stays, under the message.
- A tool that is not ready is plain text in `--ink-3`, with "Coming soon" after its description. It counts in its group.
- An item and a pin are the visitor's own, so they carry `data-own`. The site's own things to press are at most 23, or 22 with the eight headings of the live site, in a screen of 1440 by 900, in every group and with any number of items and pins. With 5 items and 8 pins, the field and all nine groups are in that screen, also when every title takes two lines.
- What is saved for the home page and can't be read shows nothing at all, as on a first visit. There is no message.
- Under 700px: the line on top wraps, then the top, then the groups as rows of at least 48px with "12 tools" at the end. A press opens that group as a page of its own with "All tools" above it to go back. The phone's back button does the same. With work, "Your work" has 3 items, and "Pinned" comes under it in two columns, 44px a line, where a long name wraps.

The groups are in `src/tools/registry.js`. They are headings only. No phases, no numbering, no order to follow.

### The page "Your work"

At `/your-work`, a page as Guides is, at most `--read` wide, with the sidebar beside it.

| State | What shows |
|---|---|
| With work | "Your work" at 22px. "12 things in 5 tools. Press one to open it. You change and delete it in its tool." Two plain buttons, "Download a backup of everything" and "Restore from a backup". In 13px `--ink-3`: "The file holds everything you typed, so keep it where you keep your other work. It also has what a tool keeps from a file that you opened, such as the names in a column. It doesn't have the file itself, the samples, or the list of what you opened last. After a restore, everything is in this list, and on the home page once you open it." Then for each tool a 16px heading with its name and a `WorkList`, the last changed first. The tools are in the order of the sidebar. At the end `TellMissing`. No button is filled |
| Nothing saved | An `EmptyState`: "Bring your work with you", then "Nothing is saved yet. Once you have work, this page lists it from every tool, and gives you one backup file of all of it. Do you have such a file from another computer? Restore it here. It is read in this browser and never uploaded." The filled button is "Restore from a backup", the plain one "See all tools", which goes home. Then `TellMissing` |
| A file was chosen | The `RestorePanel` takes the place of the page |
| Restored | The page again, with what was added in its place in the list, and a `Toast`: "Added 12 things." with "Undo". After Undo the page is as it was before |
| Work in a tool can't be read | A `Notice` above the title, which doesn't take the focus: "The saved work of the story map can't be read, so it isn't in the backup. You can download its old file in the tool." with "Open the story map". For more tools, one `Notice` that names them all, with a button for each. The tool isn't in the list or the counts. When there is no other work, the page is as with nothing saved, and starts with "There is nothing else to back up." in place of "Nothing is saved yet." |
| The browser blocks storage | As with nothing saved, with a `Notice`: "This browser is blocking storage, so nothing can be saved or restored here." |

What goes wrong with a file is a `Notice` above the title with "Close". It takes the focus, and the page under it stays as it was:

| File | Words |
|---|---|
| Not a backup, or broken | "This isn't a backup of Analyst Workbench. Nothing has changed." |
| A tool's own backup | "This is a backup of one tool, the risk log. Open that tool and choose "Restore backup". Nothing has changed." with "Open the risk log" before "Close". When the tool can't be told: "This is a backup of one tool. Open that tool and choose "Restore backup". Nothing has changed." |
| Over the limit | "That file is over the limit of 60 MB. Nothing has changed." |
| Can't be opened | "That file could not be read. Nothing has changed." |
| From a newer version | "This backup is from a newer version of the site. Refresh the page and try again. Nothing has changed." |

Under 700px it is the same in one column. When something was changed is at the end of the row at both widths.

### The pin

"Pin to the home page" and "Back up everything" are the last two choices in the `Menu` above a tool's items, under what is there today. No button is added to any screen.

- "Pin to the home page" says "Unpin from the home page" once it is pinned. The `Toast` says "Pinned to the home page." or "Unpinned from the home page.", without a button.
- With 8 pins, a ninth gives a `Notice` with "Close": "You have 8 pinned tools. Unpin one first." The choice is never hidden or unavailable.
- When it can't be saved: "The pin could not be saved." in a `Notice` with "Close".
- "Back up everything" has a 13px line under it, "Your work from every tool, in one file", and goes to the page "Your work". It downloads nothing by itself.
- A tool with samples in it has neither, because samples are never in the backup.

### A file over the page

While a file is dragged over a tool, the `DropLayer` lies over the page. Nothing says so before that. It takes no press and no focus, moves nothing, and goes when the file leaves the window, is dropped, or Escape is pressed. It is not read out, because nobody drags with a screen reader and the button "Import stories" does the same.

| Part | At rest | With the file over it |
|---|---|---|
| The whole window | A 1px `--field-line` edge, 4px inside the window, with `--radius-panel` | A 2px `--accent` edge |
| Its words, in a box in the middle of the page on `--panel` with a `--field-line` edge and `--radius-panel` | "Drop it to import stories" in 400 | The same in 600 |
| A box that opens a data file, covered by a box of the same place and size, 8px larger on all sides, on `--panel` with `--radius-item` | A 1px `--field-line` edge, its words in 400 | A 2px `--accent` edge, its words in 600 |

- In most tools there is one place, the window, so it always has the file over it. The words use the tool's own word.
- The CSV inspector, CSV masker, category cleaner and backlog health check have a second place, their `OpenCsv`, while that box is on the page: "Drop it to open the file". The file comparer has two: "Drop it to open the old file" and "Drop it to open the new file". Only the place under the file has the `--accent` edge. A data box lies over the words of the window, where they meet.
- With more than one file, where the browser says so in time, the only words are "Drop one file at a time", and no place gets the `--accent` edge.
- A link, a picture from a page or a piece of text shows no layer.
- After the drop: the preview of the `ImportPanel`, or the file is read as after the button. With a preview open, the new one takes its place.
- Under 1100px the words are in the middle of the window, at most as wide as the window less `--page` on both sides, and wrap.

What is refused is a `Notice` with "Close", as for any other file, and what was on the page stays:

| Dropped | Words |
|---|---|
| More than one | "Drop one file at a time. Nothing was added." |
| A folder | "That is a folder. Drop one CSV file. Nothing was added." |
| Something else than a CSV or text | "That isn't a CSV file. Nothing was added." |
| The tool's backup | "That is a backup. To restore it, choose "Restore backup" in the menu above your stories. Nothing has changed." In a tool without items: "That is a backup. To restore it, choose "Restore backup" on this page. Nothing has changed." |
| A backup that this tool can't read | "This tool can't read that backup. It may be of another tool. Nothing has changed." |
| A backup of everything | "That is a backup of everything. You can restore it on the page "Your work". Nothing has changed." with "Go to your work" before "Close" |
| Over the limit | The words the button gives today. For something else than a CSV or text: "That file is over the limit of 60 MB. Nothing was added." |

### A part that didn't load

A `Notice` where the part would be, or alone on the page, with the sidebar, when the whole page didn't load. It doesn't take the focus.

| When | Words and button |
|---|---|
| The visitor's work is on the page and saved | "Your work is saved. This part didn't load. Refresh the page to try again." with "Refresh the page" |
| No work of the visitor is on the page | "This part didn't load. Refresh the page to try again." with "Refresh the page" |
| Saving failed. The page with the work stays, and the part that was asked for is not shown | "Your work could not be saved, so copy or download it first. This part didn't load. Refresh the page after that to try again." without a button, because refreshing would lose the work |

## Rows

One table for all tools: `ChecksTable`. A row is one line of the visitor's words. Its other fields wait until the row is unfolded.

### Which columns are in the line

1. A column without `below` is always in the line.
2. A column with `below` is in the line too, in its own place, as long as there is room for all columns at their least width. The last of these leaves first. A column that has left waits in the unfolded row.
3. A column with `waits` never is in the line. `waits` is new, for reasons that are only asked for when something was found, and for details nobody compares down a column:

| Tool | Columns that wait |
|---|---|
| Every tool that has one | "Keep it because", "Why it can stay", "Why it's fine", "Not checked because", "Left out because", "Left behind because", "Reason" |
| Risk log | Sign to watch for |
| Assumption tester | How long it takes |
| Data dictionary | Codes |
| Data lineage map | What happens here |
| Gap analysis | How you know, What closes it |
| Story splitter | For |
| Test data maker | Choices |
| UAT planner | Test data |

The CSV masker, the file comparer, the requirement checker and the first table of the RACI checker have room, and keep their reason in the line.

Least widths, with `--number` on top: text 136px, `narrow` 72, `number` 56, `short` 80, `amount` 132, Kind, `long`, `longer` and other dropdowns 144, `line` 176. What is left over goes to the text columns in equal parts. The room is that of the table, not of the window. At 1280px most of rule 2 fits. What doesn't, such as the last column of the stakeholder map, waits in its row.

4. A value and its text, such as a score and its proof, are one column with one heading: 36px for the value, the text beside it. They need 172px. Without room, the texts of all pairs wait together, and the values stay.
5. When even the columns of rule 1 don't fit, or under 700px, rows are **stacked**, see below.

### How it works

**Every field in the line is always ready to type in.** It looks like plain text until you are there. So nothing opens or moves while someone types down a column or tabs through the table. Only unfolding a row moves the rows under it.

| State | What shows |
|---|---|
| Rest | The words, `--ink`, never cut. A dropdown shows its chosen words, wrapped, without an arrow. The number is 13px `--ink-3` with a small arrow to the right of it. A `--line` under the row. At least 36px tall, text 8px from every side of its cell |
| Empty field | A 24px `--field-line` line where the text would start, and no prompt. It is as tall as its prompt, so nothing moves when the prompt shows |
| A field that doesn't apply | Nothing at all, and nothing to reach. An empty space is not a gap to fill |
| Hover, or focus inside | The row is on `--ground`. Its fields get a `--field-line` line under them, dropdowns their arrow, and empty fields their prompt in `--ink-3`. Nothing changes size. The field under the pointer is on `--line` |
| The field with focus | The focus ring, 2px inside the edge of the field, so the headings never cover it |
| Unfolded | On `--ground`, with the arrow down. Under the line, from the second column on: the fields that wait, each with its label above it, 320px wide, as many beside each other as fit. At the end of them "Place" for a table in order, "Delete" and "Close" |
| A waiting field has text | One 13px `--ink-3` line under the row's words, with the label and the visitor's own words: "Sign to watch for: They stop planning past May". Several follow each other with 16px between them. It is one line, cut with "...". Not while unfolded, where the field itself shows |
| Something found | A small "!" in a circle, `--warn-ink`, after the number. With a reason to keep it, no sign. Only in tools with a `FoundList`, which hands over the rows |
| New | It comes at the end, with the cursor in its first empty field. It is not unfolded, unless rows are stacked. Then it is, with the cursor in its first text |
| Deleted | It goes at once, with "Undo" in the `Toast`. The focus goes to the number of the next row, or to the button that adds one. After Undo, to the first field of the row that came back, which is unfolded when rows are stacked |
| No rows yet | No headings and no table, only the buttons that add |

- **Unfolding:** press the number, or the line with the details. The number is a button named "Risk 2", with `aria-expanded`. When details are filled in, its name goes on with their labels, and with a finding it says "something found". The focus stays on the number. A press on the line of details puts the cursor in the first of them.
- **A row stays unfolded until it is closed.** Opening another doesn't close it, so nothing above ever moves. "Close", a press on the number, or Escape close it, and then the focus is on the number. Another item, or a new visit, starts with all rows closed.
- **By keyboard:** Tab goes to the number, through the line from left to right, then, if it is unfolded, through the details, "Place", "Delete" and "Close", and on to the next row's number. Enter in a text goes to the next text, also into the next row, without opening anything. Enter or Space on the number unfolds. Escape puts back what was in the field. When nothing was changed, it closes the row.
- **"Go to risk 3"** in the `NextBar` puts the cursor in the field, and unfolds the row first if the field waits there.
- The headings are 13px `--ink-3`, and stay at the top of the window while their table scrolls by. A heading stays when no row uses its column.
- Under the rows: "Add a risk" and "Add several at once", plain buttons. When the table is full, the first is not available and the line under it says why.
- Numbers of `size: 'amount'` line up on the right, and so does their heading.
- The table is made of `div`s with the roles of a table, because a browser no longer sees a table in rows that unfold.

### Stacked rows, and a phone

- **Closed:** the number, the words of the first column cut after two lines, and one 13px `--ink-3` line with the values of the dropdowns and short columns, with commas between them, cut with "...". A number, a "Yes" or a "No" has its label in front: "Blue: 3". Without any value, the next text is there. A tool names another first column with `main`, and a text that belongs in the quiet line with `inShort`. The risk log uses "This could happen". "Place" is never in it, because the number says it. At least 60px tall. A press anywhere unfolds it.
- **Unfolded:** every field that applies, under each other, with its label above it. Two dropdowns or short ones share a line. Then "Place", "Delete" and "Close". The focus is on the number, so a phone shows no keyboard until a field is pressed.
- Enter in the last text unfolds the next row and goes to its first text.
- The headings are there only for a screen reader.

### Fields that don't apply

A field, a column of a row, or a whole section shows only when it applies. `applies(item)` says so for a field, and `applies(row, item)` for a column. `isShown(item)` hides a field or a section with what is in it, so it is only for where that can't hide work, or where the spec asks for it. **One with text or a chosen value always shows**, so no work is ever hidden. Four tools hide a filled part on purpose, because their spec says so, and keep doing that: the KPI cards when the kind changes, the reason in the prioritization scorer, and the reasons in the process map and the readout builder. A value that every new row starts with is not a choice. One that is being typed in stays until the visitor has left it and pressed or typed elsewhere.

What to look at is every prompt or first choice that says "only", "not needed", "Not a question", "Not in this version" or "none for this type". A field that the `NextBar` asks for always applies.

## Components

Build each once in `src/components/` and reuse it. Hover always shows on focus too, and nothing works only on hover.

### Frame

| Component | Notes |
|---|---|
| `Sidebar` | New. The frame above. It replaces `Header`, the footer and the items column. Lives in `src/components/`, and `Workspace` hands it the items |
| `Workspace` | Places the page, the `NextBar` and the `Toast`, and under 700px switches between the list and the page. The focus follows, as now. The first screen has no bar |
| `ItemList` | Each item is a button: the title, wrapped, and under it a mark and the status in 13px `--ink-3`. The mark is a check when ready and a hollow dot when not. A tool can put a word behind the title, such as "Look again", in 13px `--ink-3`. At least 44px tall, 56px under 700px. Hover `--line`. The open one is on `--pick`, its title in 600. A new item goes on top, with its title ready to type over |
| `ToolList` | The nine groups, each heading a 600 button with an arrow, 36px tall, 44px under 700px. The group of the open tool is open and can't be folded. The others open and close, and stay that way until the page loads again. Without an open tool all start closed. Current tool on `--pick` in 600, hover `--line`, not ready as on the home page. A group just opened stays in view, with the open tool when both fit. That can move the list, so a second press in the same place within a second is for the same heading. At the end "Every tool works on its own. Open one, use it, export, done." in 13px `--ink-3` |
| `FindTool` | A field with a `--field-line` border and `--radius-item`, `--press` tall. In the sidebar its prompt is "Find a tool". On the home page it has a label above it in 14px, 600, "What do you need to do?", and the prompt "compare two versions of a file". While typing, up to 5 tools take the place of what is under it, the best first: name in 600, description in 13px `--ink-3`. No tool stands out from the others, and nothing says that one is right. One that is not ready is plain text with "Coming soon" after its description. While only common words are typed, such as "I need", nothing changes yet. It never lies over the work. Enter opens the first, and does nothing when that one is not ready. Escape empties it, and a second one closes the sidebar if that lies over the page. A line tells a screen reader how many there are. On the home page its answers line up with the rest of the page, with the hover `--ground`, and the message is in 14px `--ink`. **When nothing fits:** "No tool fits those words. Try others, or look through the list.", under it `TellMissing`, and 24px lower what was there before, so there is a list to look through |
| `WorkList` | New. Items of the visitor from any tool, on the home page and on "Your work". Each is a link as wide as the list, 8px above and below the words, `--ground` on hover, the focus ring 2px inside. The title is cut after two lines. **With the tool:** the title in 600, and under it in 13px `--ink-3` the name of the tool and when it was opened, 16px between them. **Without it,** under the heading of a tool: the title in 400, and when it was changed at the end of the line in 13px `--ink-3`. When is "Today", "Yesterday", "March 14", or "March 14, 2026" for another year. No line between rows |
| `TellMissing` | New. The link "Tell me what's missing" in 600, `--press` tall, which opens in a new tab. Under it in 13px `--ink-3`, and read out with it: "Opens GitHub. You need an account there, and everyone can read what you write, so leave out anything from your work." Without internet that line starts with "This needs the internet, and there is none right now." On "Your work", at the end of About, and where `FindTool` finds nothing |
| `DropLayer` | New. See A file over the page. A place on the page can read a file in its own way, and say why it refuses one |
| `NextBar` | New. It replaces `Callout` and `CountBar`. Sticks to the bottom of the page on `--panel` with a `--line` on top, at least 52px tall. Left: a hollow dot, the one sentence from the tool's `nextStep`, at most 80ch wide and never cut, and its button, filled. When nothing is missing: a check and the item's status, and no button. Right: the counts in 13px `--ink-3` and "Read the guide". It grows upward, so nothing on the page moves, and says how tall it is in `--foot`, for the `Toast` and for what gets the focus. Section label "What is missing", without `aria-live`. **Under 1100px** two lines: the next step, then the privacy line, the counts and the guide. **Under 700px** the button is under the sentence, and the counts are the last line of the page instead |
| `SheetTool` | The whole screen of the 45 tools with fields and tables. The tool gives it words, columns and its own parts. Before the first export a tool can say what is in it, in a `Notice` with the export and "Cancel". It says it again after a refresh, or when something new is in it |
| `Folded` | One closed line, 14px, 600, with an arrow, for something that is there when somebody wants it. `summary` is more words on the line, in `--ink-3`. It opens to what is in it, and never folds by itself |
| `QueryBox` | A field for a query, in the code font, with line numbers that scroll along. Used by the query checker and the SQL translator |
| `CodeLines` | Lines of a query to read, with their numbers, and the ones that a sentence is about marked |
| `FormulaBox` | A field for a formula, `--font-code` at 14px, 16px under 700px, with a 1px `--field-line` border and `--radius-item`. It wraps and grows from 4 to 12 lines, or from 3 to 6 with less than 900px of room, and then scrolls inside. It can mark parts of its text: `--pick` with a 2px `--field-line` underline. The place of a problem has a 2px `--warn-ink` box around it. For a text and not a formula it has the body font, grows from 10 to 24 lines, or from 4 to 8 with less than 900px of room, and asks the browser not to check or translate it. A quiet mark is only a 1px `--field-line` underline, 2px for what waits for a choice, and dotted for what was left as it is |
| `TwoSides` | The visitor's own text at the left and what was found in it at the right, 9 to 11 with 32px between. The left side stays in view. With less than 900px of room it is one column, and only the box with the text stays on top |
| `OpenLines` | What was found, a line for each: an arrow, the name in 14px and the words it is about in 13px `--ink-3`, cut to one line. A press opens it, and doesn't close another. The first is open, and when the last open one is solved the next one opens. A name that is the same as the one above isn't repeated. `cutsName`: a long name is cut while its line is closed. `turnTo`: closes one line, opens another and puts the focus there. The one whose words are marked is on `--pick`. From 31 on a button shows the rest, but never hides something private. For values out of the text, the kind is a 168px column and the word in its place 112px, and the list can start with every line closed |
| `FineBecause` | The plain button "That's fine, because" that turns into the field for the reason, in its own place. Enter keeps it, Escape puts back what was there |
| `FoundToKeep` | "What was found" with `OpenLines`, where each finding is changed or kept with a reason, and under it "What you kept", folded, with its number. The place stands at the end of a line, such as "Step 3". Not in the prompt checker, which also shows its findings in the text |
| `FormulaPart` | A step of a formula: its number, 13px `--ink-3` in a 24px column, and its code, 13px, with a 1px `--field-line` underline. A press marks it in the `FormulaBox`, with the same mark on both. `useFormulaMark` keeps one marked at a time, and says so to a screen reader |

### Buttons and menus

| Component | Notes |
|---|---|
| `Button` | Two kinds. **Filled:** `--accent`, hover `--accent-strong`. **Plain:** 600 text without a fill, 10px at the sides, hover and open `--ground`, or `--line` where it already lies on `--ground`. At the edge of the page its words line up with the text. `--radius-item`, `--press` tall. Not available: `--ink-3`, with a line beside it that says what is missing. One that goes to another page is a real link that looks the same. One that repeats on every line of a result, such as "Copy query", is 13px, 400, `--ink-3`, and `--ink` on hover and focus. |
| `Menu` | New. A button that opens a list of buttons under it, lined up on the side with more room, at least 200px wide, on `--panel` with a `--field-line` border and `--radius-panel`. Each choice is `--press` tall, hover and focus `--ground`. A choice can have a 13px line under it. Opening puts the focus on the first choice. Arrow keys, Home and End move, Enter chooses, Escape closes and returns to the button, Tab and a press outside close it. The same on a phone. Three dots as the button are drawn, `--press` square, and have a name for a screen reader. A menu to choose one of several has a check before the one that is on, with `aria-pressed`, and its button shows the chosen words and an arrow down. A `--line` can set the last choices apart. A list taller than 320px scrolls |
| Export | A `Menu` named "Export": "Copy as Markdown", "Download CSV", and more if the tool has them, such as the three downloads of the timeline builder. What copies or saves one result stays beside that result |
| Item menu | Three dots beside "Export", named "More for this log": "Duplicate log", "Delete log" |
| `FileButton` | A plain `Button` or a choice in a `Menu` that asks for a file and hands over its text. Can refuse files over a size. It can hand over the file itself, for one that isn't text |

### Fields

| Component | Notes |
|---|---|
| `TitleField` | The title, edited in place, 22px. Wraps and is never cut. Hover `--ground`, focus ring. The title changes as you type. Enter finishes, Escape undoes |
| `TextField`, `ChoiceField` | A 13px `--ink-3` label, under it the text with a 1px `--field-line` line under it, no fill. Hover `--ground`. The text grows. A dropdown has an arrow at the end, wraps its chosen words, and says "Choose" or what it means in `--ink-3` when nothing is chosen. Focus ring around it. Under 700px 44px tall. A hint stays under it in 13px `--ink-3`. A problem shows there in `--warn-ink` once the visitor leaves the field, with a 2px `--warn-ink` line on its left. At most `--read` wide |
| `GrowingField` | The text in every field. Enter goes to the next one inside the nearest `data-fields`, Escape puts back what was there. With `isPrivate` the browser doesn't check the spelling, because that can send the words away |
| `SheetFields` | A 16px heading, its hint, and the fields in rows of one, two or three, under each other under 700px. Always open. With `folds`, a section whose shown fields were all filled when the item was opened is one line with their words, such as "Blue, Green, Before any score", and an arrow that opens it. When something is needed there later, it stays folded, so nothing moves, and the `NextBar` opens it. It opens any folded part that it goes to. Only the vendor scorecard does this. `hint` can depend on the item. With `offer`, a small button under a field that fills it, such as `Use "weekly-report"`, in 600 and `--ink`, with its words under those of the field. |
| `SentenceBuilder` | A sentence at 16px, 600, line height 28px. The site's words are `--ink-3`, the parts to type in `--ink` with a `--field-line` line under them. An empty part shows its prompt in `--ink-3`. Hover `--ground`, focus ring. Click or Tab to a part and type. Enter goes to the next part, Escape puts back what was there. A long part becomes a box of its own with the text wrapped inside |
| A box to paste into | A 14px label, the hint, then a box with a 1px `--field-line` border and `--radius-item`. Also for the query of the query checker, in the code font with its line numbers |
| `ChecksTable`, `SheetTable` | See Rows. `covered`: a folded row can have a few words in place of its texts. `SheetTable` adds the 16px heading, the hints and "Add several at once". Kind is a dropdown like any other. It is in 600 in the user story writer and the test case generator, where it names the row. The choices of a dropdown, and its words when empty, can differ from row to row. A cell can change only when the visitor leaves it. `question(row)` gives one 13px `--ink-3` line under the row with plain buttons that answer it, see The timeline builder. `more` puts one more plain button after "Add several at once". A column with `condition` shows a dropdown and its one or two values as words in one cell. `last` is a line under the rows, such as "Otherwise". `isSingle` is one row without a number. On a phone, a `question` can wait until no field of that row is being typed in, so nothing moves under the hands. `startsOpenId` is a row that is open at first on a phone. `fixed` is for rows that somebody didn't make and can't delete: its name stands in the place of the number, with a check when it is done. `hidesHead` leaves out the line with the names of the columns, under another table that has them. A column with `instead` shows another field when a row needs one, `isShort` keeps a dropdown to the width of its words, and `isQuiet` writes an answer that nobody gave yet in `--ink-3`. A question with `isStrong` is in `--ink`, and one that only says something in `--ink-3`. Its answers can fill in a value, go to a field or do more. In an open row on a phone, the lines stand under the first field, because they are about its words. An answer that fills a field leaves the cursor at its end. `rowActions` are more buttons beside "Delete" in an open row, such as "Join with the next" |
| `AddSeveral` | `action`: other words on its button, when something comes before adding. Opens under the buttons, without a fill: a box to paste into, a line that says what can go in it, "Add" and "Cancel", plain. It adds everything or nothing. A problem names the line, and the text stays |
| `ColumnChoices` | Which column of a file is which: a `ChoiceField` for each part, in as many columns as fit, with "Not in this file" on top |

### Results

What a tool works out is under the rows, on the page, without a box. **It is always open when an item opens.** Its heading is a button with an arrow that folds it, until the page loads again.

| Component | Notes |
|---|---|
| `ResultBox` | The 16px heading with its arrow, its plain buttons on the same line at the end, the result, and a 13px `--ink-3` line under it for what the visitor should know, at most `--read` wide. Under 700px the buttons are under the heading. It can start folded, with one 13px line that says what is in it |
| `copyFound` | "Copy what was found", a plain button at "What was found" in four tools: lookup builder, date and number fixer, pivot planner and workbook checker. A 13px `--ink-3` line under the heading says if the copy has values, also while it is folded, and describes the button. It isn't there while there is nothing to copy. With two buttons there is a line for each, in the same order, 4px apart |
| `ResultTable` | A table to read. Labels 13px `--ink-3`, `--line` between rows, 8px above and below the words, numbers on the right, but lists of row numbers, such as "2, 3, 7", on the left. As wide as its words need, up to the page. "None yet" is `--ink-3`, or `--warn-ink` where the tool's spec calls it a warning. A gap, a clash and money lost are `--warn-ink`, "None" for a gap `--ink-3`. It scrolls in its own box, which takes the focus. A long one, of 50 rows and more, is 276px tall, 292px on a phone, with its headings and first column staying in place. What isn't the visitor's own words is `--ink-3`. `isTight` keeps columns with values of a few characters narrow. `narrowAt` does that for one column. In a tight table a whole column is on one side. `textAt` keeps columns at the left, such as values as they were pasted. `totals` is for a pivot table: its last row and last column are 600 and stay in view while the rest scrolls, with a `--line` edge when the table is wider than its box. It is at most 60vh tall, 292px on a phone, where the last column doesn't stay |
| `FoundList`, `FoundBox` | `onGoTo` adds "Go to it", 13px, under a row with a number. For each row its number and words, under it a `--warn-ink` line for each thing found, and an `--ink` line for what is right. With a reason to keep it the lines are `--ink-3`, with the reason under them. Words that were found are bold and underlined. The text for nothing found, and the line that it isn't AI, stay |
| `TextResult` | A finished text, at most `--read` wide: title 16px, 600, headings 14px, 600, names in front of a line in 600 |
| `CodeBox` | A 14px heading in 600, a line on what it is for, and a plain button to copy it. The code is 13px on `--ground` with `--radius-item`, at most 320px tall, and scrolls both ways, also by keyboard. Without anything to copy the box is left out and the button is not available. A formula wraps, and then the box takes the focus only when it is taller than 320px. Of several like it, the button is 13px and names which one it copies. Code that was cut has no button to copy it |
| `OpenCsv` | Its button, and what is known of the file in one line. While it reads, the row it is at, with "Stop". The page stays usable. With more to choose from than a file, its button is a `Menu` |
| `Drawing` | Lines, boxes and text in a box with a `--line` border that scrolls, also by keyboard. Boxes to read are `--panel` with a `--line` edge and 8px corners, as they are large, text and arrows `--ink`, what stands out `--pick`. Things differ in shape and words, never only in color. Keeps its size on a phone. `src/lib/picture.js` saves the same shapes |
| `BesideSteps` | In the folder of the process map, the only tool that uses it. **With at least 1000px for both,** the diagram is to the right of the rows, 24px between them. The rows get at least 560px, and the diagram the rest, up to 45 percent. It stays in view while the rows scroll, is as tall as the window less the `NextBar`, and scrolls inside. Its place is there from the first step on, so nothing moves when the drawing starts. The step the visitor is in has a 2px `--accent` ring with `--pick` in it, and the diagram scrolls to show it. The ring is not in the picture. **With less room,** the diagram is under the rows as any other result, without the ring |

### Messages

| Component | Notes |
|---|---|
| `EmptyState` | A 22px heading, what the tool does (at most `60ch`), the filled button to start, and plain ones for samples, import and restore. Under them the `AgentInstructions` row |
| `SampleNote` | One 13px `--ink-3` line above the title, with the link to the visitor's own work after it |
| `Notice` | Above the title, on `--ground` with `--radius-item`. A 2px line on the left, `--warn-ink` when something went wrong and `--field-line` for a question. The words are `--ink`, with plain buttons that say what to do. When it answers something the visitor just did, it takes the focus and scrolls into view, but not while they type in a field. Under 700px the buttons are under the words |
| `SaveNotice` | The `Notice` for work that could not be saved or read, or that changed in another tab. Same wording on every tool |
| `Toast` | A bar in the middle of the page, 16px above the `NextBar`: `--ink`, text `--ink-on-accent`, `--radius-panel`, its button underlined. It goes away after 8 seconds, and waits while the pointer or focus is on it. "Copied." stacks above an Undo and never replaces it. Ctrl+Z or Cmd+Z presses the button, except while typing |
| `ImportPanel` | Takes the place of the page and its bar while open. File or paste, then a preview with one filled button with the count. Before the preview, "Preview the text" is the filled one. What cannot be added comes first, with the reason in `--warn-ink`. A column it does not know is named, and so is text under a column with no heading. `asks` puts one question with plain buttons above "Add", which is off until it is answered. When what is imported already has answers that only a person can give, it asks who gave them before anything is added. |
| `RestorePanel` | New. Looks and takes the focus as the preview of the `ImportPanel`. The heading "Restore from a backup". "12 things can be added. 3 are here already." In 13px `--ink-3`: "This backup is from March 14, 2027. Nothing you have is changed or replaced." Then "Add 12 things", filled, "Choose another file" and "Cancel". Then "Cannot be added", with the reason in `--warn-ink`, and "Can be added", a line for each tool: "5 will be added, 2 are here already", and under it, when it is so, "2 of these are here in another version. You will have both." Pinned tools are the last line of each, and the ones that don't fit are named. A tool where nothing is new is under a third heading, "Here already": "2 are here already". See the words below |
| `AgentInstructions` | One closed line at the very end of the page, 14px `--ink-3` with an arrow. It opens to "Copy instructions" and "Download skill", a 13px line under each, the link "How to add a skill", and the text in a box that scrolls. A tool can have a line above the buttons, for who reads what |

What the `RestorePanel` says in other cases:

| When | Words |
|---|---|
| All of it is here | "Everything in this backup is here already." Only "Choose another file" and "Cancel", and no button is filled |
| Only pins are new | The filled button is "Add 3 pins", or "Add 1 pin" |
| Nothing can be added | "Nothing here can be added." Then the reasons. No filled button |
| The backup is empty | "There is nothing in this backup." |
| A tool this site doesn't have, by its id | "This site doesn't have this tool, so it is left out." |
| An item that can't be read, as "Risk log: Office move", or "Risk log: number 3 in the file" without a title | "This one can't be read, so it is left out." |
| Work of a tool from a newer version | "This was made by a newer version of the site, so it is left out." |
| Work here that can't be read | "What is saved here can't be read, so nothing is added to it. Open this tool, download its old file and start again there. Then restore this backup once more." |
| Pins that don't fit, as "Pinned tools: Story map and KPI cards" | "You can pin 8 tools, so these don't fit." |
| No room, after the press | A `Notice` above the heading: "This browser has no room for all of it. Nothing was added." The preview stays |
| Storage is blocked, after the press | A `Notice` above the heading: "This browser is blocking storage. Nothing was added." The preview stays |

### Parts in a tool's own folder

They sit in a `ResultBox`, and use hairlines and space, no fills.

| Part | Notes |
|---|---|
| Finished KPI card | At most `--read` wide. Name 16px, 600. Baseline and target side by side at 22px, 600, with when under them in 13px. Under those the change in 600. Then a 13px `--ink-3` label above each other part. "Not given yet" is `--ink-3`. Nothing is cut |
| Two versions of a readout | Side by side with 32px between them, under each other when one gets less than 320px. A 13px label with who it is for, and its copy button. Then as `TextResult`. What is empty says "Not given yet" in `--ink-3` |
| Four groups of the stakeholder map | Two by two with a `--line` cross between them, the words for each side in 13px `--ink-3`. Each has a 14px, 600 heading, a line on what to do, then its people or "Nobody". Under 700px under each other, each with the words of its sides |
| Now, next and later | Three columns with a 14px, 600 heading. Items under each other with a `--line` between them, the result in 13px `--ink-3`. An empty one says "Nothing yet". Under 700px under each other |
| Story map | A table that scrolls in its own box: activities on top, steps under them, a line of stories for each release. A story is a button with a `--field-line` border and `--radius-item`, hover `--ground`. Its reason is in 13px under it. Under 700px a list for each activity |
| Release notes, survey, use case | As `TextResult` |
| Drafting form of the test case generator | A section that is one closed line, "Draft more cases", once there are cases. Its buttons are plain |
| Matches of the CSV masker, groups of the category cleaner | Rows with a `--line` between them. The words and the reason, then their buttons, plain, on a line under them |
| Example chart | Bars, lines and dots in `--ink-3`, the one it is about in `--ink`, on `--panel` |

### Pages

Guides and Templates are lists under the headings that have a tool that opens, all open, at most `--read` wide: 22px title, 16px group headings, each entry a link in 600 with a 13px `--ink-3` line. About is the same without groups, and ends with `TellMissing`. `GuidePage` is a text at most `60ch` wide with a link back to the tool above and below, and ends with "When you can't use the site" and "Download a blank template".

## The timeline builder

The screen is for typing events with their dates and seeing whether time adds up. Someone notices first their own events on the timeline, second the table to type in, third the one next step at the bottom.

**On the paper is what someone else gets to see. Under the paper is what the site says.** The drawing, its axis, eras, lanes and legend are on the paper, in the colors of the theme, and are in the picture and the web page. "12 titles don't fit", "not to scale" and "Not on the timeline" are under it, in `--ink-3`, and are in no download but the web page, which has the first two.

### The editor

The title, "The timeline", "The events", "The lanes", "The eras", the `AgentInstructions` row. Without any event "The timeline" isn't there. It comes with the first row, at its full height, so nothing moves when a date is typed.

**The heading line:** "The timeline", 16px, with the arrow that folds it. At the end of the line, plain buttons, from left to right:

| Button | Notes |
|---|---|
| Go to today | Only when today is on the timeline and out of view. It is the first, so nothing else moves when it comes. Under 700px it is at the end of the line of "The timeline", and the others are on the next line |
| Minus and plus | Drawn signs, `--press` square, named "Zoom out" and "Zoom in". At the end of the zoom that one is not available |
| Fit | Named "Fit to screen". These three show only in a layout with zoom, and only when something is drawn |
| The layout, such as "Horizontal" | A `Menu` with a check at the one that is on, and a 13px line under each |
| Look | A `Menu`: the six themes, each with a sample of 36 by 20px on its paper with one bar, and under a line "Show today" with a check when it is on |

| Layout | Line under it in the menu |
|---|---|
| Horizontal | Left to right, to scale |
| Vertical | Top to bottom, with all details |
| Swimlane | A row for each lane, to scale |
| Zigzag | Left and right in turns |
| Storyline | A chapter for each era |
| Spine | One column, like a page in a book |

**The stage** is `clamp(400px, 50vh, 560px)` tall, and `min(65vh, 560px)` under 700px. **Its height never changes,** not with the layout, the legend or a line under it, because the table is under it and someone is typing there. From top to bottom:

1. The paper: a `--line` border and `--radius-item`. The drawing scrolls in it, both ways if needed. It takes the room that 2 and 3 leave.
2. The legend, on the paper with the line of the theme above it: for each lane with a color a 12px box with its fill and edge, and the name in 13px. 7px above and below, 16px between them. It wraps, and scrolls when it is taller than 76px, or 64px under 700px.
3. What the site says, 13px `--ink-3`, at least 32px tall also when it is empty. On one line with 24px between them, under 700px under each other:

| When | Words |
|---|---|
| Titles are hidden | "12 titles don't fit. Zoom in, or use Vertical." With one: "1 title doesn't fit. Zoom in, or use Vertical." |
| Not to scale | "In order of time, not to scale." |
| Horizontal under 700px, with a shortened stretch | "Long stretches are shortened where the line is dashed." |
| Events that can't be drawn | "Not on the timeline: Hire someone, Paint the walls", one line, cut with "...", underlined. It is a `Menu` with every one of them. Choosing one goes to its start in the table |

- With events but no date yet, the paper has one line in its middle, in the quiet color: "Your timeline shows here once an event has a date. A year is enough."
- "Put in order by date" is the third button under the events, only when they aren't in order.
- "Download picture", "Download web page" and "Download slides" are in the "Export" `Menu` under the two that are always there. Without anything drawn they are left out.
- Columns of the events: "Event" (text), "Start", "End" and "Lane" in the line. "Detail", "Color" and "Keep it because" wait. Empty, "Color" says "Same as its lane". Lanes: name, "One thing at a time", color. Eras: name, start, end, color. Colors are words in a dropdown.
- **A date with two readings:** under the row, from its second column on, "Which day is 3/4/2027?" in 13px `--ink-3`, then "March 4, 2027" and "April 3, 2027", plain. For an end: "Which day does it end, 3/4/2027?". It comes when the visitor has left the field, and waits until a press is over. A press writes the date in the field and puts the focus there. Under 700px the question has a line of its own with the answers under it, and it shows on the closed row too. While the cursor is only in the field, the answers stay. The row also has the "!".

### Marks, bars and text

Everything is a soft fill, an edge in the full color, and text in the text color of the theme. So yellow can be yellow, and the text is as readable on every color.

| What | How |
|---|---|
| One day | A circle of 12px, edge 2.5px |
| A start and an end | A bar with 4px corners, edge 1.5px, at least 12px long |
| Only a year or a month, without an end | The same bar over the whole stretch, filled with the paper, its edge dashed |
| Title | `--text-body`, 600. Without one: "No title" in the quiet color, 400 |
| Dates, lane, words on the axis, names of eras | `--text-small`, 400. Dates and lane in the quiet color |
| Detail | `--text-body`, 400, all of it |
| Hover | The title is underlined |
| Focus | A 2px ring in the text color of the theme, 2px outside the mark or bar, and the title underlined |
| Pressed, with its details open | The same ring and underline, for as long as the box is open |
| Today | A 2px line in the text color, behind the events and in front of the eras. "Today" in 600 |

- The drawing carries `data-own`, because it is made of the visitor's words.
- What can be pressed is the mark or bar with its title, at least 24px tall. Under 700px it is the whole event, at least 44px. Marks that lie over each other are all reached by keyboard and by zooming in.
- **By keyboard:** the paper is one Tab stop, with the keys of R11. The next Tab goes to one event: the last one that had the focus, or the first in view. There the arrow keys go to the event before or after it in time, Home and End to the first and last, and Enter opens it. The next Tab leaves the drawing, so nobody tabs through 300 events. An event that gets the focus scrolls into view, clear of the axis and the lane names.
- With `forced-colors` every mark keeps its edge, and the ring is `Highlight`.

### The six layouts

At 1280px the paper is 952px wide. Every size here is before zooming, and zooming never changes the size of text or marks.

**Horizontal, from 700px**

| Part | Size |
|---|---|
| Axis | 28px at the top, on the paper with a line under it. It stays while the drawing scrolls down. Words 5px right of their mark, and a 1px mark in the line color down the whole drawing |
| Marks on the axis | The smallest step that leaves 72px between them, or 88px for days: 7 days, 1 or 3 months, 1, 2, 5, 10, 25, 50, 100, 250, 500 or 1,000 years. "Mar 14", "Apr", "Jan 2028", "2030". The first and every January have the year, and with marks for days the first in each month. One within 58px of "Today" has no words, and the next one gets its year |
| Eras | Under the axis. A strip of 22px with the name in it, 8px from its start, 4px under it. Ones that overlap get a strip under each other. From each strip down, the band color of the theme lies behind the events. Two bands over each other look the same as one. A name longer than its strip goes on past it, and counts as part of it when strips are placed. The name stays in view while its era is |
| The line | 2px in the quiet color, in the middle of what is left, as wide as the paper |
| Marks and bars | 12px tall in three rows: on the line, 16px above it and 16px under it. The first row that is free, with events that only have a year or a month placed last. When none is free, the third |
| Titles | In rows of 24px above and below the line, at least 3 and at most 8 on each side, as many as fit in the paper. Text starts 8px right of a 1px line that goes up or down from the start of its event, or ends 8px left of it when that is where the room is |
| A long title | It wraps at 120, 176, 232 or 296px, at most two lines, or three at 296px. What still doesn't fit has no title |
| Space | 24px left and right of the first and last day. 16px at least between two titles in a row |

A title is placed only where it crosses no other title, no line of another title, and not the line of today. The order in which titles are placed is tried in a few ways, such as from the end, from the start and the shortest first, and the one that shows the most is kept. The 22 events of the mock-up show 14 titles at once, and 21 at 8px for a day.

**Swimlane, from 700px.** The axis and eras as above. The names of the lanes are in a column of 144px on the left, 600, wrapped, on the paper. It stays while the drawing scrolls to the right, and in a tall lane its name stays in view. Bars are 28px tall, with 4px between the rows in a lane and 8px above the first and under the last. A lane is at least 44px tall, with a 1px line under it. The title is in its bar when it fits with 8px on both sides, and stays in view with the bar. If not, it is 8px to the right, or to the left when there is no room there or today would cross it, on one line up to 200px and then at the widths above. Every title shows, so a lane gets as many rows as it needs. "No lane" comes last. Without any lane there is no column.

**Vertical.** A 2px line in the line color. From 700px the date is on its left in 140px, two dates under each other, and on its right the title, the lane and the detail, at most 600px wide. 16px between events. An event that isn't one day has a bar of 12px wide and 24 to 44px tall.

**Zigzag, from 700px.** The line is in the middle. The date, title, lane and detail of the first event are on its left, the next on its right, at most 340px wide, 24px from the line with a 12px dash to the mark. The words start on the left on both sides, and the block sits against the line. Each mark is at least 40px under the one before, and 16px under the words on its own side. An era's name is on the line.

**Storyline.** A chapter for each era: its name at 16px, 600, with its dates under it, in a column of 224px on the left with a 2px line in its color. Its events are on the right, at most 620px wide: a mark, the title, the date and lane on one line, the detail. 20px between events, and a 1px line between chapters. An event belongs to the era that started last before it. When the longer of two eras goes on after the other, its name shows again. Events outside every era have an empty column beside them.

**Spine.** One column of at most 560px in the middle: a mark with the date and the lane, the title at 22px, the detail at 16px on 24px. 40px between events.

**Eras where time runs down,** but not in the storyline: the name on its own line before the first event in it, in 13px on its soft color, 3px above and below. In vertical a 2px line in its color also runs along the left edge as far as the era goes. Ones that overlap are 8px beside each other. Today is a line across, with "Today" in front.

**Under 700px,** text is `--text-body`, so 16px, and there is 12px on both sides.

| Layout | What it becomes |
|---|---|
| Horizontal | Vertical without lane and detail, which are in the box of a press. The room between two events follows the time between them, up to 120px more than they need. Where that is reached the line is dashed, 5px on and 5px off. Zoom makes the distances larger |
| Swimlane | For each lane its name, then its events under each other with the date above the title, 12px between them. A line between lanes. Not to scale, and without zoom |
| Vertical, zigzag | One column: the line on the left, the date above the title. The same for both |
| Storyline | The name of the era above its events |
| Spine | The same, as wide as the screen |

**One event, or all on one day:** a day is never wider than 40px, so they are in the middle of the paper. **300 events:** at 1280px about 37 titles fit in horizontal, and the other events keep their mark.

### The details of an event

- **Horizontal and swimlane:** a box over the paper on `--panel` with a `--field-line` edge and `--radius-panel`, 320px wide, 16px inside, 8px from the top of the paper. It is on the side where it doesn't cover the mark or its title. When both sides are free, it is on the one away from the mark. It lies over the axis and the names of the lanes, and menus lie over it. The title in 600, the dates, then in 13px `--ink-3` "Took 3 days", "Lane: IT", "Era: Getting ready", then the detail, and "Go to its row" and "Close", plain. It is at most as tall as the paper less 16px. A long text scrolls inside, and the two buttons stay in view under it.
- Under 700px it is as wide as the paper less 8px on both sides, at most half its height less 8px, at the top or the bottom, on the half where the event isn't. An event in the middle scrolls out from under it.
- It takes the focus. Escape and "Close" give it back to the event. A press on another event shows that one. Tab goes on to its buttons.
- "Go to its row" closes it and puts the cursor in the title of the event in the table. The press itself doesn't move the page, or nobody would see the details.
- **The other layouts** have the details in view. There a press on an event goes to its row at once, and its name for a screen reader says so.

### Colors of a timeline

Only for this tool, in `src/styles/tokens.css`. The page around the paper stays in the colors of the site. In a theme `*` stands for `paper`, `band`, `line`, `text`, `quiet`, `event` and `soft`. `event` is the edge and `soft` the fill of an event without a color, and of an era without one.

| Theme | Tokens | paper | band | line | text | quiet | event | soft |
|---|---|---|---|---|---|---|---|---|
| Sage | `--timeline-sage-*` | `#fbfcf9` | `#f1f4ec` | `#d5dbcd` | `#22231f` | `#62635b` | `#2f6b4a` | `#dcebdf` |
| Ocean | `--timeline-ocean-*` | `#f8fbfd` | `#eaf2f7` | `#cbdae3` | `#15262f` | `#4c616d` | `#1a6480` | `#d3e8f0` |
| Plum | `--timeline-plum-*` | `#fcf9fc` | `#f4ecf4` | `#e0d0e0` | `#2b1d2c` | `#6a5769` | `#7b3f7a` | `#efdcee` |
| Ember | `--timeline-ember-*` | `#fdfaf6` | `#f7eee3` | `#e5d5c2` | `#2e2118` | `#6b5949` | `#9a4a1c` | `#f7dfcd` |
| Slate | `--timeline-slate-*` | `#f9fafb` | `#eef0f3` | `#d5d9df` | `#1d2229` | `#565e69` | `#46566b` | `#dde3ec` |
| Night | `--timeline-night-*` | `#1a1f27` | `#242b35` | `#3b4552` | `#eef1f5` | `#adb6c2` | `#8fb8de` | `#2b4560` |

Each color has an edge and, as `--timeline-green-soft`, a fill. On the dark paper of Night they are `--timeline-night-green` and `--timeline-night-green-soft`.

| Color | Token | Edge | Soft | Edge in Night | Soft in Night |
|---|---|---|---|---|---|
| Green | `--timeline-green` | `#2e7340` | `#d7eedb` | `#7cc98c` | `#234a2d` |
| Blue | `--timeline-blue` | `#2563a8` | `#d6e6f8` | `#82b5f0` | `#21436b` |
| Purple | `--timeline-purple` | `#6b4bab` | `#e6defa` | `#b9a1f0` | `#43346e` |
| Red | `--timeline-red` | `#b3323c` | `#fadcde` | `#f0959b` | `#682b31` |
| Orange | `--timeline-orange` | `#b04a0a` | `#fde0c8` | `#f2a56b` | `#663a17` |
| Yellow | `--timeline-yellow` | `#806000` | `#faeca8` | `#e3c34e` | `#544510` |
| Brown | `--timeline-brown` | `#74503a` | `#ecdfd5` | `#cfaa90` | `#523c2e` |
| Gray | `--timeline-gray` | `#5c6066` | `#e4e6e9` | `#b3b9c2` | `#444b55` |

- Text is always the text color of the theme, also on a color. The lowest is 7.77 to 1, for gray in Night. The quiet color is only on the paper and the band, and its lowest is 5.46 to 1, in Sage.
- An edge has at least 4.35 to 1 against the paper, the band and its own fill. The lowest is orange.
- The line color is never the only sign of anything.
- The paper has its own text colors, so the rule of four text colors is for the page around it. In Sage they are those of the site.

### Downloads

Each of the three takes the place of the page and its bar, as the `ImportPanel` does: a 22px heading that takes the focus, parts at most `--read` wide with 24px between them, then one filled button and "Cancel". Escape does the same as "Cancel", which goes back to the "Export" button. After a download the page comes back.

| Page | What is on it |
|---|---|
| Download a picture | "What is in it" with two choices, each with a 13px line: "What is on screen", with "Horizontal, the part that you see now.", and "The whole timeline", with "At the zoom you have now.", or "From the first event to the last." in a layout without zoom, and ", as on a computer" with it on a phone. The first says how many events are outside it. Both say their size, "1,920 by 740 pixels". Under them the picture itself, at most 480px wide with a `--line` edge, and "The title is on top. Reasons, what was found and 3 events without a date are not in it." Then "Download picture". When it is too long, the line of R15 is in `--warn-ink` under that choice, in place of the picture, and the button is not available |
| Download a web page | What it is, then two 16px headings. "In the file": "The title "Office move", 22 events with their dates and details, 5 lanes, 3 eras and the colors." "Not in the file": "3 events without a date, "Keep it because", what was found, your other timelines, and your name." In 13px: "Anyone you give the file to can read all of it. Read the details once more before you send it." Then "Download web page" |
| Download slides | "A zip with 21 pictures of 1080 by 1350 pixels: a cover, and one for each event with a date, in order of time." In 13px, what is on them and what isn't. When some don't fit, "2 slides won't be made" at 16px, and for each its line in `--warn-ink` with the checkbox "Leave the detail off this slide". Nothing moves when it is checked: the line says "The detail of ... is left off." in `--ink-3`, and the heading "Every slide will be made". With two or more, "Leave the detail off all of them", plain, until all are. While they are made, Escape does the same as "Stop". Then "Download 21 slides", with the number that will be made |

- **While slides are made,** the buttons make way for "Making slide 8 of 21" and "Stop", which gets the focus. A screen reader hears it at the start, at every tenth and at the end. "Stop" brings the buttons back with "Stopped. Nothing was downloaded." beside them.
- **The picture** is the paper with the title at 22px above it and 24px around it, drawn at least 1,920px wide.
- **A slide** is the paper with 96px on all sides. A 28px mark, the dates at 36px in the quiet color, the title at 72px, 600, the detail at 40px, and the lane at the foot at 32px. The title goes down to 40px, the rest to 28px, the detail first. The cover has the title at 96px, down to 56px, the first and last date and the number of events.

**The web page** has the title at 22px, the same controls with "Show today" in place of "Look" and a dropdown of the device for the layout, and the paper with its legend and the lines under it, without "Not on the timeline". The paper is as tall as the window allows, at least 400px. It uses the values above, and the font of the device, so it measures the text again when it opens. There is no table, so the box has only "Close", and in the layouts with the details in view events are plain text. "Show today" is left out when today is outside the dates. On paper, and without scripts, it is a list on white: the dates at 160px, then the title, lane and detail, with a 3px line in the color of the event before each and the eras as headings on their color.

## The formula explainer

The formula on the left, and what the tool makes of it on the right. What to notice: first the formula, then what it does, then the one thing that is next.

| Room for the page | Sides |
|---|---|
| 900px and up | Two, 9 and 11 parts, 32px between them. The formula and its fields stay in view, 16px from the top |
| Less | One column, 24px between the parts. Only the box with the formula stays at the top, above the steps |

| Part | How it looks |
|---|---|
| "The formula" | A 16px heading with "Copy" at its end, a `FormulaBox`, and under it "It stays in this browser, and is never calculated." Then "For" and "Version" side by side, also at 390px, and "Will you copy it to other cells?" under them. For Google Sheets the place of "Version" stays empty, so nothing moves |
| "What it does" | A `ResultBox`: one sentence, then a numbered list of `FormulaPart`s with their words under them, 24px in. A press anywhere on a step marks its part. More than 60 steps show after "Show the other 14 steps" |
| "What was found" | A `ResultBox` with each part once in code, and under it each finding: its name, 14px, 600, `--warn-ink`, why it matters, what to check and "Why that's fine". With a reason, all of it but the reason is `--ink-3`. Nothing folds or moves |

| State | What shows |
|---|---|
| No formula | The example in the box. On the right: "Paste a formula, and read here what it does." |
| It can't be read | "Nothing is explained until the formula can be read." The reason is said once, in the `NextBar`, and its place has the box around it. "What was found" isn't there |
| Several formulas, or too long | A line in `--warn-ink` under the box |
| Typing | The words follow when typing rests for 400ms. Until then the old ones stay |

## The formula error helper

What someone sees and the formula on the left, and where to look on the right. What to notice: first what to check now, then the formula, then the other causes. The sides, the formula box and the phone are those of the formula explainer.

| Part | How it looks |
|---|---|
| "What you see" | "Error" with its meaning under it, then "For" and "In cell" side by side. "In cell" is only there for a circular reference, or when it is filled in. Its place stays empty |
| "Likely causes" | A `ResultBox` with a line for each cause, `--press` tall, that opens. The next one to check is open, on `--ground`, its name 600. In it: what to check, how to fix it in `--ink-3`, then "This is it", "Not this" and "Show in the formula" on one line |
| An answered cause | "Not this" folds it, in `--ink-3`. "This is it" keeps it open with a check sign, and its fix in `--ink`. "What you saw" comes only after an answer. Folded, it is one 13px line |
| "What it was" | A heading with "The cause" and "What fixed it" |

| State | What shows |
|---|---|
| No error, or no formula | One line that says what to give first |
| It can't be read | The causes, and a line in `--warn-ink` that says where it stops. The first cause says it for #NAME?, #ERROR! and a formula that shows as text |
| No cause fits | "The tool knows no cause that fits this formula." |
| Solved | Every cause folded |

## The lookup builder

What someone gives on the left, what they get on the right. What to notice: first the one next step, then what was found, then the formula. The two sides and the phone are those of the formula explainer.

| Part | How it looks |
|---|---|
| "The two tables" | For each its name, 14px, 600, and a box of 4 lines to paste in. Pasting reads at once. Then the box is gone, and one 13px line says how much it was, with "Paste it again" at the end of the name. Under it, where the table is in the sheet |
| "What to match" | A dropdown for each table side by side, also at 390px. A question about numbers or dates is a field right under the column it is about. "Bring back" is a list of checkboxes. More than 8 wait behind "Show the other 4 columns" |
| "What was found" | A list with a "!" and the words in `--warn-ink`. One "Keep it because" for all of it. With a reason, the words are `--ink-3` and the "!" is gone. Its place stays |
| "The result" | A long `ResultTable`. "Match" is its second column, because the last one is out of view on a phone. What isn't in the list shows in `--ink-3` |
| "The formula" | One line for each kind, with where it works. XLOOKUP is open, the others are folded, so 5 columns show 5 formulas and not 15 |

| State | What shows |
|---|---|
| Something is missing | "The result" says in one line what to paste or choose |
| The first row looks like data | It asks before it reads it, because headings are saved |
| The rows are gone after a refresh | The choices, the formula and the counts as they were. What was found is there as numbers, without values |
| Everything chosen, in one column | "The two tables" and "What to match" start folded, so what was found is in the first screen |

## The conditional formula builder

Rules that read as words, and what they do. What to notice: first the one next step, then the rules, then what no rule covers. With one column there are two sides, as in the lookup builder. With two or three, the rules have the whole width, with "Try it" and "The formula" side by side under them.

| Part | How it looks |
|---|---|
| "The columns" | Name, kind and first cell. Folded once they are complete, with one line that says it |
| "The rules" | A condition is a dropdown and its values in one cell, as in "between 100 and 500". "anything" is `--ink-3`. What waits in a row is how the answer is read, its place, and "Delete". "Otherwise" is the last line, without a number. On a phone a rule is "under 100" with "gets Small" under it |
| A line under a rule | `--ink-3` for how an answer was read, such as "The answer is: a cell". With a "!" and `--warn-ink` for a rule that is never reached, or a value that isn't a number |
| "Empty cells" | Only there when an empty cell gets an answer nobody chose. With a reason, it is `--ink-3` |
| "Not covered" | The first case with a "!", up to 9 more under it, and then how many more. One line about two rules that fit the same |
| "Try it" | A long `ResultTable` with narrow columns. What isn't typed, such as "empty" or "a text", is `--ink-3`. Under it a row of your own, which isn't saved |
| "The formula" | IFS is open, IF in IF is folded. Without a formula, one line says what it waits for |

| State | What shows |
|---|---|
| Nothing yet | The first column, open, and "Add a rule" |
| An unfinished rule | The rest works without it, and a line says which rule isn't in it yet |
| A total | One rule without a number, an answer or "Otherwise" |

## The date and number fixer

How the column was read on the left, what you get on the right. What to notice: first the one question, or the value that proves it. Then what is left and why, then "Copy the clean values". The two sides and the phone are those of the lookup builder.

| Part | How it looks |
|---|---|
| "The column" | The box to paste in, as in the lookup builder. Always under it, that no value is saved. Then "These are", and a dropdown for each question that was answered |
| The question | One at a time, on `--ground` with `--radius-item`, 14px, 600, a 13px line, and two or three plain buttons that look the same, because none is the better answer. With three, the heading is short and the answers have the dates. Once answered it is a dropdown in the same place |
| "What was found" | One line on how it was read, with the value that proves it in 600. Then findings with a "!" in `--warn-ink`. Then a long `ResultTable`. What is left has its reason in `--ink-3`, and what waits shows both, as in "2027-03-04 or 2027-04-03" |
| "Left as they are" | For each reason a "!", its name in 600 and `--warn-ink`, how many, and up to 5 values. With a reason of the visitor, all of it is `--ink-3`. The place of the "!" stays |
| "The clean values" | How many are clean. What to know before pasting comes under it after a copy, never above the button |
| "The formula" | One `CodeBox`, with how many of the values it does above it |

| State | What shows |
|---|---|
| Nothing yet | The box, and one line on the right |
| Refused | A `--warn-ink` line under the box. What was there stays |
| A question is open | No formula, because it would have to be copied again. The values can be copied, and a line says how many aren't clean |
| Both orders | Nothing to choose. The two values that prove it, with their lines |
| The values are gone after a refresh | The choices, the counts, the reasons and the formula. No value |
| Nothing missing, in one column | "The column" starts folded |

## The pivot planner

Your rows and your question on the left, and what you get on the right. What to notice: first the one next step or what was found, then the result, then the steps. The two sides and the phone are those of the lookup builder.

| Part | How it looks |
|---|---|
| "Your rows" | `OpenCsv`, with a box to paste in under it. With rows, one line with the file and its size, and "Open other rows" is a menu. Always under it, that no row is saved |
| "What is this column?" | A folded line that says what the columns of numbers are, such as "1 amount, 2 IDs and 1 year". Open, a dropdown for each, 8 at first |
| "Your question" | The four kinds are a block on `--ground`, each with an example under it that has the visitor's own columns. Once chosen, the dropdowns read as a sentence, from left to right: "Show the Total, of Amount, for each Region". Under them the question in words, with the visitor's words in 600 |
| The question about 3/4/2027 | As in the date and number fixer, right under the date. What moves up after an answer ignores the second half of a double click. The one about 1.234 is the same, in the same place, after it. Once answered it is a dropdown on a line of its own |
| "What was found" | For each a "!" and its words in `--warn-ink`. "That's fine because" is a small button first, and then the field. With a reason, the site's words are `--ink-3` and the place of the "!" stays |
| "The result" | Four 13px labels with what goes in Rows, Columns, Values and Filters. Then a `ResultTable` with `totals`, "Largest first", and at most three 13px lines |
| "How to make it" | "For", then a numbered list with `--ink-3` numbers. The names of columns are 600. The last step is the total to compare with |

| State | What shows |
|---|---|
| Nothing yet | The button and the box, and one line in the other parts |
| Not finished, or a question about the dates or the period | What it waits for, in the place of the table |
| The rows are gone after a refresh | The plan and the steps. What was found, without its numbers |
| Finished, in one column | "Your rows" and "Your question" start folded, with one line each |

## The workbook checker

"The file" and "What is kept" beside each other, and under them what was found over the whole width: the list on the left, the open finding on the right. What to notice: first how many findings are left to look at, then the open one, then its two answers. The two sides and the phone are those of the lookup builder, and a window under 600px tall has one side. On a phone a finding opens under its own line.

| Part | How it looks |
|---|---|
| "The file" | A `FileButton` and, with a file, one line with its name, its sheets and its formulas, and under it the day it was checked. Before the first file it says that the file is never changed |
| "What is kept" | One line that the file isn't saved and the formulas are, and a check box for the values of cells. Open next to "The file". In one column it is folded once there are findings. The first export asks once, because formulas go along |
| "What was found" | A 14px, 600 heading for each kind with its number, and one line for each finding with only its own cell, what tells it from the others in 13px `--ink-3`, and its answer at the end. With an answer the cell is `--ink-3` too. The open one is on `--pick` in 600. No orange here, because a list full of it says nothing. From 11 findings on there are two dropdowns to filter |
| The open finding | Its name, what is wrong and why it matters, the formula it should be going by the cells around it, and how to get there. What is in the cell only shows when values are kept. Then "It's fine" and "Has to be fixed", which look the same, because neither is the better answer. "Why is it fine?" comes after the first one |
| "All 6 like this" | A `Menu` under the answers, with the same two |
| After an answer | The next one opens in the same place, so the pointer can stay where it is. The second half of a double click does nothing. After a reason there is "Next finding". After the last answer the focus goes to the finding itself, so one Enter too many takes nothing back. The line under that heading always has words, so nothing moves up at the first answer |

| State | What shows |
|---|---|
| Nothing yet | The button, and one line where the findings come |
| Reading | "Reading your workbook..." and "Stop" in the place of the button. The page still works |
| Refused | A `--warn-ink` line under the button. What was there stays |
| Partly read | A "!" with what wasn't read, in "The file" |
| A newer version | What is new comes first with "New". What was fixed leaves the list for a folded "Gone in this version" at the end. One with an answer that wasn't found has "not found again", and "It was fixed" beside its answers |
| Another workbook | A question with three plain buttons, under the button |
| Nothing found | "The tool found none of its 12 things. That doesn't mean that the numbers are right.", and the folded list of the 12. A filter that gives nothing has "Show all 60" |

## The formula converter

What somebody gives is on the left, and what they get on the right, from a part of 920px on. Below that, one column in the same order. What to notice: first the result, then what differs, and the cells that still need a name.

| Part | How it looks |
|---|---|
| "The formula" | The field with a formula of the formula explainer, and under it "From" and "To". The cell somebody types about is marked in it with `--pick` |
| "What each cell is" | "Table", and a `ChecksTable` with one fixed row for each cell. A lookup has "The table it looks in" with rows of its own. It only shows when the cells matter: not from one sheet program to another. With all cells named it starts folded where there is one column |
| "The result" | Code, with "Copy" and the line that nobody ran it. "I tried it" and "How" are under it |
| "What differs" | One paragraph for each difference, with its name in 600 and an example under it in 13px `--ink-3`. No sign and no color, because these aren't mistakes. Nothing folds. After "I have looked at these" it is all in `--ink-3` |

| State | What shows |
|---|---|
| Nothing yet | The field with its example, and one quiet line where the result comes |
| It can't be read | The place in the formula, a `--warn-ink` line under it, and no result |
| No equal | A "!" with the part and the reason, and what can be done. Also there, no half result |
| Cells without a name | Which one is asked for, in the bar. The result comes when all have one |
| While somebody types | The result follows after a short rest. What goes away on the right leaves its room until the focus leaves the left, so no field moves |

On a phone the first cell without an answer is open, and Enter goes to the next one.

## The prompt checker

Two sides, as in `TwoSides`. Findings have no orange, because a list full of it says nothing. At rest the page has two text colors.

| Part | Look |
|---|---|
| "The prompt" | A 16px heading with "Copy" at its end, "What is it for?" above the box, so it doesn't move while the box grows, and the box. Under it, in 13px `--ink-3`, that the prompt is saved here and never sent |
| "How it was read" | Folded, with the number of each part beside it. Open: each part with its kind in 13px `--ink-3`, in a list that scrolls by itself |
| "What was found" | `OpenLines`. In an open one: why it matters, "What to add" in a `CodeBox` in the body font, and plain buttons: "Add to the prompt", "Show it" and `FineBecause`. Under the list always that these are written rules |
| The prompt with its marks | A quiet mark under the words of each finding, and a full one after "Show it". None under what is kept |
| "What you kept" | Folded, with the number. Not there at zero |

- While somebody types, the marks go and the findings wait until the typing rests. A change by a button shows at once.
- After words with a gap are added, the gap is selected, so typing takes its place. Without a gap, the next finding opens and has the focus.

## Safe to paste

Two sides, as in `TwoSides`, and under them "The text to copy" and "Put them back" over the full width. No orange: what waits for a choice is normal work.

| Part | Look |
|---|---|
| "Your text" | A 16px heading with "Clear everything" at its end, 13px `--ink-3` that it is never saved, and the box. Under the box, in the part that stays in view, one line for where the cursor is: "Hide this too" for marked words, or what is marked there and "Change it". Then the language, 13px `--ink-3` |
| "What was found" | Two `OpenLines` of values: "To choose", with its first line open, and "Replaced and left", all closed. In an open line: "Replace", "Leave it", "Same as" and "Show it", as plain buttons. The end of a row has its made-up word from the start, or "Left". Two buttons answer all that is open. Under them how many names the rules find, 13px `--ink-3`, and "Add a word to hide" |
| "The text to copy" | "Copy the text" is there, and off, until everything has a choice. Then the text in a `CodeBox` in the body font, what was replaced in one line, and always the line to read it yourself. With a key or password in it, a line in normal ink on making a new one. Last, folded, "What this doesn't look for" |
| "Put them back" | Folded, also after copying, because the answer comes later. The bar at the bottom opens it. The answer at the left, and the real values at the right, with a line for each word that couldn't be put back: the words, 64px for the line number, and its buttons at the end. Under 700px the buttons go under the words |
| "Words of your own" | A `SheetTable` and the checkbox "Keep these words on this device" |

- After a choice the next open line has the focus, and after the last one "The text to copy".
- The note about the title stands 4px under it.
- A text that is pasted or dropped in the title goes to "Your text", because the title is saved and the text never is. That is a text with more than one line, one that is too long for a title, and one with something private in it. When "Your text" has something in it already, a line says that nothing was added.
- The whole tool asks the browser not to translate it and not to check the spelling.

## AI answer checker

One column over the full width, because a claim needs room. No orange: a claim that waits for a check is normal work.

| Part | Look |
|---|---|
| "The answer" | The box, in the body font, and under it in 13px `--ink-3` that it is saved here and never sent. Then "Find the claims", plain. It folds to one line with its number of characters once there are claims |
| "The claims" | A `SheetTable`. Under the words of a claim why it came up, 13px `--ink-3`, then each finding or question in `--ink` with its answers as plain buttons. An open row has "Join with the next" beside "Delete" |
| "What was found" | A line for each open finding: the number of the claim in `--ink-3` and its name. It leads to the field that answers it. Under the list always that these are written rules |
| "What you can copy" | A `ResultBox` with "Copy what was checked" at its end, and the note in a `CodeBox` in the body font |

- A result is never filled in by itself, and nothing is called true or verified. It says "You found this right".
- After "Find the claims" the focus is on "If it's wrong" of the first new one.
- When the words of a claim change, its result is empty at once. The line under it offers the old one back.

## Agent instructions writer

One column. It is a form, so it looks like one: fields, one table for the steps, two short lists, and the files. No orange: a step that waits for a stop is normal work.

| Part | Look |
|---|---|
| "What it is" | `SheetFields`, always open. Under "Name" the title as a name, to take with one press |
| "The steps" | A `SheetTable` in order, with "Step", "How do you see that it worked?" and "Stop first". The last shows only when a step needs one. "Can it be undone?" waits in the open row, because most steps don't need it |
| Under a step | The question in `--ink`, a stop to use in `--ink-3`, and "Use this". Only the first step without a stop has the four other answers too, so ten steps don't give fifty buttons. Other findings are one line in `--ink-3` |
| "What it may never do", "When to stop and ask" | Two tables of one column |
| "What was found" | `FoundToKeep`. A missing stop isn't in it, because it stands under its step and in the bar |
| "Your files" | A `ResultBox`. The text in a `CodeBox` with "Copy the instructions", then the two downloads side by side from 700px, each with its lines in 13px `--ink-3`. Before all is there, one line says what comes first, and the buttons are off |

- The tool asks and doesn't claim: "Does step 4 send something?" It says that it can't be undone only after the visitor did.
- A key that was found is never repeated on the page.

## AI fit check

One column of fields, as in a form, with three lists beside each other in the middle. Nothing in it has a color of its own, and nothing counts the lines, so no side looks like the winner.

| Part | Look |
|---|---|
| "The job" | Four fields under each other |
| "Eight questions" | A dropdown for each, with its hint in 13px `--ink-3` always in view, because the hint says what counts as "Partly". "Who pays for it?" stands beside "What does a mistake cost?" |
| "What speaks for and against" | Folds. First the line about laws in `--ink`, when it is about a person. Then "These lists don't decide." Then the three lists side by side from 900px of page, and under each other below that, each with a 600 heading. A line is `--ink`, and under it in 13px `--ink-3` the question that it comes from. A `--line` between lines |
| "A smaller first step" | The field, and under it at most three suggestions with "Use this" |
| "The decision" | Fields. "Who checks it" is there only when it is needed, and then before "Who decided" |
| The list of jobs | "Look again" behind the title in 13px `--ink-3`, when the day has passed |

- "I don't know" is a full answer. It gets no warning and no other color.
- No orange anywhere: an answer that speaks against AI isn't wrong.

## AI test set builder

Two plain tables, and between them one question at a time to judge. What to notice: first the questions, then the one that is being judged, then the result of a version.

| Part | Look |
|---|---|
| "The questions" | `SheetTable`. A closed question that was never opened is covered: "Closed until the end" in `--ink-3` in place of its texts, until its row is unfolded |
| "What was found" | `FoundList`. What is about the whole set comes first, without a number, with one reason for all of it. Each other row has "Go to it" |
| "Closed questions" | One line with how many are closed and when they were opened, and under it, 13px `--ink-3`, that it is a habit and no lock. Opening them asks first, in a `Notice` |
| "Results" | `SheetTable` of versions. Under it a `Folded` for each, the newest first and open, with its result behind the name in 13px |
| Judging | `OpenLines`. At the end of a line "no result yet", "right in all 3 tries", "sometimes right, 2 of 3" or "not right", all `--ink-3`. In the open line what a good answer must have and may never have, with a pasted answer beside it from 700px. "Right", "Partly" and "Wrong" are plain and look the same. After a press the next question opens, with the focus on its line |
| The numbers | Lines of `--ink` and a `ResultTable` by kind. Under 5 questions "too few to say" in place of a percentage. What got worse and better are numbers that go to their question |
| "The questions for your AI" | `ResultBox`, three plain buttons, each with its line under it |

- No number is called good or bad, and worse isn't orange.
- Pasted answers are on the page only, and a line above them says so.

## AI feature requirements

One table of answers and one of risks, and the finished list under them. What to notice: first the answers, then the question that has no answer yet, then the list.

| Part | Look |
|---|---|
| "The 13 topics" | While there are no topics: a `ResultBox` with their names and questions, and one button that adds them |
| "What should happen" | `SheetTable`. The question of a topic is a 13px `--ink-3` line under its row until that has an answer, and stays until the visitor has left the row. A finished table has no such lines. A topic of one's own has a field for its name in place of the dropdown |
| "What was found" | `FoundList`, orange until there is a reason, each with "Go to it" |
| "Known risks" | `Folded`, with "3 of 10 answered" on its line. In it a `ChecksTable` with `fixed` rows: the code and name in `--ink`, and under it the question in 13px `--ink-3`. A risk that a topic answers has no fields, only a line that says so. Risks of an older list have a table of their own under it. The credit is last, in 13px `--ink-3`. Its two links stand in a sentence, so they are smaller than 44px on a phone |
| "The requirements" | `TextResult`, a numbered paragraph each, and the open questions as a list. The two files are under one "Download" |

- No risk and no answer has a color for good or bad.

## AI cost estimator

The business case with fixed rows: nobody adds or deletes a guess. Shared parts do the rest.

| Part | What it is |
| --- | --- |
| "Your guesses" | `Guesses`: a `ChecksTable` with `fixed`. The name of a guess in `--ink`, and under it its unit in 13px `--ink-3`. "Low", "Likely", "High" and "Where it comes from". Only the guesses that count are there. One that doesn't count anymore stays while it has text of the visitor, and says why it doesn't count. For each person, "Uses" comes under the minutes that it waits for |
| The line under a guess | 13px `--ink-3`. In a wide table it always shows, because that row has no more to open. On a phone it shows in the open row. What is wrong is in `--warn-ink` |
| "The time to check", "The prices" | `SheetFields`. Only the fields that count show |
| "What it costs" | `ResultBox` with a `ResultTable` and "Copy table". The currency is the first heading, so the cells are plain numbers. No row stands out. Nothing is there until all of it can be worked out |
| "What isn't in it", "How this was worked out" | `Folded`, closed |
| "Which guess matters most" | `ResultBox` with a numbered list of sentences. No table, because for the cache the low share gives the high cost |

## The SQL translator

What someone gives is on the left, and what the tool makes of it on the right, in both directions. What to notice: first their query or question, then what it became, then the one thing that is next. It has no colors, sizes or styles of its own.

The live site has "From SQL" only, and nothing there tells of the other direction. There the empty state has one button, "Start your first translation", and "New translation" starts one without a menu. Everything under "From words" is in previews.

### Starting one

| Where | What shows |
|---|---|
| Empty state | "I have SQL", filled, and "I have a question", plain. Then the samples, import and restore, as in every tool |
| Sidebar | "New", named "New translation", is a `Menu` with two choices: "I have SQL", with "Read what it does in plain words" under it, and "I have a question", with "Get the SQL" |
| After either | The page of that direction, with the title ready to type over. On a phone the focus is on the page, so the keyboard stays away. The list shows no direction, because the status says it |

### The two sides

| Room for the page | Sides |
|---|---|
| 900px and up, so also in a window of 1280px | Two, 32px between them. From SQL: 9 parts query, 11 parts words. The query stays in view, 16px from the top, while the words scroll. From words: two equal sides, and neither stays |
| Less | One column, in the order of the tables below, 24px between the parts |

A side is there from the start, with a line in `--ink-3` while it is empty, so nothing moves when it fills.

### From SQL

| Part | How it looks |
|---|---|
| "The query" | `QueryBox` with its line numbers, 13px `--ink-3`, in a 36px column that scrolls along and isn't read out. As tall as its lines, from 12 to 28, or from 6 to 12 under 700px, and never taller than the window less the `NextBar`. Under it "It stays in this browser, and is never run.", then "Database", 200px wide |
| "In plain words" | A `ResultBox`. Each thing it says is a line of 14px `--ink`, with its lines at the end, such as "Lines 4 to 5", as a 13px `Button`. 12px between them |
| 1. "In one sentence" | A 13px `--ink-3` label, the sentence, and under it the one that starts with "One row is", without a label of its own |
| 2. "Step by step" | A 13px label and a numbered list, its numbers 13px `--ink-3`. The steps of a query inside a step are under it without numbers, 16px in, with a `--line` on their left. With more than 12 steps in all they start folded, as "Its 4 steps" with an arrow, but not where a part can't be explained. Deeper than two levels they are always folded |
| 3. "Easy to miss" | A 13px label and a list without marks. The line about the query checker is the note of the `ResultBox` |

**Pressing "Lines 4 to 5"** puts a `--pick` band behind those lines, with their numbers in `--ink`, 600, and scrolls the box to them. The button is on `--pick` with `aria-pressed`, and its name is "Show lines 4 to 5 in the query". One press is marked at a time. The same press again, or a change to the query, takes it away. Text is never selected and the box doesn't get the focus, because that opens the keyboard of a phone.

- With the box in view, the focus stays on the button, and "Lines 4 to 5 are marked in the query." is read out.
- With the box out of view, as on a phone, the page goes to it. "Back to where you were", a plain button, takes the place of the line under the box and gets the focus. It goes back to the button that was pressed, and then the line is there again. The band stays.
- "Go to line 4" in the `NextBar` marks the line too, but puts the cursor at its start, because that is a line to change.

| State | What shows |
|---|---|
| No query | The example in the box. On the right: "Paste a query, and read here what it does." |
| A quote, comment or parenthesis stays open | The number of its line in `--warn-ink`, 600. On the right only "Nothing can be explained until the quote on line 4 is closed." in `--ink-3` |
| Not SQL | On the right: "Nothing can be explained, because this doesn't look like SQL." |
| A part that can't be explained | In its place among the steps: the part in 13px code, and under it the "!" and "I can't explain this part." in `--warn-ink`. Where the sentence or "One row is" would be, one line in `--ink-3`: "The one sentence is left out, because line 7 could change it." |
| A change without WHERE | First of all, above every label: the "!" and "This deletes every row of orders." in `--warn-ink`, 600, with its line. Not on a fill. It is there once for each such statement |
| Several statements | Each has "Statement 2 of 3" as a 14px, 600 heading that folds, and under it its sentence, always in view. The first starts open, and one with a part that can't be explained. After 20, "Show 20 more" |
| Typing | The words follow when typing rests for 400ms. Until then the old ones stay |
| Too long | The line of the query checker, in `--warn-ink` under the box |

### From words

| Part | How it looks |
|---|---|
| "Question" | A `TextField` at the top over both sides, at most `--read` wide, with "Database", 200px, at the end of its line, or under it in one column. So one word can be changed without scrolling |
| "How I read it", left | A `ResultBox` with a line for each part, a `--line` between them: the visitor's words, 34 percent wide, then what they became. An arrow means that it can be changed: a dropdown that shows its chosen words, first the tool's own reading, last "None of these". Without another reading it is plain text, without an arrow. A reason is in 13px `--ink-3` under it: "You call it that", "From March 1, 2027", "You chose this". At the end "Not needed: show me, the" in 13px `--ink-3` |
| "What I decided for you", left | A 14px, 600 heading and a sentence on each line, `--ink`, without marks. Not there when nothing was decided |
| "The SQL", right | A 16px heading that doesn't fold, "Copy SQL" on its line, and a `CodeBox` with line numbers. Under it, in 13px `--ink-3`, "Try it on a small part first. It was written from rules, and never run." and, where it holds, "This tool never tried its SQL on MySQL." |
| "Explain this SQL", right | One closed line, 14px, 600, with an arrow. It opens to the words of "In plain words", with the lines marked in the SQL above it |
| "A prompt for your own AI", right | The same kind of line. It opens to the line about names and values, "Copy a prompt for your own AI", plain, and the whole prompt, wrapped and as tall as it is, never in a box that scrolls. So nobody copies what they couldn't see. There with a question and a table |
| "Your tables", under both sides | One line with the names of the tables, and an arrow. It starts open when the tables are missing or wrong as the translation opens, and otherwise folded. It never folds by itself. A "Go to" opens it |

Without a question or a table with a column, "How I read it" and "The SQL" aren't there, and "Your tables" is right under the question.

**"Your tables", open:** the hint "List the tables that the answer is in, or paste CREATE TABLE under "Add several at once". A few words are enough. Don't paste rows of data.", then two `SheetTable`s with 14px, 600 headings:

| Table | Columns |
|---|---|
| "Tables" | Table, One row is, Also called |
| "Columns", there once there is a table | Table (dropdown), Column, Type, Key, Links to, and with `below` Also called and Values it can have. From 1440px all of them fit. In less room "Values it can have" is a quiet line under the row. "Links to" doesn't apply to a date, a time or a yes or no, and "Values it can have" only to text and other. In stacked rows the column is first, and the quiet line has the table and the type |

- Both "Add several at once" boxes take `CREATE TABLE`, and fill in both tables. The first takes a list of tables too, the second a list of columns, which go to the last table. Undo takes back all of it.
- A new column starts with the table of the one above it.
- A key of several columns is in a 13px `--ink-3` line under the columns: "order_lines has a key of two columns, order_id and line. They are unique only together. One of them alone can repeat."

| State | What shows |
|---|---|
| It asks something | Above the list, one question at a time, on `--ground` with a 2px `--field-line` on its left, as a `Notice` that isn't an alert: the question, then its choices and "None of these" as plain buttons that wrap. In the list that part says "Asked above", and a later one "Asked next", in `--ink-3`. After an answer the focus goes to the next question, or else to that part in the list, which is a dropdown with the same choices |
| A word isn't understood | In its line the "!" and "I don't know this word." in `--warn-ink`. After "None of these" the dropdown is there too, to choose again. A word that needs a choice the tool can't offer says "Say this another way." |
| "Your tables" isn't right | "How I read it" has one line in `--ink-3`: "Nothing is read until "Your tables" is right." |
| Too much | In its line the "!" and "The tool can't do this yet." in `--warn-ink`. On the right, under "The SQL", why, and what else it can't do. The prompt starts open. "Go to the prompt" in the `NextBar` is the filled button, and puts the focus on the plain "Copy a prompt for your own AI" |
| No SQL for another reason | Under "The SQL" one line in `--ink-3`: "The SQL comes when every word is clear.", or why there is none. No box, and "Copy SQL" isn't available |
| Typing the question | At the first letter the SQL goes and "Copy SQL" isn't available. The box keeps its height. When typing rests for 400ms, everything follows at once |
| Typing in "Your tables" | What is above changes too. The page scrolls by the same amount, so the field stays where it is |

### Keyboard and a phone

- Tab goes as the page reads, the left side first: query, "Database", then the words with their lines. From words: question, "Database", "How I read it", "The SQL", "Your tables".
- Enter in the question goes to "Database". In the query it is a new line, and Tab leaves the box.
- At 390px a "Lines 4 to 5" stays at the end of its line and is 44px tall. The parts of a question stay in two columns. Code scrolls in its own box, with its numbers in place.
- With `forced-colors` the marked lines have an edge.

## Icon and share image

- The icon is a white workbench on an `--accent` square, drawn so its legs and crossbar also read as an "A". It lives in `public/icon.svg`, with PNG copies for browsers and phones that need them.
- The share image is `public/share.png`, 1200 by 630, one for every page: the icon and name, one line on what the site is, and the library book story with its three checks. It uses the site's own font and colors.
- Signs on the site are drawn, 16px, in the color of the text beside them: arrow, check, hollow dot, "!" in a circle, three dots. No emoji.

## Wording in the interface

- Sentence case everywhere. No all caps.
- Buttons say what happens: "Copy as Markdown", "Add an edge case". Never "Submit" or "OK".
- Status lines are plain: "Ready", "Needs an edge case", "Nothing refused yet".
- No em dashes. Use a period or a comma.
- The privacy line is on every screen: "Your work stays on this device".

## Accessibility

- Real `button`, `a`, `input` and `label` elements. Nothing is clickable only as a `div`: where a press on a closed row unfolds it, its number is a button that does the same.
- Everything works by keyboard, with a visible focus ring (2px, 2px offset, or 2px inside where something is right beside it, as in a row or a list) in `--accent`, and in `--ink-on-accent` on the `Toast`.
- What Tab reaches is fully in view, with its ring, and clear of the headings above, and the `NextBar` and `Toast` below. `useWholeFocus` does this, and so does the button in the `NextBar`.
- An empty field has its prompt and its label for a screen reader also while the prompt doesn't show.
- Where a device has its own colors (`forced-colors`), fields and the open item keep an edge.
- Everything to press is at least 44px under 700px.
- Respect `prefers-reduced-motion`. Motion is limited to showing what just changed: an arrow that turns, 120ms.
