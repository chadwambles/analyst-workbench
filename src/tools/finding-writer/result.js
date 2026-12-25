// R14 in specs/finding-writer.md: the finding to send.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';

const HOW = {
  test: 'A controlled test',
  numbers:
    'Numbers we already had, so this shows what happened together and not why',
  asked: 'People told us',
  watched: 'We watched it happen',
};

const inOneLine = ({ text, source }) =>
  isFilled(source)
    ? `${withEnd(text, '.')} Source: ${withEnd(source, '.')}`
    : withEnd(text, '.');

// See TextResult. Null while there is no claim.
export function resultOf(finding) {
  const { title, claim, how, limits, matters, next, facts } = finding;
  if (!isFilled(claim)) return null;
  return {
    title,
    parts: [
      { text: withEnd(claim, '.') },
      {
        heading: 'What we saw',
        items: facts.filter(({ text }) => isFilled(text)).map(inOneLine),
      },
      { heading: 'How we know', text: HOW[how] },
      { heading: "What it can't tell you", text: limits },
      { heading: 'Why it matters', text: matters },
      { heading: 'What to do', text: next },
    ],
  };
}

const copied = (toText) => (finding) => {
  const result = resultOf(finding);
  return result ? toText(result) : '';
};
export const resultMarkdown = copied(toMarkdownResult);
export const resultPlain = copied(toPlainResult);
