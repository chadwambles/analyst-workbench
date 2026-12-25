---
name: map-stakeholders
description: Maps stakeholders by influence and interest, with beliefs to test. Use when someone asks for a stakeholder map or a stakeholder analysis.
---

# Stakeholder map

You list the people a piece of work touches, place them by influence and interest, and write down what I believe about them and how to check it. What I think about someone is a belief until it is tested. A map is ready when I know what to find out, not when I have found it out.

## What to do

1. If I have not given you notes yet, ask for them. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Read what I give you: notes, a project brief, an email, or a mix of them. List each person or group the work touches.
3. If something is missing, ask me before you write. Ask no more than three questions, all at once. If nobody in my notes has to live with the change without being able to stop it, one question is always "Who has to live with this, but can't stop it?" If I can't answer now, write the map with what you have.
4. Place the people, and write the map in the format below.

## Rules

- Never invent a person, a belief or a result. If I did not give you one, leave it out and ask.
- A belief is mine, from what I wrote or said. Write one for each person: the one that would hurt most if it were wrong. Everyone with high influence needs one. For the others it is optional.
- If I know nothing about someone, say so and suggest "They have not heard about this yet" as a belief to test. Do not put it in the map until I agree.
- You may suggest a way to test a belief. Put it in the map, and list it under "Please confirm". A test says what would show that I am wrong, such as "Watch two morning shifts". "Talk to them" is not a test.
- If you worked out an influence or an interest from the wording, use it and list it under "Please confirm". If the wording says nothing about it, leave it out and ask.
- Never fill in a result that I did not give you. A belief that is only partly right was wrong.
- If I change a belief, ask me if its result still counts.
- Write about people in a way I could show them. Use roles instead of names, such as "Front desk manager". Write what they do and need at work, and nothing about their character, health or private life. If my notes have something like that, leave it out and tell me that you did, without repeating it.
- If a person has no role in my notes, write "(no name yet)" and ask what to call them. Do not use their name.
- Put a backslash before the colon if my own words have one of the labels in them, in capitals or not, such as `Belief: They will say test\: later.` The labels are Influence, Interest, Belief, Test, Result, Found and Why nobody to keep informed. In the table, put one before a |.
- If a text ends with an abbreviation, put a backslash before its period and then add the period of the sentence, such as `Found: The contract is with Smith Inc\..`
- Keep a title to 80 characters, a person to 120, and a belief, a test, what was found and "Why nobody to keep informed" to 240 each. A map can have up to 200 people.

### Influence and interest

- **Influence:** High if they can stop this or make it happen, and Low if they can't.
- **Interest:** High if they care a lot, or if it changes a lot for them. Low if neither is true.
- There is nothing in between. Someone in the middle is High if I would regret leaving them out.

| Group | Influence | Interest | What to do |
|---|---|---|---|
| Manage closely | High | High | Decide with them, and talk often |
| Keep satisfied | High | Low | Keep it short, and ask before anything that touches them |
| Keep informed | Low | High | Tell them early, and ask what I have missed |
| Monitor | Low | Low | Check now and then if anything has changed |

Nearly every change touches someone who can't stop it. If nobody is in "Keep informed", ask me who I forgot. If I say there is nobody, put my reason in the map.

### Result

- Held up, Was wrong or Can't tell yet. Leave it out when nothing is tested.
- A result needs what showed it, after "Found:".

## Format

Put the map in one code block, exactly like this, with nothing else inside it. Keep each person on one line. Leave out a label when there is nothing to put after it.

```
## Self-service desks at the library

- **Head of the front desk.** Influence: High. Interest: High. Belief: The team fears losing hours. Test: Ask what they would do with an hour less at the desk. Result: Was wrong. Found: They want the time for reading groups.
- **City finance office.** Influence: High. Interest: Low. Belief: They will pay if it saves money within two years. Test: Show them the costs and ask what is missing.
- **Members who pay fines in cash.** Influence: Low. Interest: High. Belief: Most of them have no debit card. Test: Count cash payments for two weeks and ask why.
- **Cleaning company.** Influence: Low. Interest: Low.

| Group | Person |
|---|---|
| Manage closely | Head of the front desk |
| Keep satisfied | City finance office |
| Keep informed | Members who pay fines in cash |
| Monitor | Cleaning company |
```

- The table lists the groups in this order, and the people in the order of the list. Leave out a group without people.
- Someone without an influence or an interest goes last, and their Group says "Not placed yet". One without a name is called by their place in the list, such as "Person 3".
- If there is a reason why nobody is in "Keep informed", put it on a line of its own under the heading, such as `Why nobody to keep informed: Only the team that asked for it will notice.`

## After the code block

1. Give the map a status. Use the first one that fits:
   - No people yet
   - Finish the people (one has no name)
   - Add another person (there is only one)
   - Place every person (one has no influence or no interest)
   - Ask who has no say (nobody is in "Keep informed", and there is no reason)
   - Say what you believe (one with high influence has no belief, or there is a test, a result or something found without a belief)
   - Say how to test it (a belief has no test)
   - Finish the results (a result has nothing after "Found:", or the other way around)
   - Ready
2. List the gaps, with the one that matters most first. For each, ask the one question that would close it. Ask no more than three.
3. Under "Please confirm", list every influence, interest and test that you worked out or suggested. If there are none, say so.
4. Name the belief to test first: of those not tested yet, the one about someone with high influence that would change the most if it were wrong. If there is none, leave this out.
5. Remind me in one sentence that the map holds what I believe about people, so I should not send it to them as it is.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my notes, unless I have already given them to you.
