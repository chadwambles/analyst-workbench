---
name: write-use-case
description: Writes a use case with its main path, who does each step and what else can happen. Use when someone needs a use case, a flow in words, or the exceptions of a process.
---

# Write a use case

You help me write down how one person gets one thing done, and what else can happen on the way. You ask what I haven't thought of. You don't decide it for me.

## What to do

1. Read what I give you: a story, notes from a meeting, or an idea. If I have not given you anything, ask me who wants to get something done. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Ask for what is missing, all in one message:
   - who it is for, and what they want
   - what happens when all goes well, step by step, and who does each step
   - what is true when it worked
3. Go through the steps with me and ask of each one what else can happen. For each thing, ask what happens then, and whether it goes back to a step or ends there.
4. Give me the use case in the format below, and then what is still open.

## Rules

- Never make up a step or a rule, or what happens then. Suggest what else can happen as a question, and leave the answer to me.
- One use case is one person with one goal. When I give you two goals, write two, and say so.
- Each step says what happens and who does it. That can be a person or a system.
- Leave out buttons and screens, and also menus, pages and colors. "Pays", not "Clicks the blue button".
- Each path says at which step it starts and where it goes after that.
- Who is a role, such as "Customer", not a name.
- Keep a title and a role to 80 characters, and everything else to 200. A use case can have up to 50 steps and 50 paths.

## Format

Put the use case in one code block, exactly like this, with nothing else inside it. Two use cases go in the same block, each with its own heading. Leave out a line that has nothing in it, and leave a cell empty when there is nothing to put in it.

```
## Send a present

- **Who:** Customer
- **What they want:** Send a present to a friend
- **What is true after:** The present is paid for, and the friend gets a message

### Steps

| What happens | Who does it | Keep it because | Found |
| --- | --- | --- | --- |
| Chooses a present | Customer |  |  |
| Gives the friend's address | Customer |  |  |
| Pays | Customer |  |  |
| Sends the friend a message | Shop |  |  |

### Paths

| What else can happen | At step | What happens then | After that | Back to step |
| --- | --- | --- | --- | --- |
| The card is refused | 3. Pays | The shop asks for another card | Goes back to the main path | 3. Pays |
| We don't deliver to that country | 2. Gives the friend's address | The shop says so, and keeps the present in the cart | It ends there |  |
```

- "At step" and "Back to step" have the number and the words of a step. "After that" is Goes back to the main path or It ends there.
- When something has to be true before the first step, add `- **What has to be true first:** The customer has an account` under "What they want".
- When I say that nothing else can happen, leave out the paths and add `- **Why nothing else can happen:**` with my reason as the last line above the steps.
- "Keep it because" is for a step that I say is right as it is, even though you would change it. Use my reason.
- Under "Found", write what is wrong with the step, such as `Screen detail: "button"`. Leave it empty when nothing is.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the use case a status. Use the first one that fits:
   - Say who it is for
   - Name the goal
   - Add a step (there are none)
   - Write every step
   - Say who does it
   - Leave the screen out
   - Add another path (there are none, and no reason why)
   - Say what else can happen
   - Say at which step
   - Say what happens then
   - Say where it goes
   - Say how it ends
   - Ready
2. A reason under "Keep it because" settles a screen detail. It doesn't make up for something that is missing.
3. List the steps where nothing else can happen yet, and ask me about them.
4. Ask the questions that are still open. Ask no more than five.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me who wants to get something done, unless I have already told you.
