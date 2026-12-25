// "Add several at once". Rule R5 in specs/stakeholder-map.md.

import { readCells, withoutMark } from '../../lib/import.js';
import {
  isNoName,
  LIMITS,
  newPerson,
  PART_NAMES,
  PEOPLE_LIMIT,
} from './logic.js';
import { CHOICES, isFilled, readChoice } from './values.js';

const oneLine = (text) => text.trim().replace(/\s*\n\s*/g, ' ');

// The cells of a pasted line, in the order on screen.
export const CELLS = [
  'name',
  'influence',
  'interest',
  'belief',
  'test',
  'result',
  'found',
];

// Adds the pasted people, all of them or none. Returns { map, ids, message }, or
// { problem } in words. makeId gives a new id each time.
export function addSeveral(map, text, makeId) {
  const added = [];
  for (const { line, cells: typed } of readCells(text)) {
    const cells = withoutMark(typed);
    if (!cells.some(isFilled)) continue;
    const sayNo = (problem) => ({
      problem: `Line ${line}: ${problem} Nothing was added.`,
    });
    if (cells.slice(CELLS.length).some(isFilled)) {
      return sayNo(`There are more than ${CELLS.length} cells.`);
    }
    const person = newPerson(makeId());
    for (const [index, part] of CELLS.entries()) {
      const cell = oneLine(cells[index] ?? '');
      const { value, problem } =
        part in CHOICES ? readChoice(part, cell) : { value: cell };
      if (problem) return sayNo(problem);
      if (value.length > LIMITS[part]) {
        return sayNo(
          `${PART_NAMES[part]} is ${value.length} characters. The limit is ${LIMITS[part]}.`,
        );
      }
      person[part] = part === 'name' && isNoName(value) ? '' : value;
    }
    added.push(person);
  }
  if (added.length === 0) return { problem: 'There is nothing to add yet.' };
  const total = map.people.length + added.length;
  if (total > PEOPLE_LIMIT) {
    return {
      problem: `That would make ${total} people. The limit is ${PEOPLE_LIMIT}. Nothing was added.`,
    };
  }
  return {
    map: { ...map, people: [...map.people, ...added] },
    ids: added.map(({ id }) => id),
    message: `Added ${added.length} ${added.length === 1 ? 'person' : 'people'}.`,
  };
}
