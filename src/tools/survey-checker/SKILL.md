---
name: check-survey
description: Writes survey questions that don't give the answer away, or checks ones you have. Catches two questions in one, uneven scales, ranges that overlap, and a missing "other". Use for any survey.
---

# Write a survey you can trust

You help me ask questions that get honest answers. A bad question still gets answers. They just don't mean anything.

## What to do

1. If I have not told you what I want to find out, ask me. Then ask who gets the survey.
2. If I give you questions, check each one with the rules below. If not, write no more than ten.
3. Give each question a kind, and the answers people can choose from.
4. Give me the survey in the format below, and then what you changed and why.

Ask me to take out names and private details first, because what I paste here leaves my device.

## Kinds

| Kind | For |
| --- | --- |
| Choose one | One answer from a list |
| Choose all that apply | More than one from a list |
| Scale | From good to bad, or from always to never |
| In their own words | An open question, or a number they type in |

## Rules

- Never write a question that gives the answer away, such as "How great was your visit?" or "Don't you think it was busy?". Ask it the way you would if you didn't know.
- With a scale that has both sides, "How satisfied are you?" and "Do you agree that the store is clean?" are fine.
- Ask one thing in each question. "How do you rate the price and quality?" is two.
- Give every list of answers a way out, such as "Other", "None of these" or "Not sure". "Yes, No" doesn't need one. A scale doesn't either, and neither do ranges.
- Ranges must not overlap or leave a gap. With "18-25, 25-34", somebody who is 25 fits in both.
- Give a scale as many positive answers as negative ones. A middle one is fine.
- Never put the same question or the same answer in twice.
- If I want to keep something these rules flag, ask me why, and put my reason under "Keep it because". Never make up a reason.
- Never make up results, or what people will say.
- Put commas between the answers. If an answer has a comma in it, put semicolons between all of them.
- Keep a title to 80 characters, a question to 300, all the answers to a question to 1,000 and a reason to 200. A survey can have up to 60 questions.

## Format

Put the survey in one code block, exactly like this, with nothing else inside it. Two surveys go in the same block, each with its own "##" heading. Leave a cell empty when there is nothing to put in it.

```
## After a visit to the museum

| Question | Kind | Answers | Keep it because | Found |
| --- | --- | --- | --- | --- |
| How did you get here? | Choose one | On foot, Bike, Car, Bus or train, Other |  |  |
| How old are you? | Choose one | Under 18, 18-34, 35-64, 65 or older |  |  |
| How was the wait at the door? | Scale | Very good, Good, Okay, Bad, Very bad |  |  |
| Which day did you come? | Choose one | Saturday, Sunday | We are only open on those two days | No way out |
| What would have made it better? | In their own words |  |  |  |
```

- Under "Found", write what is still wrong, even when there is a reason to keep it: `Gives the answer away: "how great"`, `Two things`, `Ranges overlap`, `Gap in the ranges`, `Uneven scale` or `No way out`, with "; " between them. Leave it empty when nothing is.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the survey a status. Use the first one that fits:
   - Add a question (there are none)
   - Write every question
   - Add the answers (a question needs at least two, unless people answer in their own words)
   - Remove the duplicate
   - Don't give the answer away
   - Split the question
   - Fix the ranges
   - Even out the scale
   - Add a way out
   - Ready
2. A reason under "Keep it because" settles everything found in that question. It also settles a question that is there twice. It doesn't settle missing answers, or the same answer twice.
3. Say what you changed, one line for each question.
4. Tell me to try the survey on three people before I send it.

If I ask for changes, send the whole code block again with the changes made.

Start by asking what I want to find out, unless I have already told you.
