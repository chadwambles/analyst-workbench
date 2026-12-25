import { describe, expect, test } from 'vitest';
import { newRow } from '../lib/sheet/work.js';
import { nextStep as nextInterviewStep } from './interview-planner/logic.js';
import { interviewOf } from './interview-planner/testInterview.js';
import { linesOf } from './survey-checker/findings.js';
import { sheet } from './survey-checker/logic.js';

// The interview planner and the survey checker find the same words in a question,
// with the code in src/lib/questionWords.js.

const TWO =
  'Asks two things. What does someone say if their answer is different for each one?';
const leads = (words) =>
  `Gives the answer away: "${words}". How would you ask it if you didn't know?`;
const find = (parts) => linesOf(newRow(sheet, 'questions', 'q1', parts));
const findText = (text) => find({ text, kind: 'words' });

describe('R9 and R10: the words both tools share', () => {
  // What the callout of the interview planner says about this question.
  const inInterview = (text) =>
    nextInterviewStep(interviewOf(['What goes wrong'], [[text, 1]]))?.message;

  test.each([
    ["Don't you hate the long line?", "don't you"],
    ['ISN\u2019T IT slow?', "isn't it"],
    ['isnt it slow?', 'isnt it'],
    ['It is slow, right?', 'right'],
    ['It is slow. Correct?', 'correct'],
    ['It is slow, is it?', 'is it'],
    ['Would you say it works?', 'would you say'],
    ['Do you agree that it works?', 'do you agree'],
    ['Would you agree that it works?', 'would you agree'],
    ['It works, of course?', 'of course'],
    ['Is it obviously slow?', 'obviously'],
    ['As you know, it is slow. Why?', 'as you know'],
    ['How great was your visit?', 'how great'],
    ['How much better is it?', 'how much better'],
    ['How hard is it to find a file?', 'how hard'],
  ])('AC-30: %s', (text, words) => {
    // Without an apostrophe, the spec does not say how it is written.
    const plain = (found) => found?.replaceAll("'", '');
    expect(findText(text).map(plain)).toEqual([plain(leads(words))]);
    expect(plain(inInterview(text))).toBe(
      plain(
        `Question 1 gives the answer away with "${words}". How would you ask it if you didn't know?`,
      ),
    );
  });

  test.each([
    'What happens? Who fixes it?',
    'What happens, and who fixes it?',
    'Does it break, and if so, how do you fix it?',
    'Did you call or did you write?',
  ])('AC-30: both split "%s"', (text) => {
    expect(findText(text)).toEqual([TWO]);
    expect(find({ text, answers: 'Bike, Other' })).toEqual([TWO]);
    expect(inInterview(text)).toBe(
      'Question 1 asks two things. People answer only one of them. Which one comes first?',
    );
  });

  test.each([
    "Don't worry about names. What happened?",
    'How do you agree on a date?',
    'How easy or hard was it?',
    'How does it go?',
    'How do you copy and paste them?',
    'What is allowed but is never done?',
    'And who fixes it?',
  ])('AC-30: both leave "%s"', (text) => {
    expect(findText(text)).toEqual([]);
    expect(inInterview(text)).toBeUndefined();
  });

  test('what someone would do is only for the interview planner', () => {
    expect(findText('Would you use an app for this?')).toEqual([]);
  });
});
