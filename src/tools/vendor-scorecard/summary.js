// R12 in specs/vendor-scorecard.md: what to send to the people who decide.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { sheet } from './logic.js';
import { leftOutLine, resultOf, verdictOf } from './points.js';

const SCORES = sheet.tables.needs.parts.score1.choices;

function totalLine({ name, total, failed, isOpen }, hasMusts) {
  const words = `${name}: ${total} of 100.`;
  if (failed.length > 0)
    return `${words} Not in the ranking. Misses: ${withEnd(failed.join(', '), '.')}`;
  if (!hasMusts) return words;
  return isOpen
    ? `${words} Not every must-have is scored yet.`
    : `${words} Has every must-have.`;
}

const weakPoints = (needs, { number }) =>
  needs
    .filter(
      (need) =>
        isFilled(need.need) && ['0', '1'].includes(need[`score${number}`]),
    )
    .map((need) =>
      `${need.need.trim()}: ${SCORES[need[`score${number}`]]}. ${withEnd(need[`proof${number}`], '.')}`.trim(),
    );

// See TextResult. Null while there is nothing to show.
export function summaryOf(card) {
  const result = resultOf(card);
  if (!result) return null;
  return {
    title: card.title,
    parts: [
      { text: verdictOf(result) },
      { text: leftOutLine(result) },
      { heading: 'What decides', text: result.isClose ? card.tie : '' },
      {
        heading: 'Totals',
        items: result.rows.map((row) => totalLine(row, result.hasMusts)),
      },
      ...result.rows.map((row) => ({
        heading: `${row.name}: weak points`,
        items: weakPoints(card.needs, row),
      })),
    ],
  };
}

const copied = (toText) => (card) => {
  const summary = summaryOf(card);
  return summary ? toText(summary) : '';
};
export const summaryText = copied(toMarkdownResult);
export const summaryPlain = copied(toPlainResult);
