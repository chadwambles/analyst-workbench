import { describe, expect, test } from 'vitest';
import {
  asksTwo,
  forNothing,
  leadingWords,
  problemOf,
  questionList,
  questionsFor,
  toTakeAlong,
  wouldWords,
} from './ask.js';
import { CLINIC, interviewOf, WHO } from './testInterview.js';

const words = (text) => text.split(' ');
const problem = (text, why = '') =>
  problemOf({ id: 'q1', text, goal: '', why });
const curly = (text) => text.replaceAll("'", '\u2019');

describe('R9: a word at the start that turns the question around', () => {
  const TURNS = words(
    "don't doesn't didn't isn't aren't wasn't weren't wouldn't won't can't couldn't shouldn't haven't hasn't",
  );

  test.each(TURNS)('"%s" is found with the word after it', (word) => {
    const found = `${word} the`;
    for (const start of ['', 'I see. ', 'I see! ', 'I see? ']) {
      expect(leadingWords(`${start}${word} the calls stop?`)).toBe(found);
    }
    expect(leadingWords(`${word.toUpperCase()} THE calls stop?`)).toBe(found);
    expect(leadingWords(`${curly(word)} the calls stop?`)).toBe(found);
  });

  test.each(TURNS)('"%s" is fine in the middle of a sentence', (word) => {
    expect(leadingWords(`Why ${word} the calls stop?`)).toBe('');
    expect(leadingWords(`On a busy day, ${word} the calls stop?`)).toBe('');
  });

  test.each(TURNS)('"%s" is fine inside a longer word', (word) => {
    expect(leadingWords(`x${word} the calls stop?`)).toBe('');
    expect(leadingWords(`${word}x the calls stop?`)).toBe('');
  });

  test('AC-20: the callout gets "don\'t you"', () => {
    expect(leadingWords("Don't you hate the long line?")).toBe("don't you");
    expect(leadingWords('Don\u2019t you hate the long line?')).toBe(
      "don't you",
    );
  });

  test('"do" and "did" at the start turn nothing around', () => {
    expect(leadingWords('Do you call them?')).toBe('');
    expect(leadingWords('Did the calls stop?')).toBe('');
  });
});

describe('R9: what comes at the end, after a comma', () => {
  test.each(['right', 'correct', 'yes', 'no', 'ok', 'agreed'])(
    '"%s"',
    (word) => {
      expect(leadingWords(`It is slow, ${word}?`)).toBe(word);
      expect(leadingWords(`It is slow, ${word}`)).toBe(word);
      expect(leadingWords(`It is slow, ${word.toUpperCase()}?`)).toBe(word);
      expect(leadingWords(`I was there. It is slow, ${word}?`)).toBe(word);
      // Without a comma, not at the end, or in a longer word.
      expect(leadingWords(`It is slow ${word}?`)).toBe('');
      expect(leadingWords(`It is slow, ${word} there?`)).toBe('');
      expect(leadingWords(`It is slow, ${word}x?`)).toBe('');
      expect(leadingWords(`It is slow, x${word}?`)).toBe('');
    },
  );

  const PLAIN = words(
    'do does did is are was were will would can could should have has',
  );
  const TURNED = words(
    "don't doesn't didn't isn't aren't wasn't weren't won't wouldn't can't couldn't shouldn't haven't hasn't",
  );
  const PEOPLE = words('I you he she it we they this that there');

  test.each([...PLAIN, ...TURNED])('a tail with "%s"', (word) => {
    for (const person of PEOPLE) {
      const tail = `${word} ${person}`;
      const found = tail.toLowerCase();
      expect(leadingWords(`The line is long, ${tail}?`)).toBe(found);
      expect(leadingWords(`The line is long, ${tail}`)).toBe(found);
      expect(leadingWords(`The line is long, ${curly(tail)}?`)).toBe(found);
      expect(leadingWords(`The line is long, ${tail.toUpperCase()}?`)).toBe(
        found,
      );
      expect(leadingWords(`The line is long ${tail}?`)).toBe('');
      expect(leadingWords(`The line is long, ${tail} now?`)).toBe('');
      expect(leadingWords(`The line is long, ${tail}x?`)).toBe('');
    }
  });

  test.each([
    'The line is long, may it?',
    'The line is long, is everybody?',
    'What do you do then, call them?',
  ])('no tail: %s', (text) => {
    expect(leadingWords(text)).toBe('');
  });

  test('a long text with the word at the very end', () => {
    // 292 + 8 = 300 characters, the most there can be.
    expect(leadingWords(`${'x'.repeat(292)}, right?`)).toBe('right');
  });
});

describe('R9: words that count anywhere', () => {
  const ANYWHERE = [
    'do you agree',
    'would you agree',
    'of course',
    'obviously',
    'surely',
    'as you know',
    'everybody knows',
    'everyone knows',
    ...[
      'annoying',
      'bad',
      'better',
      'difficult',
      'easy',
      'faster',
      'frustrating',
      'good',
      'great',
      'hard',
      'helpful',
      'important',
      'much better',
      'much easier',
      'much faster',
      'slow',
      'terrible',
      'useful',
    ].map((word) => `how ${word}`),
  ];

  test.each(ANYWHERE)('"%s"', (found) => {
    for (const text of [
      found,
      `${found} the line is long?`,
      `Tell me ${found} the line is long`,
      `The line is long ${found}?`,
      `I was there. Tell me ${found} it is. Then we go on.`,
      `Tell me ${found.toUpperCase()} it is`,
      `\u{1F680} caf\u00e9: ${found}, the line`,
    ]) {
      expect(leadingWords(text)).toBe(found);
    }
  });

  test.each(ANYWHERE)('"%s" is fine inside a longer word', (found) => {
    for (const text of [`x${found}`, `${found}x`, `${found}\u00e9`]) {
      expect(leadingWords(`Tell me ${text} it is`)).toBe('');
    }
  });

  test.each([
    'How long is it?',
    'How often is it hard?',
    'How is a good day?',
    'How much is it?',
    'Can you show good and bad ones?',
    'What is hard?',
    'Do you both agree?',
    'What does everybody know?',
  ])('only the words together count: %s', (text) => {
    expect(leadingWords(text)).toBe('');
  });
});

test.each([
  "It is slow, isn't it?",
  'How hard is it to find a file?',
  'Do you agree that it works?',
])('AC-21: %s gives the answer away', (text) => {
  expect(problem(text)).toBe('leading');
});

test.each(['', '   ', '?', '...', '\u{1F680}', '=1+1', 'x'.repeat(300)])(
  'nothing is found in %j',
  (text) => {
    expect(leadingWords(text)).toBe('');
    expect(asksTwo(text)).toBe(false);
    expect(wouldWords(text)).toBe('');
    expect(problem(text)).toBeNull();
  },
);

describe('R10: two things in one question', () => {
  test.each([
    ['What happens? Who fixes it?', true],
    ['Who? What? Where?', true],
    ['What happens? 2?', true],
    ['What happens? \u00c9?', true],
    ['What happened? Tell me more.', false],
    ['I was there. What happened?', false],
    ['What happened??', false],
    ['What happened? ?', false],
    ['What happened? ... ?!', false],
    ['What happened? \u{1F680}?', false],
    ['What happened', false],
  ])('more than one "?": %s', (text, isTwo) => {
    expect(asksTwo(text)).toBe(isTwo);
  });

  const ALONE = words('what why how when where who which');
  const STARTS = [
    ...ALONE,
    ...words(
      'do does did is are was were can could will would have has should',
    ),
  ];

  test.each(STARTS)('"%s" after "and", "or" or "but"', (word) => {
    for (const join of ['and', 'or', 'but']) {
      expect(asksTwo(`Tell me about it ${join} ${word} they call`)).toBe(true);
      // "Is", "do" and the like need somebody or something after them.
      expect(asksTwo(`Tell me about it, ${join} ${word}?`)).toBe(
        ALONE.includes(word),
      );
      expect(asksTwo(`Tell me about it, ${join} ${word} the line?`)).toBe(true);
      expect(asksTwo(`It breaks, ${join} if so ${word} they call`)).toBe(true);
      expect(
        asksTwo(`IT BREAKS ${join.toUpperCase()} ${word.toUpperCase()} IT`),
      ).toBe(true);
      // In a longer word, on either side.
      expect(asksTwo(`Tell me about it ${join} ${word}x`)).toBe(false);
      expect(asksTwo(`Tell me about it x${join} ${word} they`)).toBe(false);
      // With a word in between.
      expect(asksTwo(`Tell me about it ${join} then ${word} they`)).toBe(false);
    }
    expect(asksTwo(`Tell me ${word} they call`)).toBe(false);
  });

  test('"and if so, how" has a comma of its own', () => {
    expect(asksTwo('Does it break, and if so, how do you fix it?')).toBe(true);
  });

  test.each([
    'How do you copy and paste them?',
    'Which errors or issues come back?',
    'Do you use paper or a screen?',
    'What is there but not in use?',
    // "didn't" is not the word "did".
    "Did they call, or didn't they?",
  ])('one thing: %s', (text) => {
    expect(asksTwo(text)).toBe(false);
  });

  test.each([
    'What happens then, and who fixes it?',
    'What happens? Who fixes it?',
    'What happens, and who fixes it?',
  ])('AC-22: %s', (text) => {
    expect(problem(text)).toBe('two');
  });
});

describe('R11: what somebody would do', () => {
  const isFound = (text) => wouldWords(text) !== '';
  const ASKS = ['would you', 'you would', "you'd"];

  test.each(ASKS)('"%s"', (ask) => {
    expect(isFound(`${ask} call them?`)).toBe(true);
    expect(isFound(`What ${ask} do then?`)).toBe(true);
    expect(isFound(`I was there. What ${ask} pay for it?`)).toBe(true);
    expect(isFound(`What ${ask}?`)).toBe(true);
    expect(isFound(`What ${ask.toUpperCase()} do then?`)).toBe(true);
    expect(isFound(`What ${curly(ask)} do then?`)).toBe(true);
    expect(isFound(`What x${ask} do then?`)).toBe(false);
    expect(isFound(`What ${ask}x do then?`)).toBe(false);
  });

  test.each(words('tell show describe explain walk give mind share draw say'))(
    '"%s" after it only asks politely',
    (verb) => {
      for (const ask of ASKS) {
        expect(isFound(`${ask} ${verb} me more?`)).toBe(false);
        expect(isFound(`${ask} ${verb.toUpperCase()} me more?`)).toBe(false);
        expect(isFound(`${ask} ${verb}x me more?`)).toBe(true);
      }
    },
  );

  test('a polite question does not hide another one', () => {
    expect(isFound('Would you tell me what you would do?')).toBe(true);
  });

  test.each(words('use buy pay need want like try switch'))(
    '"will you %s"',
    (verb) => {
      for (const ask of ['will you', 'you will', "you'll"]) {
        expect(isFound(`${ask} ${verb} it?`)).toBe(true);
        expect(isFound(`When ${ask} ${verb}?`)).toBe(true);
        expect(isFound(`WHEN ${ask.toUpperCase()} ${verb} IT?`)).toBe(true);
        expect(isFound(`When ${curly(ask)} ${verb} it?`)).toBe(true);
        expect(isFound(`When ${ask} ${verb}x it?`)).toBe(false);
        expect(isFound(`When x${ask} ${verb} it?`)).toBe(false);
      }
    },
  );

  test.each(['When will you call?', 'Which list will you print?'])(
    'another word after "will you" is a plan: %s',
    (text) => {
      expect(isFound(text)).toBe(false);
    },
  );

  test.each([
    'would people',
    'would they',
    'would customers',
    'would users',
    'would your',
    ...words('add added build built had made make offer offered').map(
      (verb) => `if we ${verb}`,
    ),
  ])('"%s"', (ask) => {
    expect(isFound(`${ask} a new one`)).toBe(true);
    expect(isFound(`What happens ${ask} a new one?`)).toBe(true);
    expect(isFound(`What happens ${ask}?`)).toBe(true);
    expect(isFound(`I was there. ${ask.toUpperCase()} a new one?`)).toBe(true);
    expect(isFound(`What happens ${ask}x a new one?`)).toBe(false);
    expect(isFound(`What happens x${ask} a new one?`)).toBe(false);
  });

  test('the words that were found', () => {
    expect(wouldWords('how much would people pay?')).toBe('would people');
    expect(wouldWords('what if there was an app?')).toBe('if there was');
  });

  test.each([
    'If you could change one thing, what is it?',
    'What would it cost?',
    'What would help?',
    'What happens if we call?',
    'What happens if there is no answer?',
  ])('fine: %s', (text) => {
    expect(isFound(text)).toBe(false);
  });

  test.each(['Would you use an app for this?', 'How much would people pay?'])(
    'AC-23: %s',
    (text) => {
      expect(problem(text)).toBe('would');
    },
  );

  test('"Would you say" is for R9', () => {
    expect(wouldWords('Would you say it works?')).toBe('');
    expect(problem('Would you say it works?')).toBe('leading');
  });
});

describe('the problem of a question', () => {
  test.each([
    ['all three', "Don't you like it, and would you use it?", 'leading'],
    ['AC-26: leads, and two', "Isn't it slow, and who fixes it?", 'leading'],
    ['leads, and would', 'Would you agree?', 'leading'],
    ['two, and would', 'Would you use it, and why?', 'two'],
  ])('the first one counts: %s', (_, text, kind) => {
    expect(problem(text)).toBe(kind);
  });

  test.each([
    "Don't you hate the long line?",
    'What happens? Who fixes it?',
    'Would you use an app for this?',
  ])('AC-25: "Keep it because" closes it: %s', (text) => {
    expect(problem(text, 'They used these words')).toBeNull();
    expect(problem(text, '   ')).not.toBeNull();
  });
});

// Questions that a careful interviewer asks. None of them may be found.
test.each([
  // AC-24
  'How do you copy and paste them?',
  'Would you show me how you do that?',
  'How often does it go wrong?',
  // R9 and R11
  'How does it go?',
  'If you could change one thing, what would it be?',
  'What was the last call you took about?',
  'Tell me about the last time the line was too long. What happened?',
  'Walk me through your last Monday morning.',
  'What happened the last time the line was too long?',
  'Tell me about the last patient who had to wait.',
  'What do you do first when you come in?',
  'Which part of the day takes the most time?',
  'Who do you call when the system is down?',
  'How often does that happen in a week?',
  'How do you know that an order is complete?',
  'What did you do when the printer stopped?',
  'How long did it take last time?',
  'Can you show me the last one you filled in?',
  'Where do you write that down now?',
  'What have you tried so far?',
  'What made you stop using the old form?',
  'How many calls came in yesterday?',
  'How much of your day goes to email?',
  'What happens to a request after you send it?',
  'Who else needs this list?',
  "What don't you like about the new form?",
  "Why can't they do it themselves?",
  'When did somebody last ask you for this?',
  'Could you draw how the work moves between the teams?',
  'Would you mind sharing the last report you made?',
  'Would you walk me through it?',
  'How does it go on a busy day?',
  'What did you do right after the call?',
  'What do you see on the screen right now?',
  'How do you keep the paper and the digital list the same?',
  'Which errors or issues come back every month?',
  'What is hard about it?',
  'What is the most important number on this page?',
  'How do you decide who goes first?',
  'Do you use the list, the calendar or something else?',
  'What do people ask you for most?',
  'What does a good day look like?',
  'Is there anything you do by hand, every day?',
  'How did you learn to do this?',
  'What did you have to look up yesterday?',
  'Who signs off on a change, and in what order?',
  'What do you do when there is no answer?',
  'What would happen if nobody did this?',
  'How do you keep track of courses?',
  'What did the customer say, word for word?',
  'Which step do you skip when you are in a hurry?',
  'When was the last time you worked around the system?',
  'How well did the last training prepare you?',
  'What do you check before you press send?',
  'How do you and the night shift share notes?',
  'What is still unclear to new people?',
  'What do you wish you had known?',
  'How do you tell a new patient from an old one?',
  'Tell me about a day when nothing worked.',
  'Do you remember the last time it went wrong?',
])('AC-24: nothing is found in "%s"', (text) => {
  expect(problem(text)).toBeNull();
});

describe('R12: what each question is for', () => {
  test('AC-27: every goal with text has the numbers of its questions', () => {
    const interview = interviewOf(
      ['What makes people call', '   ', 'What goes wrong', 'Who helps'],
      [
        ['What was the last call about?', 3],
        ['Who called?', 1],
        ['What happened then?', 3],
      ],
    );
    expect(questionsFor(interview)).toEqual([
      { id: 'g1', text: 'What makes people call', numbers: [2] },
      { id: 'g3', text: 'What goes wrong', numbers: [1, 3] },
      { id: 'g4', text: 'Who helps', numbers: [] },
    ]);
    expect(forNothing(interview)).toEqual([]);
  });

  test('without goals there are no rows', () => {
    expect(questionsFor(interviewOf([], [['Who called?']]))).toEqual([]);
    expect(questionsFor(interviewOf(['', ' ']))).toEqual([]);
  });

  test('AC-28: the numbers of questions for nothing are their places', () => {
    const interview = interviewOf(
      ['What makes people call'],
      [['  '], ['Who called?'], ['What about?', 1], ['And then?'], ['']],
    );
    expect(forNothing(interview)).toEqual([2, 4]);
    expect(forNothing(interviewOf())).toEqual([]);
  });
});

describe('R13: the questions to take along', () => {
  test('AC-29: who, an empty line and the list, without goals and reasons', () => {
    expect(questionList(CLINIC).trimEnd().split('\n')).toEqual([
      `Questions for ${WHO}`,
      '',
      '1. What was the last call you took about?',
      '2. Tell me about the last time the line was too long. What happened?',
      '3. Which calls could have been a message, and why?',
    ]);
  });

  test('AC-30: a question without text is left out, and the numbers go on', () => {
    const interview = interviewOf(
      ['What makes people call'],
      [
        ['Who called?', 1],
        ['   ', 1],
        ['What about?', 1],
      ],
    );
    expect(toTakeAlong(interview)).toEqual(['Who called?', 'What about?']);
    expect(questionList(interview).trimEnd().split('\n').slice(2)).toEqual([
      '1. Who called?',
      '2. What about?',
    ]);
  });

  test.each(['', '   '])('without who (%j), it has the title', (who) => {
    const interview = interviewOf([], [['Who called?']], { who });
    expect(questionList(interview).split('\n')[0]).toBe(
      'Questions for Front desk of the clinic',
    );
  });

  test('it is plain text, so symbols stay as they were typed', () => {
    const texts = [
      '=1+1 | *all* of `it`?',
      'Le caf\u00e9 \u{1F680}, "really"?',
      '- # @home',
      'x'.repeat(300),
    ];
    const interview = interviewOf(
      [],
      texts.map((text) => [text]),
    );
    expect(toTakeAlong(interview)).toEqual(texts);
    expect(questionList(interview).trimEnd().split('\n').slice(2)).toEqual(
      texts.map((text, index) => `${index + 1}. ${text}`),
    );
  });

  test('nothing with text is nothing to take along', () => {
    expect(toTakeAlong(interviewOf())).toEqual([]);
    expect(toTakeAlong(interviewOf([], [[''], ['  ']]))).toEqual([]);
  });
});

describe('good questions that an earlier list turned away', () => {
  test.each([
    'How easy or hard was it to find?',
    'What would you say takes the longest?',
    'What do you need to see clearly on the screen?',
    'What is allowed but is never done?',
    'What do you do when they call and are angry?',
    'And who fixes it?',
    'So it broke. But what happened then?',
    'Which form tells you if there was a mistake?',
    'What did you think you would find?',
    'Would you please show me?',
    'If you could change one thing, what would you change?',
    'If you could keep one part, which one would you keep?',
    "What did you do when you saw you'd sent the wrong file?",
    "Which form did you say you'd filled in?",
    'How did you find out if we had it in stock?',
    'How do you agree on a delivery date with the supplier?',
    "Don't worry about names. What happened?",
    'Would you share your screen?',
    'Would you give us an example?',
    'How long is it between the call and when somebody comes?',
    'What happens when it is busy or when somebody is ill?',
    'What would it cost?',
    'Tell me about the last return you handled, and what happened then.',
    "How did you decide who gets a refund and who doesn't?",
    'How do you know when to stop and when to go on?',
    'What did the letter say you would get?',
    'What had you hoped you would get?',
    'If you had a magic wand, what would you change?',
  ])('%s', (text) => {
    expect(problem(text)).toBeNull();
  });

  test.each([
    ['Would you say it is slow?', 'leading'],
    ['We are done. Would you say it works?', 'leading'],
    ["It is slow, isn't it. What then?", 'leading'],
    ['What was wrong, and is it still there?', 'two'],
    ['What was wrong, and, if so, who fixed it?', 'two'],
    ['Caf\u00e9 and who?', 'two'],
    ['What if there was an app?', 'would'],
    ['Hello. If there were an app?', 'would'],
    ['Do you think you would use it?', 'would'],
    ['If you could order online, would you use it?', 'would'],
    ['If you could order online, what would you pay?', 'would'],
    ["You'd use it?", 'would'],
    ['What happens if we had one?', 'would'],
    ['Do you agree with the date?', 'leading'],
    ["Don't worrying calls come in?", 'leading'],
    ['Would you share your location with the app?', 'would'],
    ['Would you give up your spreadsheet for this?', 'would'],
    ['Would this help you?', 'would'],
    ['Would anyone use it?', 'would'],
    ['Would it be useful to see it?', 'would'],
    ['When did it start and when did it stop?', 'two'],
    ['What do you do & how long does it take?', 'two'],
    ['When to stop and what to do?', 'two'],
    ['Who did it and who does it now?', 'two'],
    ['What was wrong, and what happened then?', 'two'],
    ['It is slow, right ?', 'leading'],
    ['It is slow. Right?', 'leading'],
    ['Dont you hate it?', 'leading'],
    ['It is slow, isnt it?', 'leading'],
    ["So, isn't it slow?", 'leading'],
    ['"Isn\'t it slow?"', 'leading'],
    ['Would a button help?', 'would'],
    ['Could you see yourself using this?', 'would'],
    ['If you had an app, would you use it?', 'would'],
    ['When did it start or when did you see it?', 'two'],
    ['Where is it and when do they come?', 'two'],
  ])('%s is still found', (text, kind) => {
    expect(problem(text)).toBe(kind);
  });
});
