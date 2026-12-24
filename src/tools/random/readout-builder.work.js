import * as fc from 'fast-check';
import { GOES_TO, KINDS, NEEDS } from '../readout-builder/choices.js';
import { csvRows, toMarkdown } from '../readout-builder/exports.js';
import {
  readoutsFromCsv,
  readoutsFromText,
} from '../readout-builder/import.js';
import * as logic from '../readout-builder/logic.js';
import { line, list, oneOf, title, withoutWords } from './work.js';

const { FACT_LIMITS, LIMITS } = logic;
export const key = 'readouts';
export const item = fc
  .record({
    title: title(logic.TITLE_LIMIT),
    ...Object.fromEntries(
      Object.entries(LIMITS).map(([part, limit]) => [part, line(limit)]),
    ),
    need: oneOf(['', ...Object.keys(NEEDS)]),
    facts: list(
      fc.record({
        text: line(FACT_LIMITS.text),
        kind: oneOf(['', ...Object.keys(KINDS)]),
        goesTo: oneOf(Object.keys(GOES_TO)),
        sponsor: line(FACT_LIMITS.sponsor),
        team: line(FACT_LIMITS.team),
      }),
    ),
  })
  .map(({ facts, ...own }) => ({
    ...logic.createReadout('x', ''),
    ...own,
    facts: facts.map((one, index) => logic.newFact(`f${index}`, one)),
  }));
export const columns = logic.CSV_COLUMNS;
export const { isSavedWork, nextStep } = logic;
export const status = logic.readoutStatus;
export { csvRows, toMarkdown };
export const fromCsv = readoutsFromCsv;
export const fromText = readoutsFromText;
// In the CSV, "(no words yet)" is a fact without words, also when it is typed.
export const keptInCsv = (readout) => ({
  ...readout,
  facts: readout.facts.map((fact) => ({
    ...fact,
    text: withoutWords(fact.text, '(no words yet)'),
  })),
});
