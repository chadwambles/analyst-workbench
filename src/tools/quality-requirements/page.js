// R12 in specs/quality-requirements.md: the requirements to send.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { isNeed } from './findings.js';
import { notLookedAt, TOPICS } from './topics.js';

const point = ({ need, measure, who }) =>
  [
    withEnd(need, '.'),
    isFilled(measure) && `How to measure it: ${withEnd(measure, '.')}`,
    isFilled(who) && `Who asked for it: ${withEnd(who, '.')}`,
  ]
    .filter(Boolean)
    .join(' ');

const notNeeded = ({ topic, why }) =>
  isFilled(why) ? `${TOPICS[topic]}: ${withEnd(why, '.')}` : TOPICS[topic];

// See TextResult. Null while there is nothing to show.
export function pageOf(product) {
  const rows = product.topics.filter(({ topic }) => topic !== '');
  const needs = rows.filter(isNeed);
  const others = rows.filter(({ needed }) => needed === 'no');
  if (needs.length === 0 && !others.some(({ why }) => isFilled(why))) {
    return null;
  }
  const open = rows
    .filter((row) => row.needed === 'yes' && !isNeed(row))
    .map(({ topic }) => TOPICS[topic]);
  const headings = [...new Set(needs.map(({ topic }) => topic))];
  return {
    title: product.title,
    parts: [
      ...headings.map((id) => ({
        heading: TOPICS[id],
        items: needs.filter(({ topic }) => topic === id).map(point),
      })),
      { heading: 'Still to write', items: [...new Set(open)] },
      { heading: 'Not needed', items: others.map(notNeeded) },
      {
        heading: 'Not looked at yet',
        items: notLookedAt(product).map((id) => TOPICS[id]),
      },
    ],
  };
}

const copied = (toText) => (product) => {
  const result = pageOf(product);
  return result ? toText(result) : '';
};
export const pageText = copied(toMarkdownResult);
export const pagePlain = copied(toPlainResult);
