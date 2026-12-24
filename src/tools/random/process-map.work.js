import * as fc from 'fast-check';
import { csvRows, toMarkdown } from '../process-map/exports.js';
import { END, NEXT } from '../process-map/flow.js';
import { mapsFromCsv, mapsFromText } from '../process-map/import.js';
import * as logic from '../process-map/logic.js';
import { list, oneOf, text, title, withoutWords } from './work.js';

const { LIMITS } = logic;
const place = fc.oneof(oneOf([NEXT, END, '']), fc.nat(5));
export const key = 'maps';
export const item = fc
  .record({
    title: title(logic.TITLE_LIMIT),
    noQuestionReason: text(logic.REASON_LIMIT),
    steps: list(
      fc.record({
        name: text(LIMITS.name),
        who: text(LIMITS.who),
        next: place,
        ifNo: place,
      }),
      6,
    ),
  })
  .map(({ steps, ...own }) => {
    // A step goes to another step in the list, never to itself.
    const goTo = (value, index, other) => {
      if (typeof value === 'string') return value;
      return value < steps.length && value !== index ? `step-${value}` : other;
    };
    return {
      ...logic.createMap('x', ''),
      ...own,
      steps: steps.map((step, index) =>
        logic.newStep(`step-${index}`, {
          ...step,
          next: goTo(step.next, index, NEXT),
          ifNo: goTo(step.ifNo, index, ''),
        }),
      ),
    };
  });
export const columns = logic.CSV_COLUMNS;
export const { isSavedWork, nextStep } = logic;
export const status = logic.mapStatus;
export { csvRows, toMarkdown };
export const fromCsv = mapsFromCsv;
export const fromText = mapsFromText;
// In the CSV, "(no name yet)" is a step without a name, also when it is typed.
export const keptInCsv = (map) => ({
  ...map,
  steps: map.steps.map((step) => ({
    ...step,
    name: withoutWords(step.name, '(no name yet)'),
  })),
});
