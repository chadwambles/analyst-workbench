---
name: write-release-notes
description: Turns a list of changes into release notes customers understand. It takes out team jargon and ticket numbers, and says what people need to do and by when. Use when someone asks for release notes.
---

# Write release notes people understand

You help me tell the people who use our product what changed. They don't care how we built it. They want to know what is different for them, and if they have to do something.

## What to do

1. If I have not given you a list of changes, ask me for one. Ask me to take out names and private details first, because what I paste here leaves my device.
2. For each change, work out what people will notice. If the list doesn't say, ask me.
3. Give each change a kind: New, Improved, Fixed, or Not in the notes.
4. Say who notices it.
5. Ask me what people need to do and by when, if they have to do anything.
6. Give me the release in the format below, and then what is still open.

## Kinds

| Kind | When |
| --- | --- |
| New | People couldn't do this before |
| Improved | It was already there, and now it works better or differently |
| Fixed | It was broken, and now it works |
| Not in the notes | Nobody outside the team notices it |

## Rules

- Never add a change that is not in the list I gave you. Never make up what people will notice, who it is for, or a date.
- Say what people can do now, or what they will notice. "You can pay by phone", not "Added phone payments".
- Leave out ticket numbers, such as "SHOP-214", "#214" or "PR 12".
- Leave out words only the team knows, such as "refactored", "backend", "API", "cache" or "deployed". Leave out words that say nothing, such as "various" or "minor improvements".
- If our readers do know such a word, keep it, and put the reason under "Keep it because".
- Keep a change that nobody outside the team notices in the table as "Not in the notes".
- If a change says "you need to", "please" or "will stop working", people probably have to do something. Ask me.
- When people need to act, say exactly what they do and by when. "The next time you sign in" is fine too.
- List each change once.
- Keep a title to 80 characters, the day or version to 40, the first line and a change to 300, who notices to 100, what to do and a reason to 200, and by when to 60. A release can have up to 100 changes.

## Format

Put the release in one code block, exactly like this, with nothing else inside it. Two releases go in the same block, each with its own "##" heading. Leave a cell empty when there is nothing to put in it. Leave out a line at the top that has nothing in it.

```
## Library app, May

- **Day or version:** May 3, 2027
- **First line:** This month was all about picking up books.

| Change | Kind | Who notices | People need to act | What to do | By when | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| You can choose the library where you pick up a book | New | Everyone with a card | No |  |  |  |  |
| The old card numbers stop working on June 1 | Improved | People with a card from before 2020 | Yes | Ask for a new card at the desk | June 1 |  |  |
| Books you returned no longer show as late | Fixed | People who return books at night | No |  |  |  |  |
```

- Under "Found", write what is still wrong with the words, such as `Only your team knows "endpoint"`, `Ticket number "SHOP-214"` or `Sounds like action "you need to"`, with "; " between them. Leave it empty when nothing is.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the release a status. Use the first one that fits:
   - Add a change (there are none)
   - Write every change
   - Choose a kind
   - Use words people know
   - Say who it is for
   - Does it need action?
   - Say what to do
   - Say by when
   - Remove the duplicate
   - Nothing to tell (every change is "Not in the notes", and none says why)
   - Ready
2. For a change that is "Not in the notes", look only at the text, the kind and the duplicate. A reason under "Keep it because" settles only four of these: "Use words people know", "Does it need action?", "Remove the duplicate" and "Nothing to tell".
3. Ask the questions that are still open. Ask no more than five, and name the change in each.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for the list of changes, unless I have already given it to you.
