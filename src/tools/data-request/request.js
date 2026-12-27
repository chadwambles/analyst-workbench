// R15 in specs/data-request.md: the request to send.
import { isFilled } from '../../lib/sheet/work.js';
import { toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { noDecisionWords } from './findings.js';

const inOneLine = ({ text, part }) =>
  isFilled(part)
    ? `${withEnd(text)} Data needed: ${withEnd(part, '.')}`
    : withEnd(text);

// See TextResult. Null while no question has text.
export function requestOf(request) {
  const questions = request.questions.filter(({ text }) => isFilled(text));
  if (questions.length === 0) return null;
  const { title, asker, decision, decider, by, have, none } = request;
  // A real decision stays in the request, also with a reason beside it.
  const hasNone =
    isFilled(none) && (!isFilled(decision) || noDecisionWords(decision) !== '');
  return {
    title,
    parts: [
      { heading: 'What we want to know', steps: questions.map(inOneLine) },
      ...(hasNone
        ? [{ heading: 'No decision', text: none }]
        : [
            { heading: 'What we will decide', text: decision },
            { heading: 'Who decides', text: decider },
            { heading: 'About the decision', text: none },
          ]),
      { heading: 'Answers needed by', text: by },
      { heading: 'What we already have', text: have },
      { heading: 'Who is asking', text: asker },
    ],
  };
}

export function requestText(request) {
  const result = requestOf(request);
  return result ? toPlainResult(result) : '';
}
