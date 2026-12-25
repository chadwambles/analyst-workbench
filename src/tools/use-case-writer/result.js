// R12 in specs/use-case-writer.md: the use case to read.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';

const stepWords = ({ text, who }) => {
  const what = isFilled(text) ? text.trim() : 'No text yet';
  return isFilled(who) ? `${who.trim()}: ${what}` : what;
};

function pathWords({ when, step, then, ends, back }, steps) {
  const numberOf = (id) => steps.findIndex((one) => one.id === id) + 1;
  const [at, to] = [numberOf(step), numberOf(back)];
  return [
    `${at ? `At step ${at}: ` : ''}${withEnd(when, '.')}`,
    withEnd(then, '.'),
    ends === 'back' && to > 0 && `Back to step ${to}.`,
    ends === 'end' && 'It ends there.',
  ]
    .filter(Boolean)
    .join(' ');
}

// See TextResult. Null while there is nothing to show.
export function caseOf({ title, steps, paths, ...useCase }) {
  if (!steps.some(({ text }) => isFilled(text))) return null;
  const { who, goal, before, after, only } = useCase;
  const isOnly = paths.length === 0 && isFilled(only);
  return {
    title,
    parts: [
      { heading: 'Who', text: who },
      { heading: 'What they want', text: goal },
      { heading: 'What has to be true first', text: before },
      { heading: 'What is true after', text: after },
      { heading: 'Main path', steps: steps.map(stepWords) },
      isOnly
        ? {
            heading: 'What else can happen',
            body: `Nothing. ${withEnd(only, '.')}`,
          }
        : {
            heading: 'What else can happen',
            items: paths
              .filter(({ when }) => isFilled(when))
              .map((path) => pathWords(path, steps)),
          },
    ],
  };
}

const copied = (toText) => (useCase) => {
  const result = caseOf(useCase);
  return result ? toText(result) : '';
};
export const caseText = copied(toMarkdownResult);
export const casePlain = copied(toPlainResult);
