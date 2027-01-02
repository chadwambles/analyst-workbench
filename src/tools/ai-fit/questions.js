// The eight questions and what each answer speaks for. Rules R7 and R8 in specs/ai-fit.md.
const LATER = { unknown: "I don't know" };
const FOUR = { yes: 'Yes', partly: 'Partly', no: 'No', ...LATER };

// Another answer can change what a line says.
const withRule =
  (words, without) =>
  ({ rule }) =>
    rule === 'no' ? without : words;

// ask: on the page and in Markdown. column: in the CSV. forAi and forOther: the line for
// each answer that has one, or a function of the job. find: how to find out, for "I don't know".
export const QUESTIONS = [
  {
    part: 'rule',
    ask: 'Can you write the rule down?',
    column: 'can you write the rule down',
    hint: '"If the amount is over 500, ask the manager" is a rule. "If the customer sounds angry" isn\'t, because somebody has to judge that. Choose "Partly" when only some of it is like the first.',
    forAi: {
      no: "The rule can't be written down. A simple rule won't do the whole job.",
    },
    forOther: {
      yes: 'You can write the rule down. A simple rule gives the same answer each time, and is usually cheaper to run.',
      partly: 'Only a part of the rule can be written down.',
      no: "The rule can't be written down. A person can do it without one.",
    },
    find: 'Try to write it down for ten real cases.',
  },
  {
    part: 'same',
    ask: 'Does the same input always need the same answer?',
    column: 'same answer each time',
    hint: 'Take one input, such as one letter, and give it to two people. Must the answer be the same? An AI can answer the same question in another way tomorrow.',
    forAi: { no: 'More than one answer can be right.' },
    forOther: {
      yes: withRule(
        "The same input needs the same answer each time. Only a rule promises that. An AI doesn't, and people differ too.",
        "The same input needs the same answer each time. An AI doesn't promise that, and people differ too. Decide how much difference is acceptable, and measure it.",
      ),
      partly: withRule(
        'Some inputs need the same answer each time. Only a rule promises that.',
        "Some inputs need the same answer each time. An AI doesn't promise that, and people differ too.",
      ),
    },
    find: 'Ask who uses the answer.',
  },
  {
    part: 'noticed',
    ask: 'Does somebody see a mistake before it does harm?',
    column: 'seen before it does harm',
    hint: 'Not "the customer will notice". And somebody who looks at hundreds a day misses some.',
    forAi: { yes: 'Somebody sees a mistake before it does harm.' },
    forOther: {
      partly: 'A mistake can go unseen.',
      no: 'A mistake can go unseen.',
    },
    find: 'Follow one answer, and see who looks at it.',
  },
  {
    part: 'cost',
    ask: 'What does a mistake cost?',
    column: 'what a mistake costs',
    choices: {
      small: 'Little',
      work: 'Somebody has to do work again',
      money: 'Money or trust',
      harm: 'It can hurt somebody',
      ...LATER,
    },
    forAi: {
      small: 'A mistake costs little.',
      work: 'A mistake means doing work again. Count how often that may happen. For example: with 200 a day, 1 wrong in 20 is 10 a day.',
    },
    forOther: {
      money: 'A mistake costs money or trust.',
      harm: 'A mistake can hurt somebody.',
    },
    find: 'Ask what the worst mistake could cost, and who would pay for it.',
  },
  {
    part: 'data',
    ask: 'May this data go to an AI service?',
    column: 'may the data go there',
    hint: 'Ask who looks after data at your work. Names and contracts often may not.',
    forAi: {},
    forOther: {
      partly: 'Only a part of the data may go there.',
      no: 'This data may not go to an AI service. Ask whoever looks after the data if there is another way, such as AI on your own computers.',
    },
    find: 'Ask before anybody tries it with real data.',
  },
  {
    part: 'tell',
    ask: 'Can you tell a right answer from a wrong one?',
    column: 'can you tell right from wrong',
    hint: 'If two people who know the work would disagree, choose "Partly".',
    forAi: { yes: 'You can tell a right answer from a wrong one.' },
    forOther: {
      partly:
        'People can disagree about what is right. Agree first on what a good answer must have, or a test says little.',
      no: 'Nobody can tell a right answer from a wrong one yet. Until somebody can, a test says nothing, whoever does the job.',
    },
    find: 'Let two people judge the same five answers.',
  },
  {
    part: 'examples',
    ask: 'Do you have examples with the right answer?',
    column: 'do you have examples',
    hint: "You need them to test it. 20 is a start and can show the big problems. It doesn't show how often it is right: even with 20 out of 20, about 1 in 7 can still be wrong.",
    forAi: { yes: 'You have examples to test it with.' },
    forOther: {
      partly:
        "You have only some examples with the right answer. With about 20 you can find the big problems. It still doesn't show how often it is right.",
      no: 'There are no examples with the right answer yet. Make them, or compare with how people do it now, before you trust it.',
    },
    find: 'Look for finished work from the last months.',
  },
  {
    part: 'people',
    ask: 'Does it decide something about a person, or help somebody decide?',
    column: 'decides about a person',
    hint: 'Such as hiring, shifts, pay, marks, a loan, insurance, housing, health or benefits. Putting people in an order counts too.',
    choices: { yes: 'Yes', no: 'No', ...LATER },
    forAi: {},
    forOther: {},
    find: 'Ask who is affected by the answer.',
  },
].map((one, index) => ({
  name: one.ask,
  choices: FOUR,
  ...one,
  number: index + 1,
}));
