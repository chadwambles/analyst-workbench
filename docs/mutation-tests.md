# Mutation tests: what is left, and why

`npm run mutation` changes the code in small ways, such as "more than" into "or equal", and checks that a logic test notices. The score is the share that was noticed. The floor for each tool is in `mutation-floors.json`, and never under 80.

Below is what no test notices, by tool, and why that is right. It names functions and not lines, because lines move. When a run lists something new, add a test for it, or a line here if a visitor could never see it.

## The backup, "Your work" and "What do you need to do?" (back)

- backup.js, planRestore, a tool whose part of the file holds nothing: the same words come from the check after it.
- backup.js, planRestore, whether the file has pins: only used when there is nothing else in the file.
- contents.js, an id that is not text: no tool lets such an item in.
- find.js, isAlmost, the early answers: the comparison after them gives the same. Two letters in the other order are looked at once more by the last line.
- find.js, the scores: how sure a guess is, and where the line is between shown and not shown. The sets of needs in needs-seen.json test the answers, and not each number.
- find.js, words of three letters, and words of five with a letter wrong: they give the same tools for every need that was tried.
- home.js, a tool without a list: an empty list and one with a wrong item both show nothing.

## User story writer

- import.js 143 (splitBy), 181 (storyFromSection, 3 changes): the fallback for text that does not match. Any other fallback does not match either, so the same problem is shown.
- import.js 165 (storyFromSection): the fallback for a story with no sentence. Any text that is not a sentence gives the same problem.
- logic.js 120 (nextStep): /^an? / without ^. The three case names all start with "a" or "an", so the first match is the same one.

## Test case generator

- Import, kindFrom (import.js): no trim. Both places that call it give it text without spaces around it.
- Import, partsFrom (import.js): set up, steps and expected start with other text. All three are always filled in after that, or the case is refused.
- Import, setFromSection (import.js): what is used when a line does not match. The first item is skipped, and any text that is not a case is refused in the same words.
- Import, setFromSection (import.js): a case in a set without a rule line. That set is refused, and only its title and the reason are shown.
- Import, setFromSection (import.js): no trim of the rule. The line and the spaces after "Rule:" are already trimmed.
- Import, importedSet (logic.js): the id and time of a set before it is added. addImported gives it real ones.
- Drafting, isSameRefusal and draftCases (logic.js): two checks for the same thing. Without one, the other still lets only the refusal through.
- Limits, readNumber (logic.js): a long minus sign anywhere. With one in the middle it is not a number either way.
- Limits, writeNumber (logic.js): zeros in front. The number is already written without them, so there is never one to take off.

## Traceability matrix

- logic.js, trace, the starting list of what points to a row: the change is to a list that the filter by kind leaves out again.
- logic.js, nextStep, taking the first gap of the row: gaps are found in the order of the statuses, so the first gap is always the one the status is about.
- logic.js, changeReference, the early return for the same reference: without it, the reference is replaced by itself, with the same result.
- logic.js, newRow, the values for parts that are not given (2 changes): every caller gives them.
- logic.js, changeReference, the links of a row without any (1): only checked for being too long, and neither value is.
- logic.js, importedMatrix, the empty id and time (2 changes): addImported replaces both.
- logic.js, plain, and import.js, findBadReference, capitals instead of small letters: both sides are compared in the same way.
- import.js, kindFrom, trim: the kind is already trimmed by both callers.
- import.js, withoutPeriod, trim: the line and its text are already trimmed, and toPlainText trims again.
- import.js, rowFromPoint, a period anywhere in "(no text yet)": there is no other period in those words.
- import.js, matrixFromSection, the list for a line that is not a row: such a line always has a problem, so the whole matrix is refused first.

## Data profile queries

- Status, checks: logic (plain) and paste (nameKey), upper for lowercase: same but for rare letters such as ß. logic (nextStep): a column with no name always has the label "Column N". logic (listChecks): items of "rows" has no labels to show, and any kind that is not a known one is written as "found".
- Import, ids: import (toFound), (tableFromSection): addImported replaces every id and date.
- Import, fallbacks: import (readChoices), (withoutSql), (withoutChecks), types (readType), values (isDate): the first value is never used, or is replaced before use.
- Import, cleaned again later: import (columnFromPoint, tableFromSection): later steps trim, drop empty parts, or show the problem first. import (plainName): only compared with "(no name yet)". import (withoutSql): the first line starts with ```, never with #.
- Import (readRows): could only take an apostrophe off a type, "needed", database or number, which stay unknown or group the same.
- Types (readType): only for a type no database has, such as "int unsigned x".
- Limits: values (readName, readRange, readTexts): trimmed before, or an open quote is a problem either way. values: a day that is too high always changes the month too. values (plainNumber): only gets text that is already a number. values (isAboveDate): "today" as the highest sorts after every date. values: this message is never shown.
- Import (withoutSql): how the marks at the start of a code block are read. It differs only for a line such as `x# y`, which no database or agent writes.
- Paste (addSeveral): an empty name is skipped again later. exports (joinLines): a match that starts with a quote also ends with one.
- Statement, reading: (tokenize, readColumn, readStatement): unused first values, or the same refusal by a later check. (readColumn): differs only for a type followed by "set" without "character", which no database has.
- Statement, keys: (readKey), (bareName), (readLaterKeys): differ only if an option after the key has the name of a column, or a key stands in a later statement that is not ALTER.

## Prioritization scorer

- import.js, readRows, every column read as one that Excel could change: the other columns hold the tool's own words, and the CSV never puts an apostrophe there. Only a hand-made file with '2 as an impact would be read instead of refused.
- import.js, rankingFromSection, the empty values used when the first line has a problem (4 changes), and the list of options when it has one (1): the ranking is refused with that problem, and its parts are not used.
- import.js, rankingFromSection, also checking the first paragraph for a label: text in front of its first label is already named, with the same words.
- import.js, rankingFromSection, leaving out lines that are not an option: such a line always has a problem, so the whole ranking is refused first.
- import.js, optionFromPoint, the period after "(no name yet)" (2 changes): the pattern for an option has already taken that period off.
- import.js, withoutOrder, the two starting values (2 changes): both are set again at the first table line, and a table before any heading is not read either way.
- logic.js, nextStep, the label when the problem is about no option (1), and isOption, the id of the example option (1): neither value is used.
- paste.js, addSeveral, whether a cell is the name or the reason (6 changes): readScore gives back text that is not a choice as it is, so both ways end the same.
- values.js, readConfidence, the start of the percent pattern: it always begins at the first character anyway.
- exports.js, csvRows, no order for MoSCoW (2 changes): MoSCoW has no scores, so its rank and score are empty either way.

## Stakeholder map

- import.js, readRows, every column read as one that Excel could change: the other columns hold only the tool's own words, which never start with a number, a sign or a month, so there is no apostrophe to take off.
- import.js, readLabels, trim of the text before the first label: that text never starts with a space, and is only used when it holds words.
- import.js, personFromPoint, the period after "(no name yet)" (2 changes): the pattern for a person has already taken that period off.
- import.js, mapFromSection, leaving out lines that are not a person: such a line always has a problem, so the whole map is refused before its people are used.
- import.js, withoutGroups, the two starting values (2 changes): both are set again at the first table line, and a table before any heading is not read either way.
- logic.js, isPerson, the id of the example person: only the names of its parts are used.
- values.js, plain, capitals instead of small letters: both sides are compared in the same way.

## Process map

- Import, toFound (import.js) and addSeveral (paste.js): 'ifNo' as empty text. readPlace only asks whether the part is "next", so the result is the same.
- Import, readRows (import.js): all columns as text that Excel changes. It would only also take an apostrophe off a step number, "next" or "if no". The tool never writes one there.
- Import, readLabels (import.js): no trim of the text before the first label. The text starts with a letter or is empty, and only empty or not is looked at, or a message that shows the whole line.
- Import, stepFromPoint (import.js): the period after "(no name yet)". The form of a step has already taken it off. It only differs for a name typed with odd extra periods, such as "(no name yet)..".
- Paste, withoutNumbers (paste.js): one space or more after a number, and a line with only a number. The name is trimmed later, and no cells is read as empty cells.
- Status, firstProblem (logic.js): "noEnd" always true. It adds index -1 to a problem of the whole map. Nothing reads the index there.
- restoreStep and hasSteps (logic.js): '' as other text. An empty arrow is emptied again, and only the names of the parts are used.
- Lanes, laneKey (flow.js): capitals instead of small letters for comparing. Only a few letters differ, such as the German sharp s. The spec does not say.
- Diagram, numberTracks (diagram.js): two lines that end at exactly the same height. It needs two heights to be equal, and the layout keeps them apart.
- Diagram, layOut (diagram.js): lists that start with something in them. Every place is filled before it is read.
- Diagram, layOut (diagram.js): "or equal". A step never goes to itself, and the same lane is handled before.

## KPI cards

- Import, oneLine (import.js): one line break instead of one or more. The spaces around it in the same pattern include the other line breaks.
- Import, readRows (import.js): all columns as text that Excel changes. The two that are added, change and missing, are never read.
- Import, readRows (import.js): ' or ' between missing columns. Only one column is required, so there is never a second name.
- CSV, isUnsafeNumber (logic.js): only differs for a number of 12 characters or more without one, so one with zeros in front, such as 000000001200. Excel drops the zeros and the value is the same.
- CSV, isUnsafeNumber (logic.js): a number that can be used is trimmed before it gets here.
- The change, changeWords (logic.js): "or equal". Two equal numbers have already said "Stay at".

## Readout builder

- import.js, readRows, every column read as one that Excel could change: the other columns hold only the tool's own words, so there is no apostrophe to take off.
- import.js, readoutsFromCsv, what to use without a title column: a file without that column is refused before this.
- import.js, toFound, the id of a fact, and the empty id and time of a readout (3 changes): addImported replaces all of them.
- import.js, readLabels, trim of the text before the first label: that text never starts with a space, and is only used when it holds words.
- import.js, factFromPoint, the period after "(no words yet)" (2 changes): the pattern for a fact has already taken that period off.
- import.js, readoutFromSection, leaving out lines that are not a fact: such a line always has a problem, so the whole readout is refused first.
- import.js and versions.js, oneLine, one line break instead of several (2 changes): the spaces around it are taken with it, and a line break counts as one.
- logic.js, plain, capitals instead of small letters: both meanings are compared in the same way.
- logic.js, countLabels, the ids of the counts (4 changes): never shown. They only tell the counts apart on screen.
- logic.js, countLabels, "word for the sponsor": can't happen. A copied version has a heading and a fact, so it has two words or more.
- logic.js, isFact, the id of the example fact: only the names of its parts are used.

## The shared engine (`src/lib/sheet`)

- in.js, toFound, the empty id and time, the ids of rows with another number, and every "" that is used when a cell is not there: addImported gives real ids, and a missing cell is read as empty in any case.
- in.js, oneLine, and out.js, keepSpaces, one line break instead of several (5 changes): the spaces around it are taken with it, and a line break counts as one.
- in.js, readRow, readChoice and the messages, no trim: the text is already one line without spaces around it.
- in.js, readRow, "or" instead of "and" for the number and the dot: without a dot there is no name, and the name is compared after that.
- in.js, tableOfRow, the short way for a tool with one table: the longer way gives the same answer.
- in.js, fromCsv, which columns may have an apostrophe in front: the others hold only the tool's own words.
- in.js, cellsOf, isTableLine, isRule and the headings, patterns without their start or end (17 changes): the line is already known to start with "|" or "#", and what comes before that is spaces.
- in.js, readHeader, "or equal" for the table that fits best: with the same number of columns that fit, both have a column that is not known, or the file could be either.
- in.js, itemFromLines, when a line counts as part of an item (3 changes): the next line of the same table says it too.
- out.js, isPlainNumber, "-0" without its question mark: "0" is in the first choice.
- out.js, keepSpaces, two spaces or one, and which pieces are text: a space has no marks to take off.
- out.js, toMarkdown, "No rows yet" when there are fields too: only when there are no rows, so it is true.
- out.js, csvColumns, a name that two tables share (2 changes): reading it as text is always safe.
- work.js, plain, capitals instead of small letters: both sides are compared in the same way.
- work.js, cutTitle and fit: a text is cut in the same place with or without the check in front of it.
- work.js, isObject: a text or a number has none of the parts that are looked for next.

## Requirement checker

- findings.js, sentenceAt and endsShort, patterns that are a little wider (5 changes): they only differ for a text that ends in the middle of a word.
- findings.js, grouped, capitals instead of small letters: both sides are compared in the same way.
- findings.js, isTwoNeeds, "or equal" for where the duty word starts: two words never start in the same place.
- findings.js, markedPieces, the order of the places (4 changes): they are found from the start of the text to its end, and one that lies in another is skipped.
- logic.js, firstGap, which finding of a kind is named: the first one is always of that kind.

## Decision table

- Nothing is left that a test could notice, apart from words that are read once.

## Status map

- diagram.js, layOut, "or equal" for where a move goes: a move to its own status is not drawn.
- diagram.js, layOut, a name with spaces around it: wrapping the text takes them off too.
- diagram.js, the line beside the boxes, another word than "in": it only changes how far a line is thought to run, by less than the height of a box.

## Access matrix

- logic.js, twice, the part that the callout goes to: the first part of a row is where it goes without one.

## Release forecaster

- forecast.js, the runs that are kept (6 changes): without them the same dates come out, only slower.
- forecast.js, canRun, a history of only zeros: no run ends then, so there are no dates either way.
- forecast.js, percentWords, exactly 1 percent: no forecast in the tests gives exactly 100 runs.
- forecast.js, dayWords, readNumber and the like, spaces around a number: they are taken off again when it is read.
- runs.js, seedFrom and randomFrom (9 changes): another way to draw is as good, as long as the same forecast gives the same dates. The tests compare the shares with exact chances, and other draws come as close.
- runs.js, readDate, a longer text with a date in it: it is no date for the browser either.
- The time limit, and the tests in other time zones, are left out of these runs only. The changes are counted while the code runs, which makes it slow, and they run where the time zone can't be set.

## Story splitter

- logic.js, the callout about a layer, spaces around its text: the callout shows it the same way.

## CSV inspector

- columns.js and inspect.js, "less than" into "or equal" where two values are the same: the first one is kept either way, or they show the same words.
- columns.js, closeColumn, the check on the kind before a question about it: the list it looks at is empty for the other kinds.
- columns.js, quoted and the key of a value, one space for more or capitals for small letters: both sides are changed in the same way.
- inspect.js, rowsOf and cellsWith, an end that is looked for one place further: there is nothing there.
- inspect.js, the lists and results that a step starts with: filled in before they are read.
- inspect.js, when the page gets a turn: a little sooner or later is as good. A test checks that it does get one.
- inspect.js, reading more than the first 500 characters to see if it is another kind of file: the pattern only looks at the start.
- logic.js and values.js, spaces around a text: a field shows it the same way, or they were taken off before.

## Field mapping

- fields.js and logic.js, spaces around a name, a length or a code: they are taken off again when they are read or shown.
- fields.js, isInCodeRule, the order of the longer codes and what takes their place (4 changes): only codes that are inside each other three deep could tell, and those give the same answer in the tests.
- fields.js, isCut, an old field without a length: nothing is shorter than nothing.
- logic.js, counts, the ids: only used to tell the counts apart on screen.

## Experiment planner

- logic.js and sample.js, spaces around a number or a name: they are taken off again when it is read or shown.
- sample.js, roundUp and round, the very small number: only there for numbers that a computer can't hold exactly. No plan in the tests lands on one.
- sample.js, whatItTakes, a change that is there twice: half of 0.01 is the only one, and the test for it finds the same row.
- sample.js, FEW, exactly 30 in each group: no change of two digits gives exactly 30 in the tests.
- logic.js, deed, one period or more at the end: "Stop..." is the same as "Stop" either way in the tests.

## Business case

- money.js and logic.js, spaces around a number or a name: they are taken off again when it is read or shown.
- money.js, a difference of exactly 0: a guess that ends at 0 does not decide whether it pays back in the tests.
- logic.js, "too large" and "too many digits": which of two messages somebody gets for a number that is refused either way.
- logic.js, the names of the columns that a message is about: the browser tests look at the callout, not at the name.

## Interview planner

- ask.js and logic.js, spaces around a text: they are taken off again when it is read or shown.
- ask.js, asksTwo, what is left in the place of words that were taken out: no question in the tests depends on it.
- logic.js, the names of the counts: only React uses them, to keep the counts apart.

## Data dictionary

- findings.js, spaces and quotes that are taken off twice: another line takes off what the first one leaves.
- findings.js, the results that are kept while the terms are the same: without that it is only slower. The browser test for typing with 500 terms covers it.
- findings.js, a meaning with nothing but articles: no pair in the tests has one.
- logic.js, spaces around a term in the callout, and the names of the counts, which only React uses.

## Go or no-go checklist

- logic.js and result.js, spaces around a text: the tests type none. The browser shows them as one space.
- result.js, a reason for a decision that was not made: nothing asks for one, and the line would only show too early.
- logic.js, the names of the counts: only React uses them.

## Risk log

- findings.js, spaces in a text: no test has two texts that differ only in the kind of space.
- logic.js, two highs that differ in both chance and impact: the first one is chosen either way in the tests.
- logic.js, the names of the counts: only React uses them.

## RACI checker

- chart.js and logic.js, spaces around a name: the tests type none. The browser shows them as one space.
- chart.js, a chart without tasks or a role without a name: other rules ask about those first.
- logic.js, what is there twice, in "to settle": most of it is also counted by another rule in the tests.
- logic.js, the names of the counts: only React uses them.

## Story map

- map.js, spaces around a name: the browser shows them as one space.
- map.js, a map without a release, and a story without a step: other rules ask about those first.
- logic.js, the names of the counts: only React uses them.

## Outcome roadmap

- logic.js, spaces around a name in the callout: the browser shows them as one space.
- findings.js, two dates that start at the same place: the longer one is taken either way in the tests.
- logic.js, the names of the counts: only React uses them.

## Release notes writer

- findings.js, two findings that start at the same letter: they are marked once either way.
- logic.js, the names of the counts: only React uses them.

## Survey checker

- ranges.js, a last range such as "10 or more thousand", and spaces: rare, and read the same way in the tests.
- findings.js, long questions in the callout: they are cut either way.
- logic.js, the names of the counts: only React uses them.

The word lists moved to src/lib/questionWords.js. src/tools/question-words.test.js checks them in both tools.

## Join checker

- read.js, spaces inside a filter: the tests have one kind of each.
- logic.js, the names of the counts: only React uses them.

The rules for names in SQL moved to src/lib/sqlNames.js. The tests of the data profile queries still check them.

## Metric tree

- numbers.js, very small and very large differences: the limits themselves are not in a test.
- diagram.js, where long values wrap: a few pixels more or less make no difference in the tests.
- logic.js, spaces around a name in the callout, and the names of the counts: only React uses them.

## Chart chooser

- needs.js, a chart with no columns: the message is the same either way.
- logic.js, the names of the counts: only React uses them.
- advice.js, the start of a chart's name: the names come from a fixed list.

## Data request form

- findings.js, spaces around the parts of a question: the check for two questions in one trims them itself.
- logic.js, the names of the counts: only React uses them.

The rules for "what comes first" are in src/lib/sheet/gaps.js, and the word lists of the new tools are read by src/lib/words.js.

## Dashboard planner

- findings.js, how the words of two questions are put together to compare them: any way that is the same for both works.
- logic.js, spaces around a name in the callout, and the names of the counts: only React uses them.
- plan.js, spaces around the name of a reader or a source: the page shows them as one space.

## Bug report writer

- findings.js, spaces and marks around a password or a word in quotes: what is found is the same either way.
- logic.js, spaces around a name in the callout: the page shows them as one space.

## Finding writer

- logic.js, spaces around a text in the callout, and the names of the counts: only React uses them.

## Use case writer

- logic.js, spaces around a text in the callout, and the names of the counts: only React uses them.

## Gap analysis

- findings.js, a text with only small words: comparing the words or the whole text gives the same answer.
- logic.js, the names of the counts, and summary.js, spaces around a name: only React uses the first, and the shared text tool trims the second.

## UAT planner

- logic.js, the names of the counts, and spaces around a name: only React uses the first, and the page shows the second as one space.
- time.js, the time there is while a number is missing: the page shows nothing either way.

## Vendor scorecard

- logic.js, the names of the counts: only React uses them.
- points.js and summary.js, spaces around a name: the page shows them as one space, and the shared text tool trims them.

## Assumption tester

- logic.js, the names of the counts: only React uses them.
- plan.js, spaces around a text: the shared text tool trims them.
- order.js, the word for something that turned out wrong: the page has a test for it.

## Capacity planner

- logic.js, the names of the counts: only React uses them.
- logic.js and sum.js, one day or many in rare sentences: a wrong "is" or "are" there is not tested for each case.
- plan.js, spaces around a text: the shared text tool trims them.

## Backlog health check

- logic.js, the names of the counts: only React uses them.
- findings.js, keeping what was found: working it out again gives the same, only slower.
- columns.js and list.js, spaces around a text: the shared text tools trim them too.

## Test result reader

- stats.js, the shortcuts for a count of 0 or of everyone: the sum gives the same without them.
- read.js, a missing number checked twice: the next step finds it too.
- logic.js, the names of the counts: only React uses them.
- result.js, a value exactly on a limit: rounding makes both sentences true there.

## Category cleaner

- suggest.js, what is kept of a text that was read before: without it, only slower.
- suggest.js, the difference in length and the first letters that are the same: the comparison of the letters finds it too.
- sql.js and spellings.js, spaces around a text: the shared text tools trim them too.
- logic.js, the names of the counts: only React uses them.

## File comparer

- compare.js, when the page gets a turn: a little sooner or later is the same.
- compare.js, a row without a key in the first pass: the second pass leaves it out as well.
- compare.js and files.js, spaces around a text: the shared reading trims it too.
- logic.js, the names of the counts: only React uses them.
- same.js, capitals instead of small letters: both make two texts the same.

## CSV masker

- The tests that measure time, in matches.test.js, mask.test.js, broken21.test.js, and leaks11, 14, 19, 20, 21 and 22: changed code is too slow for them, and a busy computer too, so the mutation run leaves them out. `npm run check` runs them all.
- The patterns that say what a phone number, a card number or a username looks like aren't tried, because they are read once, when the file loads. Tests with examples cover them.
- A change that runs out of time doesn't count as noticed for this tool, and the list names it with "(out of time)". Five changes make a loop that never ends.
- findings.js, note.js, opened.js and lessExact.js, what is used when nothing is there, and spaces that were taken away before: the same words come out.
- logic.js, the names of the counts: only React uses them.
- logic.js and sheet.js, a column without a choice: the tool asks for the choice first.
- look.js, a check digit below zero, and a date with nine digits: neither can happen.
- look.js, mask.js and search.js, spaces, letter case and what is used for an empty text: the next step gives the same answer.
- look.js, anything before or behind a number, a date or an expiry date: the pattern before it already ends there.
- mask.js, matches.js, note.js and search.js, when the page gets a turn: a little sooner or later is the same. How often it gets one is tested.
- matches.js, how many texts are remembered, and whether the row is read again: the same answer, only slower.
- matches.js, whether something is empty before it is searched, and a second look without the initials: an empty list gives nothing, and the same words give the same match.
- matches.js, "word" where a number was found: a word of a name has no digits.
- matches.js, last 4 digits under a less exact choice: that column isn't read as 4 digits before.
- matches.js, the whole text as the place of a date, and two matches that touch: no text gives them.
- names.js, spaces between the words of a heading or a name, and an empty text in between: they are taken away again.
- names.js, whether a unit has one word or more, and whether a name is empty: the next step gives the same usernames.
- search.js, a list with something in it where nothing was found: that text is never in a file.
- search.js, one more run of groups, and card numbers, phone numbers and web addresses that are found a second time: they are in the list already.
- search.js, stopping early at a long text and short names of the lists: the same answer, only slower.
- search.js, exactly 200 letters: one more or less is as good. What the limit protects against is much longer.
- search.js, zeros in front of letters: it is found all the same.

## Test data maker

- chance.js, awkward.js and kinds.js, how a made-up value is picked: another way to mix gives other rows that are just as good.
- kinds.js, what is kept of a list that was made before: without it, only slower.
- rows.js, how often it tries again for a new value, and the shortcuts before that: the next try finds one too.
- logic.js, the names of the counts: only React uses them.
- logic.js and rows.js, spaces around a name: the shared text tools trim them too.

## Table diagram

- diagram.js, linkWords.js and tables.js, spaces around a name: the shared text tools trim them too.
- diagram.js, small distances such as 16 or 20 where a box is measured: another number still gives a diagram that can be read.
- tables.js, the order of the links: the lists that use them sort again.
- logic.js, the names of the counts: only React uses them.

## Window function builder

- example.js, which made-up rows are shown and how many there are: other rows show the same thing.
- found.js, logic.js and sql.js, spaces around a name: the shared text tools trim them too.
- logic.js, the names of the counts: only React uses them.

## Query checker

- check.js, single words out of a list, such as FULL or ONLY: each list has tests, but not each word in it.
- check.js and read.js, more than 200 parentheses inside each other: nobody writes that by hand, and the test only asks that it doesn't stop the page.
- read.js, where a comment or a quote ends at the last letter: one step further finds nothing either.
- logic.js, the names of the counts: only React uses them.

## Definition of done

- findings.js, more than one sign at the end of a check: the words in front of it are found either way.
- findings.js, spaces around a role: the shared text tools trim them too.
- logic.js, the names of the counts: only React uses them.

## Scope line

- findings.js, more than one sign at the end of a name: the name is found either way.
- logic.js, a side that isn't chosen yet: the tool asks for the side first.
- logic.js, the names of the counts: only React uses them.

## Quality requirements

- logic.js, the names of the counts: only React uses them.

## Data lineage map

- behind.js and diagram.js, spaces around a name: the shared text tools trim them too.
- diagram.js, how boxes in the same column are ordered: another order still gives a diagram that can be read.
- flow.js and logic.js, what is kept of a map that was read before: without it, only slower.
- logic.js, the names of the counts: only React uses them.

## Timeline builder

Only the files beside `logic.js` are tried. The ones in `draw/`, where everything on the paper gets its place, are not in this score, because the run doesn't look in folders inside a tool. `drawing.test.js`, `axis.test.js`, `boxes.test.js`, `scene.test.js`, `text.test.js` and `view.test.js` test them.

- useView.js, all of it, and useToday.js, useToday: they need React and a box that scrolls. The browser tests of AC-26, AC-29, AC-30 and AC-32 cover zooming, moving and today. What they work out is in draw/view.js and todayNumber, which have logic tests.
- chronos.js, readJson and readCsv, the mark of Excel in the middle of a text: it is only ever at the start.
- chronos.js, toText, nearestColor and keyDate: what is used when nothing matches is never read, and two colors that are equally near are both right.
- chronos.js, monthOf: a month in letters that is read always has a number.
- chronos.js, columnDate: letters around "BC", "th" in the middle of a word, and spaces that are taken off later. Chronos writes none of them.
- chronos.js, erasOf and toItem, a list of chapters or a layout that isn't there, and lanes compared in capitals: the same answer.
- dates.js, hasYear and readDate, words in front of a year: whether "some time in 500 BC" is a date before the year 1, or no date at all. Neither is drawn, and both are asked about.
- findings.js, workOut, an end before its start when a date can't be read: such a date is never before another one.
- findings.js, longGap, two events that end on the same day, and two gaps that are the same: either one may be named, and no gap is flagged when two are the longest.
- logic.js, eitherWords, badDateWords and badDateIn: an event without a year is asked about in noDate, so "A timeline needs a year" is never used here.

## Formula explainer and its reader

The reader in `src/lib/formula/` has a score of its own, and later tools for spreadsheets use it too. The tests of the explainer run for it as well, because `said.txt` has an approved text for every function.

- tokens.js, where a text without an end is looked for up to its last letter: one step further finds nothing either.
- tree.js, how many formulas are remembered: without it, only slower.
- logic.js, the names of the counts: only React uses them.

What is left hasn't been gone through one by one. Some of it is a real gap, mostly a condition in explain.js or traps.js for a formula that no test has.

## Formula error helper

- causes.js, how many answers are remembered: without it, only slower. It also hides some tests. Only the first test of a formula is counted for the code behind it, so a sentence that a later test checks can be in the list as not noticed.
- facts.js, how often a broken formula is closed: 20 is more than any test needs.
- rows.js, an empty list in place of one with nothing in it for this formula: both are left out later.

## Lookup builder

`said.test.js` writes down everything the rules say about 90 pairs of tables and all the samples, and `said.txt` has what was read and approved. The tests that need a real spreadsheet program, `*.office.js`, are left out of what gets broken, in every tool.

- pasted.js, the rows that are only kept while the page is open: the browser tests cover it.

What is left hasn't been gone through one by one. Most of it is in match.js, tables.js and values.js.

## Conditional formula builder

`said.test.js` writes down everything the rules say about many sets of rules and all the samples, and `said.txt` has what was read and approved.

- files.js and logic.js, default words that are never shown: nothing changes on the page.

What is left hasn't been gone through one by one. A real gap is which example cell "Try it" picks when there are several columns, in result.js.

## Date and number fixer

`said.test.js` writes down what every way of writing becomes, and `said.txt` has what was read and approved. The formulas are also checked in real Excel, with `npx vitest run --config=vitest.office.config.js` and `OFFICE=excel`.

- pasted.js, the values that are only kept while the page is open: the browser tests cover it.
- formula.js, how long a formula is in the last row of a sheet: a real gap. No test has a formula that is only too long there.

What is left hasn't been gone through one by one.

## Pivot planner

`said.test.js` writes down what is found, the result and the steps for many tables, and `said.txt` has what was read and approved.

- opened.js, the rows that are only kept while the page is open: the browser tests cover it.

What is left hasn't been gone through one by one.

## Workbook checker

`said.test.js` writes down everything that is found in many small workbooks, and `said.txt` has what was read and approved.

- opened.js, the file that is only kept while the page is open: the browser tests cover it.

What is left hasn't been gone through one by one.

## Formula converter

`said.test.js` writes down what every kind of formula becomes, and `said.txt` has what was read and approved. The SQL also runs in PostgreSQL, in the tests, and in MySQL on GitHub. For SQL Server, set `SQLSERVER` to a server of your own.

What is left hasn't been gone through one by one.

## Prompt checker

- cut.js, kindOfName, wordsOf, labelOf and placeName, an empty name, a trim or a fallback: the next step trims or gives the same empty name.
- cut.js, tagBlocks, capitals and the word for a closing tag: both sides change in the same way.
- cut.js, lines, the first values of what holds and why, and the names of signs such as "heading": nothing reads them before they are set, or any other word does the same.
- cut.js, isLikeText and hasOutputAfter, the first line and the 60 lines: an instruction always stands in front, and the 60 only keep it quick.
- cut.js, isEnglish, the fallback and the 80 characters: the list stays under 5 words, and the rest is only a limit.
- add.js, lastInstruction: it differs only for an instruction that starts with three code marks.
- view.js, withoutGaps and sentencesOf: the largest place is the last one, blanking keeps line breaks, and the last add takes the rest.
- words.js, distance and isAlmostTask: stopping early and the 14 letters only save time, because the longest verb has 12.
- logic.js, lookIn, withoutOldReasons and withoutOldPrivate: what is remembered only saves time, and an empty list gives the same prompt.
- pairs.js, limitsIn and clashesIn, the fallback for no sentence before, and places that touch: no two places of these patterns touch or overlap.
- vague.js, vagueIn, the words for no next sentence: they say nothing about style.
- findings.js, otherTask, materialName and absentIn, checks that come twice: only material and places have a name, and the sign is always one whole word.
- findings.js, onlyNotIn, blocksOf and examplesIn, the early returns and the first sort: without them the same list comes out.
- findings.js, hidePrivate: the other kinds always have a sign or a digit.

## What finds private things in a text (private)

- A change that runs out of time doesn't count as noticed here, as in the CSV masker. Most of those make a loop that never ends.
- The patterns and lists that are read once, when the file loads, aren't tried. Tests with examples cover them.
- Every finder, the list it starts with: something in it that is no match has no kind, and is left out at the end.
- forms.js, findIbans, an IBAN in its usual form: openIbanAt finds the same one again, so it is found without the first look too.
- forms.js, findForms, which finders look at the text without marks a second time: the same matches come out.
- forms.js and links.js, how far back a name or the beginning of a link is read: a limit that only keeps it quick.
- numbers.js and passwords.js, the start or end of a pattern where the value was cut there already: nothing else can stand there.
- passwords.js, lines of more than 500 characters as a heading, and cells after 2,000: limits that only keep it quick.

What is left hasn't been gone through one by one.

## Safe to paste

- A change that runs out of time doesn't count as noticed here either.
- samples.js, the invented texts: other words there would be as good.
- page.js, usePage: only React uses it. What is remembered of the last text is let go without a sign on the page.
- steps.js, the names of the counts: only React uses them.
- session.js, what is remembered of the last look: without it, only slower.
- session.js, the kind of a word that was marked: any kind that isn't a number or a key compares in the same way.
- find.js, one sign more or less where two matches are compared: an empty piece is left out after it.
- names.js, six more names after a greeting: a limit that only has to be there.

## AI answer checker

- sums.js, early exits and fallbacks: a later check gives the same answer.
- sums.js, "more than" against "or equal": the two numbers can't be equal there.
- split.js, what is remembered of the last 2,000 texts: without it, only slower.
- logic.js, the ids of the counts: only React uses them.
- sums.js, sentences with more than 30 numbers, and a fourth number beside "X of Y": the spec says nothing about them.

What is left hasn't been gone through one by one.

## Agent instructions writer

- undo.js, asksFirst and onlyAfter, one place more or less where a question ends: an action never starts at that same letter.
- undo.js, isBefore, isNotWithout and doesWhat, the fallback for a line that doesn't fit: the next line refuses it too.
- undo.js, isVerb, the words that are also a name: none of them is in the list of actions.
- undo.js, isStop, objectOf and isAbout, spaces and empty parts: they are taken away again, or hold no word.
- findings.js, keysIn, a key that is found in two ways: it is in the list already.
- logic.js, lookAt, leaving out a key and a stop: both have a status that comes before it.
- logic.js, follow and bringBack, the early returns, and looking at the row again: the same reasons come out.
- make.js, readMade: only the tests use it.

The rest of what is left hasn't been gone through one by one.

## AI test set builder

- days.js, isDay, and says.js, a day with spaces around it: a day has up to 10 characters, so there is no room for a space. The checks after the pattern refuse what it lets through.
- findings.js, asOne in capitals, and isReal, the check of test cards for other kinds: the same answer.
- findings.js, wordsIn, a text with only signs or an emoji: a real gap. The spec doesn't say if finding 2 is about such an answer.
- judge.js, nextToJudge, the questions twice in the order, and the check for 20 tries: the first one is taken, and when all have 20 they all have the same number.
- judge.js, inOrder, exactly 30 questions: the spec doesn't say from how many on those without a result come first.
- logic.js, findingsOf and closeSome: remembering only saves time, every fourth one is the same when counted down, and closing a closed one changes nothing.
- numbers.js, compare, and says.js, between and side, "or equal", and which end of a range is larger: tried for sets of 5 to 200 questions, no range ends at exactly 0 or has two ends that round to the same number on one side of it. With 6 that changed, a range without 0 always comes with a chance under 5 percent, and no chance is exactly 5.
- paste.js, separatorOf and readResults, the start of the pattern and the lines of an old Mac: the first match is the same, and the next step reads those lines too.
- says.js, listed, what stands between the parts of a list of one: there is nothing between them.
- says.js, openingLine, the end of the pattern: those words are only at the end.
- says.js, verdictOf, "Only 1 question": one change is never outside what chance gives.
- says.js, withWords, a question of exactly 80 characters: the spec has no number for where it is cut.

## AI feature requirements

- findings.js, sentencesOf and withoutIf, spaces, empty parts, and the start and end of a pattern: the text is tidied first, an empty part promises nothing, and the first match is the same one.
- findings.js, promiseIn, the list for a topic without vague words, and countsOnUser, the space in place of what was found: what stands there is never read.
- findings.js, isNotDone, "only" with a comma behind it: the spec only says "right beside it".
- logic.js, findingsOf: what is remembered of the last look only saves time.
- logic.js, aboutOf, a topic without a name: the callout asks for the name before it gets there.
- logic.js, openRisk and aboutNextRisk, the words of a risk without a row: they are only read after an answer.
- requirements.js, openRisksOf, leaving out a risk with the answer of its topic: such a risk always has "Yes" and words, so it is no question either.
- requirements.js, partsOf, a space at the very start, and the look for half an emoji behind a space: a text never starts with a space, and no half emoji stands in front of one.
- risks.js, withRisk, a new row without an answer: the page asks for the answer first.
- sheet.js, asTopics and settle, and topics.js, nameOfTopic, no trim: the text was trimmed when it was read, or is trimmed where it is shown.
- sheet.js, settle of pasted text, the reason of a risk with "No": withOneText puts the words in the same place. A reason that is too long is refused before that, by the limit of its column.

## AI cost estimator

- cost.js, whatMatters, whether a guess counts and has a range: the filter after it takes out every guess that changes nothing.
- cost.js, tokensOf, the text that is sent again with one step: it is sent 0 times, so the sum is the same.
- cost.js, work, 0 minutes, and workedOut, a time to check over 0: 0 minutes give 0 in the sum too, and a time over 0 always has minutes.
- cost.js, stepsFactor, the word for no steps, and a single use that costs nothing: any other word does the same, and 0 divided by 0 is never 1.1 or more.
- cost.js, plainAmount, exactly 0.01: both ways of writing it give 0.01.
- cost.js and says.js, a trim of the currency, and sheet.js, a trim of a number in the preview: only a space that somebody typed.
- days.js, the start and the end of the pattern: the day that is made from it has to be the same text.
- guesses.js, isCounted, "Uses" before it is said how you pay: the status is "Say how you pay" in both cases.
- logic.js, counts, the ids, and exactly 100: the ids are only keys on the page, and the spec doesn't say how 100 is written.
- says.js, aboutCost, exactly 1.1 times, more than three digits after the point, and 0 people: the line for twice as many people says nothing new for 0.
- says.js, matterLines, the words when no guess has a low and a high: only text.
- sheet.js, settle, numbers that count down: the ids only have to differ.
- sheet.js, nothing, what is in the guesses: the words are only there for an estimate without any.
