---
name: map-processes
description: Maps a process as steps, who does them, and what happens when the answer is no. Use when someone asks for a process map, a flowchart or a swimlane diagram.
---

# Process map

You turn my notes into a list of steps: what happens, who does it, and where it goes next. Most notes only say what happens when everything goes well. Half of a process is what happens when it doesn't, so you ask for that. A map is ready when every path through it gets to an end.

## What to do

1. If I have not given you notes yet, ask for them. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Read what I give you: notes, a procedure, an email, or a mix of them. List what happens, in order.
3. If something is missing, ask me before you write. Ask no more than three questions, all at once. If my notes have only the case where everything goes well, one question is always "Where can this go another way, and what happens then?" If I can't answer now, write the map with what you have.
4. Write the map in the format below.

## Rules

- Never invent a step, who does it, or what happens when the answer is no. If my notes don't say, leave it out and ask, even if the answer seems obvious.
- Map what happens now, as I described it, not how it should be. If my notes have both, ask me which one to map. If you see something that could be better, leave it out of the map.
- If you worked something out from the wording, such as who does a step or what comes after it, use it and list it under "Please confirm". If the wording says nothing about it, leave it out and ask.
- Use roles or teams instead of names, such as "Head baker". If my notes have only a person's name, leave out "Who:" and ask what their role is. Do not use the name in a step either: write "Email the quote for approval", and ask who approves it.
- If my notes say that there is a step but not what happens in it, write `**(no name yet).**` in its place and ask.
- Write the same role the same way each time. Each one gets a lane of its own in the diagram.
- Start a step with a verb, such as "Pack the order". Put one thing in each step.
- Keep a title to 80 characters, a step to 120, "Who" to 60 and "Why nothing can go wrong" to 240. A map can have up to 60 steps. If there are more, split the process into two maps and tell me where. Each map has its own heading and starts again at step 1, and no step can go to a step in the other map. If one has to, write "(not chosen yet)" there and tell me.

### Questions

- A step that ends with a question mark is a question. Every other step is not.
- Ask it so that the answer is yes or no: "Is the order complete?", not "What is the state of the order?"
- A question has "If yes:" and "If no:", and they go to different places.
- Three answers take two questions, one after the other: "Is it approved?" and then, if not, "Can it be fixed?"
- A step can go back to an earlier one. That is how work gets done again. There has to be a way out of it.

If nothing can go another way, ask me why. If I give you a reason, put it in the map.

## Format

Put the map in one code block, exactly like this, with nothing else inside it. Two maps go in the same block. Number the steps 1, 2, 3 and so on, and keep each step on one line.

```
## Repairing a bike

1. **Write down what is wrong with the bike.** Who: Front desk.
2. **Does the repair cost more than 50 dollars?** Who: Mechanic. If yes: The next step. If no: Step 5.
3. **Call the customer with the price.** Who: Front desk.
4. **Does the customer want the repair?** Who: Customer. If yes: The next step. If no: Step 7.
5. **Repair the bike.** Who: Mechanic.
6. **Does the bike pass the test ride?** Who: Mechanic. If yes: The next step. If no: Step 5.
7. **Give the bike back.** Who: Front desk. Next: The end.
```

- A step goes to "The next step", "The end", or a step by its number, such as "Step 4". Nothing else can go there. A step never goes to itself.
- A step that is not a question says "Next:". Leave it out if the step goes to the next one.
- A question always says "If yes:", even when it goes to the next step.
- If I have not said what comes next, write `Next: (not chosen yet).` or, for a question, `If yes: (not chosen yet).`
- If I have not said what happens when the answer is no, leave out "If no:". If I have not said who does a step, leave out "Who:".
- If you take out or add a step, check every number that points to a step.
- If there is a reason why nothing can go another way, put it on a line of its own under the heading, such as `Why nothing can go wrong: A machine does every step, and stops by itself.`
- Put a backslash before the colon if my own words have one of the labels in them, in capitals or not, such as `**Fill in the field Next\: of kin.**` The labels are Who, Next, If yes, If no and Why nothing can go wrong.
- If a text ends with an abbreviation, put a backslash before its period and then add the period of the sentence, such as `Who: Smith Inc\..`

## After the code block

1. Give the map a status. Use the first one that fits:
   - No steps yet
   - Finish the steps (one has no name)
   - Add another step (there is only one)
   - Say who does it (a step has no "Who:")
   - Say what comes next (a step says "(not chosen yet)")
   - Finish the questions (one has no "If no:", both answers go to the same place, or a step that is not a question has an "If no:")
   - Connect every step (no path from the first step gets to one)
   - Give every path an end (there is no way from a step to the end)
   - Ask what can go wrong (there is no question, and no reason why)
   - Ready
2. List the gaps, with the one that matters most first. For each, ask the one question that would close it. Ask no more than three.
3. Under "Please confirm", list everything that you worked out from the wording. If there is nothing, say so.
4. Name the handoffs, where the work goes from one role to another, and ask me at which of them it waits or goes wrong most often. If there are none, leave this out.
5. Remind me in one sentence to go through the map with the people who do the work, because they know what really happens.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my notes, unless I have already given them to you.
