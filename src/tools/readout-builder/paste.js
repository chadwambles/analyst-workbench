// "Add several at once". Rule R8 in specs/readout-builder.md.

import { readCells, withoutMark } from '../../lib/import.js';
import { readChoice } from './choices.js';
import {
  FACT_LIMIT,
  FACT_LIMITS,
  isNoWords,
  newFact,
  PART_NAMES,
} from './logic.js';
import { isFilled } from './versions.js';

const oneLine = (text) => text.trim().replace(/\s*\n\s*/g, ' ');

// The cells of a pasted line, in the order on screen.
const CELLS = ['text', 'kind', 'goesTo', 'sponsor', 'team'];

// Adds the pasted facts, all of them or none. Returns { readout, ids, message },
// or { problem } in words. makeId gives a new id each time.
export function addSeveral(readout, text, makeId) {
  const added = [];
  for (const { line, cells: typed } of readCells(text)) {
    const sayNo = (problem) => ({
      problem: `Line ${line}: ${problem} Nothing was added.`,
    });
    const cells = withoutMark(typed);
    if (!cells.some(isFilled)) continue;
    if (cells.slice(CELLS.length).some(isFilled)) {
      return sayNo(`There are more than ${CELLS.length} cells.`);
    }
    const parts = Object.fromEntries(
      CELLS.map((part, index) => [part, oneLine(cells[index] ?? '')]),
    );
    for (const [part, limit] of Object.entries(FACT_LIMITS)) {
      const { length } = parts[part];
      if (length > limit) {
        return sayNo(
          `${PART_NAMES[part]} is ${length} characters. The limit is ${limit}.`,
        );
      }
    }
    for (const part of ['kind', 'goesTo']) {
      const { value, problem } = readChoice(part, parts[part]);
      if (problem) return sayNo(problem);
      parts[part] = value;
    }
    if (isNoWords(parts.text)) parts.text = '';
    added.push(newFact(makeId(), parts));
  }
  if (added.length === 0) return { problem: 'There is nothing to add yet.' };
  const total = readout.facts.length + added.length;
  if (total > FACT_LIMIT) {
    return {
      problem: `That would make ${total} facts. The limit is ${FACT_LIMIT}. Nothing was added.`,
    };
  }
  return {
    readout: { ...readout, facts: [...readout.facts, ...added] },
    ids: added.map(({ id }) => id),
    message: `Added ${added.length} ${added.length === 1 ? 'fact' : 'facts'}.`,
  };
}
