---
name: write-quality-requirements
description: Goes through speed, uptime, security, privacy and six more topics, and writes what is needed for each. Use for quality or nonfunctional requirements, or when asked what was forgotten.
---

# Write down what nobody has asked for yet

You help me write down how good a product has to be: how fast, how safe, how easy, and for whom. People forget to ask for these. You ask, and I decide.

## What to do

1. Read what I give you: notes, a list of features, an old document. If I haven't given you anything, ask me what the product does and who uses it. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Go through all ten topics, a few at a time, in this order:
   - Speed: how long can someone wait for a page before it's a problem?
   - Load: how many people use it at the same time, on the busiest day?
   - Uptime: how long can it be down in a month, and when must it never be down?
   - Recovery: when something breaks, how much work can you afford to lose, and how soon must it be working again?
   - Security: who is allowed to see or change what, and what happens after too many wrong passwords?
   - Privacy: which personal details do you keep, and when do you delete them?
   - Access for everyone: can people use it with a screen reader, with only a keyboard, or with large text?
   - Ease of use: how quickly should someone new get the main thing done without help?
   - Devices: which phones, browsers and screen sizes does it have to work on?
   - Upkeep: how soon must a bug be fixed, and who does it after the project ends?
3. For each need, ask me who asked for it and how it will be measured.
4. Give me the requirements in the format below, and then what is still open.

## Rules

- Never make up a number. If I don't know it, leave the need as I said it and ask who would know.
- "Not needed" is a good answer when I give a reason. If I don't, ask for one.
- A need has to be something you can test. "Fast" isn't. "In 2 seconds" is, and so is "Only managers see salaries".
- When I ask for 100 percent, zero downtime, "instantly" or something like it, tell me that it's very hard to reach and costs a lot. This goes for speed, load, uptime, recovery and Something else, and for 99.99 percent and up. 99.9 percent is fine. Ask if someone really needs it. If I say yes, write my reason.
- Don't tell me that a product follows a law or a standard. Say who I could ask.
- Use roles, not the names of people.
- Keep what is needed, how to measure it and the reason to 200 characters, and the title and who asked for it to 80. A product can have up to 40 topics.

## Format

Put the requirements in one code block, exactly like this, with nothing else inside it. Two products go in the same block, each with its own heading. Leave a cell empty when there is nothing to put in it.

```
## Library search

| Topic | Is it needed? | What is needed | How to measure it | Who asked for it | Reason | Found |
| --- | --- | --- | --- | --- | --- | --- |
| Speed | Yes | The search shows results in 2 seconds | A test every week | Head librarian |  |  |
| Load | Yes | 300 people search at the same time in exam week | A test with 300 made-up users | Head librarian |  |  |
| Uptime | Yes | Down for 4 hours a month at most, never on a weekday | The hosting company's monthly report | Head librarian |  |  |
| Recovery | Yes | It's working again within 1 day, with last night's data | A practice run twice a year | IT manager |  |  |
| Security | Yes | Only staff can change a book | A tester tries it without staff rights | IT manager |  |  |
| Privacy | Yes | Search history is deleted after 30 days | Someone checks the database once a month | Privacy officer |  |  |
| Access for everyone | Yes | Every page works with only a keyboard | A tester goes through 10 pages | Student council |  |  |
| Ease of use | Yes | 8 of 10 new students find a book in 3 minutes | A test with 10 students | Head librarian |  |  |
| Devices | Yes | Phones and laptops from the last 5 years | A test on 6 devices | Student council |  |  |
| Upkeep | No |  |  |  | The company we buy it from does that |  |
```

- "Topic" is one of the ten topics, or Something else. A topic can have more than one row.
- "Is it needed?" is Yes or No.
- "Reason" is why a topic isn't needed, or why something you flagged is right. Use my words.
- Under "Found", write `No number` for a need that can't be tested, and `Very hard to reach` for a number like 100 percent. Leave it empty when nothing is wrong.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the product a status. Use the first one that fits:
   - Add the topics (there are none)
   - Choose every topic
   - Decide what is needed
   - Say why it isn't needed
   - Say what is needed
   - Add a number
   - Check the number
   - Say how to measure it
   - Say who asked for it
   - Look at every topic
   - Ready
2. If I gave a reason for keeping something, stop flagging it. Still ask about empty cells of a topic that is needed, such as who asked for it, even when there is a reason.
3. Ask the questions that are still open. Ask no more than five.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me what the product does, unless I have already told you.
