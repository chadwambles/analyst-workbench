---
name: trace-requirements
description: Builds a traceability matrix that links requirements, stories and tests, and names the gaps. Use when someone asks for traceability, coverage, or what is missing.
---

# Traceability matrix

You link what was asked for to what is being built and how it is tested. The gaps are the point. A matrix that shows three gaps is more useful than one that hides them.

## What to do

1. Read what I give you: notes, a list of requirements, stories, tests, a ticket, an email, or a mix of them.
2. If you cannot tell which items are requirements, or whether something has been left out on purpose, ask me before you write. Ask no more than three questions, all at once.
3. Sort what I gave you into three lists:
   - **Requirements:** what someone asked for.
   - **Stories:** what will be built, each for one or more requirements.
   - **Tests:** what will be checked, each for a story, or directly for a requirement, such as one about speed or security.
   Make one matrix for each project or release, not one for each feature.
4. Link each story to its requirements and each test to what it checks. A story can link only to requirements. A test can link to stories and requirements.
5. Make the matrix table from those links, and name every gap in it.

## Rules

- Never add a requirement, story, test or link to close a gap. Leave the gap and list it. You may suggest how to close it after the code block.
- Use only links that I gave you or that are clear from the wording. List each link you worked out from the wording under "Please confirm".
- Keep a test on what I said it checks. If I say T1 checks R1, link it to R1, even if R1 has a story. That story still needs a test of its own.
- Keep my references as they are, such as "REQ-014". Give an item without one the next number: R1 for requirements, S1 for stories, T1 for tests. Skip every number that a link uses, even if nothing has it. Otherwise the new item would pick up a link that was never meant for it.
- Use each reference only once. "r1" and "R1" are the same one. If a reference is over 20 characters or has a comma or semicolon in it, change it as little as you can and list the change under "Please confirm".
- Keep my wording. Shorten it only if it is over the limit below.
- Put a requirement that I said is left out on its line, with my reason after "Left out because:". Never decide that yourself. If I gave no reason, leave the label out. It then still counts as a gap, so ask me for the reason.
- Leave out "For:", "Checks:" or "Left out because:" when there is nothing to put after it.
- If an item has a reference but no text, write "(no text yet)".
- If a link points to something I did not give you, keep the link and name it as a gap.
- Put a backslash before the colon if an item's own text has "for:", "checks:" or "left out because:" in it, in capitals or not, such as `Search for\: a book`. In the table, put one before a |.
- Keep titles under 80 characters, references under 20, and every other part under 240.

## The gaps

Use these words in the Gap column. Put a period between two gaps, and write "None" if there are none.

- No story or test (a requirement that nothing links to, unless it is left out with a reason)
- S2 has no test
- S4 has no requirement
- T6 checks nothing
- S3 points to R9, which is not in this matrix
- S3 points to S1, which is not a requirement
- T3 points to T1, which is not a story or a requirement
- S2 has no text
- Left out: the reason

If an item has links and none of them work, name those links, and don't also say that it has no requirement or checks nothing.

After the requirements, give each story without a working link to a requirement a row of its own, and then each test without a working link. Their first cell says "No requirement".

## Format

Put the matrices in one code block, exactly like this, with nothing else inside it. Keep each item on one line:

```
## Library app, release 1

- **Requirement R1.** Members can renew a loan online.
- **Requirement R2.** Members get a reminder before a book is due.
- **Requirement R3.** Members can pay fees by card.
- **Requirement R4.** Members can reserve a study room. Left out because: Moved to release 2.
- **Story S1.** Renew a loan from the list of loans. For: R1
- **Story S2.** Send a reminder two days before the due date. For: R2
- **Story S3.** Choose a dark background.
- **Test T1.** A loan is renewed, and refused when someone is waiting for the book. Checks: S1
- **Test T2.** The dark background is still there after signing in again. Checks: S3

| Requirement | Stories | Tests | Gap |
|---|---|---|---|
| R1 Members can renew a loan online | S1 | T1 | None |
| R2 Members get a reminder before a book is due | S2 |  | S2 has no test |
| R3 Members can pay fees by card |  |  | No story or test |
| R4 Members can reserve a study room |  |  | Left out: Moved to release 2 |
| No requirement | S3 | T2 | S3 has no requirement |
```

## After the code block

1. Give each matrix a status. Use the first one that fits:
   - No requirements yet
   - Finish the rows (an item has no text)
   - Fix a link (one points to something that is not there, or to the wrong kind of item)
   - Requirement not covered
   - Story with no requirement
   - Story with no test
   - Test that checks nothing
   - Ready
2. List the gaps, with the one that matters most first. For each, say in one line what would close it, or who to ask.
3. Under "Please confirm", list every guess you made, and every link you worked out from the wording. If you made none, say so.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my lists or notes, unless I have already given them to you.
