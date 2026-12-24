import * as fc from 'fast-check';
import { csvRows, toMarkdown } from '../prioritization-scorer/exports.js';
import {
  rankingsFromCsv,
  rankingsFromText,
} from '../prioritization-scorer/import.js';
import * as logic from '../prioritization-scorer/logic.js';
import * as values from '../prioritization-scorer/values.js';
import { line, list, oneOf, text, title, withoutWords } from './work.js';

const { LIMITS } = logic;
const choice = (part) =>
  oneOf(['', ...values.CHOICES[part].map(([saved]) => saved)]);
const number = (limit) =>
  fc.oneof(
    oneOf(['', '3', '1.5', '1,000', '-1', '0', '1/2', 'lots']),
    line(limit),
  );
export const key = 'rankings';
export const item = fc
  .record({
    title: title(logic.TITLE_LIMIT),
    method: oneOf(Object.keys(values.METHODS)),
    reachUnit: text(logic.REACH_UNIT_LIMIT),
    mustReason: text(logic.MUST_REASON_LIMIT),
    options: list(
      fc.record({
        name: text(LIMITS.name),
        reach: number(LIMITS.reach),
        effort: number(LIMITS.effort),
        work: number(LIMITS.work),
        why: text(LIMITS.why),
        ...Object.fromEntries(
          Object.keys(values.CHOICES).map((part) => [part, choice(part)]),
        ),
      }),
    ),
  })
  .map(({ options, ...own }) => ({
    ...logic.createRanking('x', '', own.method),
    ...own,
    options: options.map((one, index) => logic.newOption(`o${index}`, one)),
  }));
export const columns = logic.CSV_COLUMNS;
export const { isSavedWork, nextStep } = logic;
export const status = logic.rankingStatus;
export { csvRows, toMarkdown };
export const fromCsv = rankingsFromCsv;
export const fromText = rankingsFromText;
// In the CSV, "(no name yet)" is an option without a name, also when it is typed.
export const keptInCsv = (ranking) => ({
  ...ranking,
  options: ranking.options.map((option) => ({
    ...option,
    name: withoutWords(option.name, '(no name yet)'),
  })),
});
// The spec leaves the scores of the other methods out of Markdown, and what
// belongs to them.
export const keptInText = (ranking) => {
  const { method } = ranking;
  const kept = ['name', 'why', ...values.METHODS[method].parts];
  return {
    ...ranking,
    reachUnit: method === 'rice' ? ranking.reachUnit : '',
    mustReason: logic.hasTooManyMusts(ranking) ? ranking.mustReason : '',
    options: ranking.options.map((option) =>
      Object.fromEntries(
        Object.entries(option).map(([part, words]) => [
          part,
          kept.includes(part) ? words : '',
        ]),
      ),
    ),
  };
};
