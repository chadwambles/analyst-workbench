// R15 in specs/data-request.md: the request to send.
import { isFilled } from '../../lib/sheet/work.js';
import { toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { startsAsking } from './findings.js';

const endOf = (text) => (startsAsking(text) ? '?' : '.');

const inOneLine = ({ text, part }) =>
  isFilled(part)
    ? `${withEnd(text, endOf(text))} Look at: ${withEnd(part, '.')}`
    : withEnd(text, endOf(text));

// See TextResult. Null while no question has text.
export function requestOf(request) {
  const questions = request.questions.filter(({ text }) => isFilled(text));
  if (questions.length === 0) return null;
  const { title, asker, decision, decider, by, have, none } = request;
  const hasNone = isFilled(none);
  return {
    title,
    parts: [
      { heading: 'What we want to know', steps: questions.map(inOneLine) },
      hasNone
        ? { heading: 'No decision', text: none }
        : { heading: 'What we will decide', text: decision },
      { heading: 'Who decides', text: hasNone ? '' : decider },
      { heading: 'By when', text: by },
      { heading: 'What we already have', text: have },
      { heading: 'Who is asking', text: asker },
    ],
  };
}

export function requestText(request) {
  const result = requestOf(request);
  return result ? toPlainResult(result) : '';
}
