// R16 in specs/survey-checker.md: the survey as people will see it.
import { isFilled } from '../../lib/sheet/work.js';
import { answersOf } from './answers.js';

const HINTS = {
  several: 'Choose all that apply.',
  words: 'Answer in your own words.',
};

// [{ id, text, hint, answers }], of the questions with text.
export const questionsIn = ({ questions }) =>
  questions
    .filter(({ text }) => isFilled(text))
    .map((question) => ({
      id: question.id,
      text: question.text.trim(),
      hint: HINTS[question.kind] ?? '',
      answers: question.kind === 'words' ? [] : answersOf(question),
    }));

// What "Copy survey" copies.
export const surveyText = (survey) =>
  questionsIn(survey)
    .map(({ text, hint, answers }, index) =>
      [
        `${index + 1}. ${text}`,
        hint && `   ${hint}`,
        ...answers.map((answer) => `   - ${answer}`),
      ]
        .filter(Boolean)
        .concat('')
        .join('\n'),
    )
    .join('\n');
