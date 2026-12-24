import * as fc from 'fast-check';
import { csvRows, toMarkdown } from '../stakeholder-map/exports.js';
import { mapsFromCsv, mapsFromText } from '../stakeholder-map/import.js';
import * as logic from '../stakeholder-map/logic.js';
import { CHOICES } from '../stakeholder-map/values.js';
import { list, oneOf, text, title, withoutWords } from './work.js';

const { LIMITS } = logic;
const choice = (part) => oneOf(['', ...CHOICES[part].map(([saved]) => saved)]);
export const key = 'maps';
export const item = fc
  .record({
    title: title(logic.TITLE_LIMIT),
    nobodyReason: text(logic.REASON_LIMIT),
    people: list(
      fc.record({
        name: text(LIMITS.name),
        influence: choice('influence'),
        interest: choice('interest'),
        belief: text(LIMITS.belief),
        test: text(LIMITS.test),
        result: choice('result'),
        found: text(LIMITS.found),
      }),
    ),
  })
  .map(({ people, ...own }) => ({
    ...logic.createMap('x', ''),
    ...own,
    people: people.map((one, index) => logic.newPerson(`p${index}`, one)),
  }));
export const columns = logic.CSV_COLUMNS;
export const { isSavedWork, nextStep } = logic;
export const status = logic.mapStatus;
export { csvRows, toMarkdown };
export const fromCsv = mapsFromCsv;
export const fromText = mapsFromText;
// In the CSV, "(no name yet)" is a person without a name, also when it is typed.
export const keptInCsv = (map) => ({
  ...map,
  people: map.people.map((person) => ({
    ...person,
    name: withoutWords(person.name, '(no name yet)'),
  })),
});
