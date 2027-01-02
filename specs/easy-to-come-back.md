# Spec: Easy to come back to

Part of the site, not a tool: `easy-to-come-back`
Status: approved 2026-12-27

## Purpose

Helps someone who used a tool once find their way back to it, on this computer or on the next one. The point of view: work that you can't find again, or can't take with you, was never really saved.

It isn't a tool, so it has no items, no Import section of its own and no agent instructions. What it adds sits on the home page, on one new page called "Your work", and in every tool.

## What the visitor can do

1. Download one backup file of everything they saved, in every tool.
2. Restore that file, here or on another computer. It only adds.
3. See on the home page what they opened last, in any tool, and go straight back to it.
4. Pin the tools they use most.
5. Type what they need to do in their own words, and get the tools that fit.
6. Say what is missing on the site.
7. Open the site and use every tool without the internet, after the first visit.
8. Drag a file onto any tool to import it.

## Data

Saved under the key `aw:home:v1`. It has no titles and no words from anyone's work, only which tool and which item.

```
{
  "pins": ["the id of a tool, in the order they were pinned"],
  "opened": [
    {
      "tool": "the id of a tool",
      "item": "the id of an item in it",
      "at": "ISO date and time"
    }
  ]
}
```

At most 20 are kept under "opened", the last one first. Each item is in it once.

The backup file is JSON, and is called `analyst-workbench-backup-2027-03-14.json`, with the day it was made:

```
{
  "analystWorkbench": "backup",
  "version": 1,
  "madeAt": "ISO date and time",
  "pins": ["the id of a tool"],
  "tools": {
    "[tool-id]": "what that tool has saved, as it is under its own key"
  }
}
```

## Rules

### R1. What is in the backup

- Everything saved in every tool that opens on this site, and the pins. A tool that isn't on the live site yet is in it wherever the tool opens, such as in a preview.
- Not in it: the samples, because every browser has them, what was opened last, because it is about this device, and the files themselves that were opened in a tool, because those are never saved. Some tools do save parts of such a file, such as the names in a column that is cleaned, so those are in it. The page says all of this. (Corrected during the build: the first words said that nothing of an opened file is in it, which wasn't true.)
- Saved work that can't be read is not in the backup. The page names the tool, and says that its old file can be downloaded in the tool itself. The rest is still in the backup.
- With nothing saved in any tool there is nothing to download. The button isn't there, and a line says "Nothing is saved yet."
- Before the button the page says how much it is, such as "12 things in 5 tools".
- A line says: "The file holds everything you typed, so keep it where you keep your other work." It isn't encrypted.

### R2. Restoring

- "Restore from a backup" takes a file that R1 made. It never changes, replaces or deletes anything that is here. That differs from "Restore backup" inside a tool, which replaces and asks first. That one stays as it is.
- A preview comes first: for each tool, how many things will be added, how many are here already, and anything that can't be restored with the reason. Nothing is saved until the visitor presses "Add 12 things" (the real number).
- **Already here:** a thing with exactly the same contents as one in that tool, whatever the ids are. Ids of the thing, of its rows and of what a row points to are left out of the comparison: a row that points to the second lane is the same as another that points to the second lane. When it was changed doesn't count either. It isn't added again. So the same file can be restored twice without doubles.
- It is compared only with what was here before the restore. Two things that are exactly alike in the file both come in, when neither is here. With one of them here, one comes in.
- **Here, but changed since:** the one in the backup is added too, with the same title. The preview says "2 of these are here in another version. You will have both."
- What is added gets new ids and goes to the end of the list of its tool. In that tool, the item that was open stays open. In an empty tool the first one opens.
- Pins from the file are added after the ones that are here, up to 8 in all. The preview names the ones that don't fit.
- **A tool whose saved work here can't be read** is left alone. The preview names it, and says to download its old file in the tool and start again there first. The rest can be restored.
- **All or nothing.** If the browser has no room for all of it, everything is put back as it was, and a message says so.
- "Undo" takes the whole restore back for 8 seconds, with the pins, as after an import. It goes away when any tool's work has changed since.
- A tool that is open in another tab stops saving and asks which work to keep, as it does today.
- Work from an older version of the site opens, as a tool's own backup does. A file made by a newer version, with a tool or a part that this site doesn't know, is not guessed at: that tool is named and left out, and the rest is offered.
- A tool's own backup file is not taken here. The message names the button in that tool. Any other file is refused with "This isn't a backup of Analyst Workbench."
- Files over 60 MB are refused. A browser holds about 5 MB for a site, so a real one is far smaller.
- The file is read in the browser and never uploaded. Nothing in it can run as code.

### R3. Your work on the home page

- It shows only when there is something in it: a pinned tool, or an item that was opened and still exists. A first visitor sees the home page as it is today.
- **Opened last:** up to 5 items, the last one first, from any tool. Each shows its title, the name of its tool and when it was last opened, such as "Today", "Yesterday" or "March 14". Pressing it opens the tool with that item open.
- An item counts as opened when it shows in the editor. Samples never count.
- Titles are read from the tool's own saved work at that moment. So a new title shows at once, and a deleted item is gone at once.
- **Pinned:** up to 8 tools, in the order they were pinned. A tool is pinned and unpinned with "Pin to the home page" and "Unpin from the home page" in the menu above its items. With 8 pinned, a ninth is refused with "You have 8 pinned tools. Unpin one first."
- A link "All your work" goes to the page in R4.
- A tool has that menu once there is something in it, so a tool is pinned from then on.
- When what is saved under `aw:home:v1` can't be read, the home page shows without this part. No other work depends on it.

### R4. The page "Your work"

At `/your-work`. It has, for every tool with work in it, the name of the tool and its items by title, newest first. Pressing one opens it. Above the list are "Download a backup of everything" and "Restore from a backup". Nothing can be changed or deleted here: that is done in the tool.

It is reached with "Your work" in the first line of the home page, next to Guides and Templates. That link is always there, also on a first visit, because someone on a new computer needs it most. "Made by Chad Wambles" moves from that line to the end of the home page, so there is not one more thing to press in view. The menu of every tool with work in it has "Back up everything", which goes there too. On a browser without any work, it says what the page is for and offers "Restore from a backup" first, because that is what someone on a new computer came for.

### R5. What do you need to do?

- The field "Find a tool" on the home page becomes "What do you need to do?". It is the same one field, so nothing is added. It shows an example in gray: "compare two versions of a file".
- It works from written rules, not AI, and the visitor's words are not saved or sent. The page never says that it understands.
- Each tool has a list of needs in `src/tools/needs.js`: the words people use for it, such as "two versions", "what changed" and "difference" for the file comparer. Common words such as "I", "need" and "how" don't count. Endings don't matter, so "comparing" finds "compare". One wrong or missing letter in a word of five letters or more still finds it.
- A tool is better when more of the words fit it, and when they are words that few tools have. The name of a tool always comes first: typing "risk log" gives the risk log on top.
- It shows at most 5 tools, the best one first, each with its line of description. It never says that one is right.
- When nothing fits: "No tool fits those words. Try others, or look through the list.", then "Tell me what's missing".
- The sidebar's "Find a tool" uses the same rules.
- A tool that is "Coming soon" can be found, says so, and doesn't open, as in the list.
- **How well it finds is measured** with needs written by somebody who never saw the rules, two for each tool. Half are for building, and half stay closed until milestone 62 is nearly done. If less than 70 percent of the closed half has the right tool in the first three, the words are improved, and a new closed half is written and used. The first number is in the report too.

### R6. Tell me what's missing

- A link that opens a new issue for this project at GitHub, in a new tab. The address is the same for every visitor and on every page. It holds nothing from anyone's work, not which tool they were in, and not what they typed in the field of R5.
- Beside it: "Opens GitHub. You need an account there, and everyone can read what you write, so leave out anything from your work."
- The issue starts with three questions: what you need to do, how you do it now, and what would make it easier.
- GitHub doesn't get the address of the page the visitor came from.
- It is on the "Your work" page, on the About page, and where nothing fits in R5.

### R7. Without the internet

- On the first visit, after the page is there, the browser downloads the whole site in the background: about 1.5 MB. From then on every page opens without the internet, also the guides, templates and samples, and tools that were never opened before.
- The files come from this site only. What a visitor saved, typed or opened never goes into that copy.
- **Never mixed:** each version of the site is one complete copy. A page that was opened in a version gets every part from that version, also when a newer one has come in the meantime.
- **A new version:** when there is internet, the site looks for one each time a page is loaded. It is downloaded in the background as a whole, or not at all. The page that is open stays as it is. The next page that is loaded is in the new version. So someone can see the old version once after a change.
- **Nothing is lost:** a new version never reloads a page by itself, and saved work is not part of the copy, so changing the copy can't touch it. Work that an older version saved opens in the newer one. If an older page is still open in another tab, the rule for two tabs decides.
- When a part can't be loaded, the page says "This part didn't load. Refresh the page to try again." and not a white page. "Your work is saved." comes before that only when it is. When saving failed, it says to copy or download the work first.
- Where a browser doesn't allow this, such as a private window in some browsers, the site works as it does today, with the internet.
- An address that doesn't exist shows "Page not found", also offline. "Tell me what's missing" says that it needs the internet when there is none.
- There is a way to switch this off for everyone, by publishing the site with it off. The next visit then removes the copy, and leaves saved work alone.

### R8. Drag a file onto a tool

- Dropping a file anywhere on a tool does the same as choosing it with its "Import" button: the preview opens, and nothing is added until the visitor presses the button there. All the rules of that tool's import hold.
- While a file is over the page, one calm layer says "Drop it to import" with the tool's own word, such as "Drop it to import stories". Nothing shows before that, so no screen gets busier.
- The button stays. Dragging is never the only way.
- Five tools also open a file of data: the CSV inspector, file comparer, CSV masker, category cleaner and backlog health check. There, a file that is dropped on the box with "Open a CSV file" is opened as data, as that button does. Anywhere else it is imported. While a file is over the page, both places say what they do. The file comparer has a box for each of its two files.
- One file at a time. With more, nothing happens and a message says so. A folder, a link, a picture or a piece of text is not taken.
- A backup is never restored by dropping it, because that can replace work. The message names the button that does it.
- A file that is dropped where no tool takes it, such as on the home page, does nothing. The browser never leaves the page to show the file, because that would look like losing work.
- With an import preview open, a dropped file takes the place of the one in the preview.

### R9. Every tool has all of this

A new tool gets the backup, "Your work" and "What do you need to do?" by being described once. Tests go through every tool in `src/tools/registry.js`, also the ones that are "Coming soon", and fail when one is missing from any of the three.

## Screens

`ui-designer` designs these before they are built. These limits hold:

- **Home, first visit:** the same as today, with the words of the one field changed, and "Your work" in the first line in the place of "Made by Chad Wambles". At most 23 things to press (22 with the eight headings of the live site) or fill in at 1440px, as counted by `e2e/calm.spec.js`.
- **Home, with work:** "Your work" comes in. The site's own things to press stay at 23 or fewer, or 22 with the eight headings of the live site. The visitor's own items and pinned tools are not counted, because they put those there. One screen of 1440 by 900 still shows the field and the headings of the tools.
- **At 390px:** "Your work" is above the list of headings, with 3 items and a link to the rest. No sideways scroll.
- No badge, no dot, no reminder and no message that comes by itself.

## Acceptance criteria

### Back up everything (step 62.4)

- **AC-1 (allows)** Given work in every tool, when I choose "Download a backup of everything", then I get one file with all of it, and its name has today's date.
- **AC-2 (allows)** Given that file and an empty browser, when I restore it, then every tool has the same work as before, with nothing lost, and the pins are back.
- **AC-3 (refuses)** Given I have work, when I restore a backup, then everything I had is unchanged, and what was added comes after it.
- **AC-4 (edge)** Given work in every tool, also with rows that point to other rows, when I restore the same file twice, then the second time the preview says that everything is here already, and nothing is added.
- **AC-5 (edge)** Given an item that I changed after the backup, when I restore it, then I have both, and the preview said so.
- **AC-6 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-7 (allows)** Given I restored a backup, when I choose Undo within 8 seconds, then every tool is as it was. Given I changed something first, then Undo is not offered.
- **AC-8 (refuses)** Given the browser has no room for all of it, when I restore, then nothing is added in any tool, and a message says why.
- **AC-9 (refuses)** Given a picture, a broken file, a tool's own backup or a file from another site, when I choose it, then nothing changes and a message says what it is or what to do.
- **AC-10 (edge)** Given a backup with a tool that this site doesn't have, and one with a damaged item, then both are named and left out, and the rest can be added.
- **AC-11 (edge)** Given saved work in one tool that can't be read, when I make a backup, then that tool is named and the rest is in the file.
- **AC-12 (refuses)** Given I changed the samples of a tool, then they are not in the backup. Given no work at all, then there is no button, and a line says so.
- **AC-13 (edge)** Given a tool is open in another tab, when I restore, then that tab asks which work to keep and saves nothing over it.
- **AC-14 (refuses)** Given work in one tool here that can't be read, when I restore, then that tool is named and nothing is written over it, and the rest can be added.
- **AC-15 (edge)** Given two items that are exactly alike in the backup, when I restore it on an empty browser, then I have both.
- **AC-16 (allows)** Given an empty browser, when I start at the home page, then I get to "Restore from a backup" with one press.
- **AC-17 (edge)** Given pins here and in the backup that are more than 8 together, then the preview names the ones that don't come in, and Undo takes back those that did.
- **AC-18 (refuses)** Given a new tool in the registry that is not described for the backup, when the tests run, then they fail.

### Your work (step 62.5)

- **AC-19 (allows)** Given a first visit, then the home page has no list of work, and not more to press or fill in than before.
- **AC-20 (allows)** Given I opened items in three tools, when I go to the home page, then they are there with the last one first, each with its tool, and pressing one opens that item.
- **AC-21 (refuses)** Given 5 items and 8 pinned tools, then the site's own things to press on the home page are still 23 or fewer, or 22 with the eight headings of the live site, and one screen of 1440 by 900 has the field and the headings. At 390px there are 3 items and a link to the rest.
- **AC-22 (edge)** Given an item that was opened, when I rename it or delete it in its tool, then the home page has the new title, or doesn't have it.
- **AC-23 (allows)** Given a tool, when I pin it in its menu, then it is on the home page, also after a refresh. When I unpin it, it is gone.
- **AC-24 (refuses)** Given 8 pinned tools, when I pin another, then it is refused with the reason.
- **AC-25 (refuses)** Given I only looked at samples, then nothing of them is under "Your work".
- **AC-26 (allows)** Given work in several tools, when I open "Your work", then every item is there under its tool and opens when I press it.
- **AC-27 (edge)** Given what the home page saved can't be read, then the page opens without "Your work", and the work in the tools is all there.
- **AC-28 (refuses)** Given any use of the site, then what is saved under `aw:home:v1` has no title and no word that I typed.
- **AC-29 (refuses)** Given a new tool in the registry whose work doesn't show under "Your work", when the tests run, then they fail.

### What do you need to do? (step 62.6)

- **AC-30 (allows)** Given "compare two versions of a file", then the file comparer is on top. Given the name of any tool, then that tool is on top.
- **AC-31 (edge)** Given one wrong letter in a word of five letters or more, or another ending of any word, then the same tools are found.
- **AC-32 (refuses)** Given words that fit nothing, then a line says so and offers "Tell me what's missing", and no tool is shown as if it fits.
- **AC-33 (refuses)** Given I typed something, then it isn't saved, isn't in any address, and is gone after a refresh.
- **AC-34 (allows)** Given a tool that is "Coming soon", then its words find it, it says so, and it doesn't open.
- **AC-35 (allows)** Given the needs that somebody wrote without seeing the rules, in the half that stayed closed, then the right tool is in the first three for at least 70 percent.
- **AC-36 (refuses)** Given a tool in the registry without words, when the tests run, then they fail.

### Tell me what's missing (step 62.7)

- **AC-37 (allows)** Given "Tell me what's missing", then it opens a new issue for this project in a new tab, and the words beside it say that others can read it.
- **AC-38 (refuses)** Given I have work and typed a need, when I look at the link on any page, then its address is the same as on an empty browser. GitHub isn't told which page I came from.
- **AC-39 (allows)** Given the form for a new issue, then it has the three questions of R6 and says not to put work in it.

### Drag a file (step 62.8)

- **AC-40 (allows)** Given any tool and a CSV that it made, when I drop it on the page, then the same preview opens as with the button, and nothing is added yet.
- **AC-41 (allows)** Given the CSV inspector, when I drop a file on its file box, then it opens as data. When I drop its own export elsewhere on the page, then the import preview opens. The same holds for the other four tools with a file box.
- **AC-42 (refuses)** Given two files, a folder, a picture, a backup, or a file over the limit, when I drop it, then nothing changes and a message says why.
- **AC-43 (refuses)** Given the home page, when I drop a file on it, then the page stays as it is.
- **AC-44 (allows)** Given I drag a file over a tool and away again, then the layer comes and goes, and what I was typing is still there.
- **AC-45 (allows)** Given only a keyboard, then everything that dropping does can be done with a button.

### Without the internet (step 62.9)

- **AC-46 (allows)** Given one visit to any page, with the download in the background finished, when the internet goes away, then every page and every tool opens, also ones I never opened, and work is saved and comes back.
- **AC-47 (allows)** Given no internet, then exports, imports, templates, guides and pictures work.
- **AC-48 (edge)** Given a page is open and a new version comes, when I open another part of that page, then it is from the version I have. When I load a page after that, then all of it is new.
- **AC-49 (refuses)** Given I am typing when a new version comes, then the page doesn't reload, and every letter is saved.
- **AC-50 (edge)** Given the internet goes away halfway through downloading a new version, then the old one keeps working as a whole.
- **AC-51 (refuses)** Given planted words in every tool, then none of them is in the copy of the site that the browser keeps.
- **AC-52 (edge)** Given a browser that doesn't allow a copy, then the site works as before.
- **AC-53 (edge)** Given the site is published with this switched off, when I visit again, then the copy is gone and my work is still there.
- **AC-54 (refuses)** Given an address that doesn't exist, with and without the internet, then I see "Page not found".
- **AC-55 (edge)** Given a part of a page that can't be loaded, then a line says so and what I typed is saved. Given saving is blocked too, then it doesn't say that my work is saved.

### Use (step 62.10)

- **AC-56 (allows)** Given only a keyboard, then I can pin, open an item from the home page, back up, restore and undo.
- **AC-57 (allows)** Given a screen 390px wide and titles at their limit without a space, then the home page and "Your work" don't scroll sideways.
- **AC-58 (refuses)** Given a visit to every page, then no request goes to any other site.

## Out of scope

- Saving to a server, signing in, or moving work between devices without a file
- Reminders to make a backup, and backups that make themselves
- A password on the backup file
- Installing the site as an app
- Passing work from one tool to another
- Deleting or changing work from the home page
- Any AI on the site

## Decisions

Chosen as the simplest option that fits `PRODUCT.md`. The product owner approved them on 2026-12-27, and 70 percent instead of 90 in R5 and AC-35 on 2026-12-28.

| Question | Choice |
|---|---|
| What happens to an item that is here in another version? | Both are kept. Replacing could lose work, and leaving it out hides it |
| Does "Restore backup" in a tool stay? | Yes, as it is. It replaces, and asks first |
| Is what was opened last in the backup? | No. It is about this device. Pins are in it |
| Where does the pin go? | In the menu above the items, so no button is added to any screen |
| Does the search field say what somebody needs to a server? | No. It works from rules in the page |
| Is there a message when a new version is there? | No. The next page that is loaded has it |
| Where do the words on the issue live? | In a form in `.github/ISSUE_TEMPLATE`. GitHub shows it once it is on `main`. Until then the link opens an empty issue |
| Is it fine that "Tell me what's missing" needs a GitHub account? | Yes. The page says so, and that everyone can read it |
| May the first visit download 1.5 MB in the background? | Yes |
| Does "Made by Chad Wambles" move? | Yes, to the end of the home page, so "Your work" can be in the first line |
