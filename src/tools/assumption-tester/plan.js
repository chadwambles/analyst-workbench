// R14 in specs/assumption-tester.md: the plan to send.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { sheet } from './logic.js';
import { firstOf, orderOf } from './order.js';

const { harm } = sheet.tables.assumptions.parts;
const LENGTHS = {
  day: 'Takes a day or less.',
  week: 'Takes a week or less.',
  longer: 'Takes longer than a week.',
};

const saw = ({ assumption, evidence }) =>
  isFilled(evidence)
    ? withEnd(`${assumption.trim()}: ${evidence.trim()}`, '.')
    : withEnd(assumption, '.');

// See TextResult. Null while there is nothing to test first.
export function planOf(idea) {
  const first = firstOf(idea);
  if (!first) return null;
  const order = orderOf(idea);
  const those = (kind) =>
    order.filter(({ need }) => need === kind).map(({ row }) => row);
  return {
    title: idea.title,
    parts: [
      { heading: 'Test this first', text: withEnd(first.assumption, '.') },
      { heading: "If it's wrong", text: `${harm.choices[first.harm]}.` },
      {
        heading: 'The test',
        text: isFilled(first.test)
          ? `${withEnd(first.test, '.')} ${LENGTHS[first.length] ?? ''}`.trim()
          : '',
      },
      {
        heading: 'Stop if',
        text: isFilled(first.stop) ? withEnd(first.stop, '.') : '',
      },
      {
        heading: 'Test later',
        items: those('later').map(({ assumption }) => withEnd(assumption, '.')),
      },
      { heading: 'What we saw', items: those('seen').map(saw) },
      { heading: 'What turned out wrong', items: those('wrong').map(saw) },
    ],
  };
}

const copied = (toText) => (idea) => {
  const plan = planOf(idea);
  return plan ? toText(plan) : '';
};
export const planText = copied(toMarkdownResult);
export const planPlain = copied(toPlainResult);
