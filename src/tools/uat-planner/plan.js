// R12 in specs/uat-planner.md: the plan to send.
import { isFilled, plain } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { minutesOf, testsOf } from './time.js';

const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;

function work(area) {
  const [tests, minutes] = [testsOf(area), minutesOf(area)];
  if (tests && minutes)
    return `${count(tests, 'test')} of about ${count(minutes, 'minute')}.`;
  if (tests) return `${count(tests, 'test')}.`;
  return minutes ? `About ${count(minutes, 'minute')} for one test.` : '';
}

const areaWords = (area) =>
  [
    `${isFilled(area.day) ? `${area.day.trim()}: ` : ''}${withEnd(area.area, '.')}`,
    work(area),
    isFilled(area.data) && `You need: ${withEnd(area.data, '.')}`,
  ]
    .filter(Boolean)
    .join(' ');

// See TextResult. Null while there is nothing to show.
export function planOf({ title, done, signer, areas }) {
  const named = areas.filter(({ area }) => isFilled(area));
  if (named.length === 0) return null;
  const testers = new Map();
  for (const area of named) {
    const key = plain(area.who);
    if (!testers.has(key)) testers.set(key, { who: area.who.trim(), own: [] });
    testers.get(key).own.push(areaWords(area));
  }
  const group = ({ who, own }) => ({
    heading: who || 'No tester yet',
    items: own,
  });
  const nobody = testers.get('');
  testers.delete('');
  return {
    title,
    parts: [
      { heading: 'When we are done', text: done },
      { heading: 'Who signs off', text: signer },
      ...[...testers.values()].map(group),
      ...(nobody ? [group(nobody)] : []),
    ],
  };
}

const copied = (toText) => (plan) => {
  const result = planOf(plan);
  return result ? toText(result) : '';
};
export const planText = copied(toMarkdownResult);
export const planPlain = copied(toPlainResult);
