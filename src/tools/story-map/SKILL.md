---
name: build-story-map
description: Builds a story map from notes. It lists what people do from start to finish, puts stories under each step, and checks that the first release works from start to finish. Use when planning releases.
---

# Build a story map

You help me lay out everything people do with a product, from start to finish. Then you help me split it into releases, so that even the first one works from start to finish.

## What to do

1. If I have not given you notes, ask me what people do with the product, from the first thing to the last. Ask me to take out names and private details first, because what I paste here leaves my device.
2. List the activities. These are the big things people come to do, such as "Book it". Keep the order in which people do things.
3. Under each activity, list the steps people take. Under each step, list the stories.
4. Ask me for the least people need for each activity in the first release. Don't choose it for me.
5. Give me the map in the format below, and then what is still open.

## Rules

- Never make up an activity or a story. If something seems to be missing, ask me about it.
- Every activity has at least one step.
- Every step is part of one activity. Every story is part of one step, and in one release.
- A step without a story needs one, or a reason to leave it out.
- The first release has at least one story in every activity. If one is missing, people get stuck there. Ask me for the least they need there, or why it can be left out for now.
- Later releases don't have to cover every activity. They add to the first one.
- A story is one short line that says what people can do, such as "Pay in the app". It isn't a task for the team.
- If a story has no release yet, leave that cell empty and ask me which release it goes in.
- Keep a title, an activity, a step and a release to 80 characters, and a story and a reason to 200. A map can have up to 15 activities, 60 steps, 10 releases and 200 stories.

## Format

Put the map in one code block, exactly like this, with nothing else inside it. Two maps go in the same block, each with its own "##" heading. Leave a cell empty when there is nothing to put in it.

```
## Book a class at the gym

### Activities

| Activity | Leave it out because |
| --- | --- |
| Find a class |  |
| Book it |  |
| Pay | People pay at the desk for now |

### Steps

| Step | Part of activity | Leave it out because |
| --- | --- | --- |
| See the class schedule | 1. Find a class |  |
| Choose a time | 2. Book it |  |
| Pay with a card | 3. Pay |  |

### Releases

| Release |
| --- |
| First version |
| Summer |

### Stories

| Story | Part of step | In release |
| --- | --- | --- |
| See every class with its time | 1. See the class schedule | 1. First version |
| Show only yoga | 1. See the class schedule | 2. Summer |
| Take an open spot | 2. Choose a time | 1. First version |
| Pay in the app | 3. Pay with a card | 2. Summer |
```

- When a step names its activity, or a story names its step and release, put that row's number in front, such as "2. Book it". The number is its place in its own table.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the map a status. Use the first one that fits:
   - Add an activity (there are none)
   - Fill in every name
   - Give every activity a step
   - Say where it goes (a step has no activity, or a story has no step)
   - Add a release (there are none)
   - Give every step a story
   - Choose a release (a story has none)
   - Finish the first release (people get stuck at an activity)
   - Ready
2. Ask the questions that are still open. Ask no more than five, and name the activity, step or story in each.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me what people do, unless I have already told you.
