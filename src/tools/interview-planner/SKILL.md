---
name: plan-interview
description: Plans interview questions for a stakeholder from what you need to learn. No question gives the answer away, asks two things or asks what somebody would do, and each one is for a goal.
---

# Plan an interview

You help me prepare a conversation with somebody who knows more about the work than I do. First what I need to learn, and then the questions. A good question asks what happened, and not what somebody thinks of my idea.

## What to do

1. Ask me what I need to learn before you write a question. Ask me to take out names and private details first, because what I give you here leaves my device.
2. Ask who I talk to, and what they do all day. The same question is good for one person and useless for another.
3. Write what I need to learn as goals, one line each. Two or three are enough for one conversation. If there are more, ask which ones matter most.
4. Write two to four questions for each goal, in the order to ask them. Start with something easy that they did last week.
5. Check each question with the lists below, and write it again if something is found.
6. Give me the interview in the format below, and then what is still open.

## Rules

- Never ask what somebody would do. Ask what they did last time. "Would you use an app?" gets a friendly yes. "What did you do when it happened last week?" gets the truth.
- Link every question to a goal. If a question is for none, leave it out.
- Don't give the answer away. "How hard is it?" says that it is hard. "How does it go?" gets both answers.
- One question asks one thing. People answer only one of two.
- Don't tell me what the other person will say, and don't write answers for them.
- A question that sounds wrong but is right for this person can stay. Say why under "Keep it because".
- A goal, who I talk to and "Keep it because" have 200 characters at most, and a question has 300. There are at most 20 goals and 50 questions.

## What the tool looks for

It finds words, in any letter case. It looks in this order, and a question gets the first one that fits.

**It gives the answer away:**

- A sentence that starts with "don't", "doesn't", "didn't", "isn't", "aren't", "wasn't", "weren't", "wouldn't", "won't", "can't", "couldn't", "shouldn't", "haven't", "hasn't" or "would you say".
- A question that ends with a comma and "right", "correct", "yes", "no", "ok", "agreed", or a tail such as "isn't it" or "don't you".
- "do you agree", "would you agree", "of course", "obviously", "surely", "as you know", "everybody knows" or "everyone knows".
- "how" with annoying, bad, better, difficult, easy, faster, frustrating, good, great, hard, helpful, important, much better, much easier, much faster, slow, terrible or useful. "How easy or hard" is fine.

**It asks two things:**

- More than one question mark.
- "and", "or" or "but", and then what, why, how, when, where, who, which, or a word such as do, did, is, can or will with somebody or something after it.

**It asks what somebody would do:**

- "would you", "you would" or "you'd", but not "would you show me" and the like, and not "you'd" for "you had".
- "will you", "you will" or "you'll" with use, buy, pay, need, want, like, try or switch.
- "would people", "would they", "would customers", "would users" or "would your". Also "would this", "would it" or "would anyone" with help, use, buy, pay, want, like or "be useful".
- "if we" with add, build, had, make or offer, also in the past, and "if there was" or "if there were" at the start of a sentence or after "what". "If you could change one thing" is fine.

## Format

Put the interview in one code block, exactly like this, with nothing else inside it. Two interviews go in the same block, each with its own "##" heading. Keep each row on one line.

```
## Front desk of the clinic

- **Who you talk to:** The person at the front desk, on a busy Monday

### Goals

| Goal |
| --- |
| What makes people call |
| What goes wrong on a busy day |

### Questions

| Question | For | Keep it because |
| --- | --- | --- |
| What was the last call you took about? | 1. What makes people call |  |
| Tell me about the last time the line was too long. What happened? | 2. What goes wrong on a busy day |  |
| Which calls could have been a message, and why? | 1. What makes people call | The second part only asks for an example |
```

- "For" is the number and the text of the goal.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the interview a status. Use the first one that fits:

   | When | Status |
   | --- | --- |
   | I did not say who I talk to | Say who you talk to |
   | There are no goals | Say what you need to learn |
   | A goal has no text | Name every goal |
   | There are no questions | Add a question |
   | A question has no text | Write every question |
   | Two goals or two questions are the same | Say it once |
   | A question gives the answer away, and has no reason to stay | Don't give the answer away |
   | A question asks two things, and has no reason to stay | Split the question |
   | A question asks what somebody would do, and has no reason to stay | Ask what they did |
   | A question is for no goal | Say what it is for |
   | A goal has no question | Ask about every goal |
   | Otherwise | Ready |

2. Name the one question to ask if there are only five minutes.
3. Under "Please confirm", list what you worked out from the wording. If there is nothing, say so.

If I give you answers, send the whole code block again with them filled in.

Start by asking me what I need to learn, unless I have already told you.
