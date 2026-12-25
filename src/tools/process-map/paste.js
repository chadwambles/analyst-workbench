// "Add several at once". Rule R6 in specs/process-map.md.

import { readCells, withoutMark } from '../../lib/import.js';
import { isFilled } from './flow.js';
import { isNoName, LIMITS, newStep, PART_NAMES, STEP_LIMIT } from './logic.js';
import { linkSteps, readPlace } from './places.js';

const oneLine = (text) => text.trim().replace(/\s*\n\s*/g, ' ');

// The cells of a pasted line, in the order on screen.
const CELL_COUNT = 4;

// A numbered list keeps its numbers when it is copied. Word puts a tab after them.
// They only go when every line has the right one.
function withoutNumbers(rows) {
  const typed = rows.map(([first]) => first.match(/^\s*(\d+)[.)](?:\s+|$)/));
  if (!typed.every((match, index) => Number(match?.[1]) === index + 1)) {
    return rows;
  }
  return rows.map(([first, ...others], index) => {
    const rest = first.slice(typed[index][0].length);
    return isFilled(rest) || others.length === 0 ? [rest, ...others] : others;
  });
}

// Adds the pasted steps, all of them or none. A number in a cell means a line of
// the paste, without counting empty ones. Returns { map, ids, message }, or
// { problem } in words. makeId gives a new id each time.
export function addSeveral(map, text, makeId) {
  const sayNo = (index, problem) => ({
    problem: `Line ${index + 1}: ${problem} Nothing was added.`,
  });
  const rows = withoutNumbers(
    readCells(text)
      .map(({ cells }) => withoutMark(cells))
      .filter((cells) => cells.some(isFilled)),
  );
  const added = [];
  for (const [index, cells] of rows.entries()) {
    if (cells.slice(CELL_COUNT).some(isFilled)) {
      return sayNo(index, `There are more than ${CELL_COUNT} cells.`);
    }
    const [name, who, next, ifNo] = Array.from({ length: CELL_COUNT }, (_, i) =>
      oneLine(cells[i] ?? ''),
    );
    for (const [part, typed] of Object.entries({ name, who })) {
      if (typed.length > LIMITS[part]) {
        return sayNo(
          index,
          `${PART_NAMES[part]} is ${typed.length} characters. The limit is ${LIMITS[part]}.`,
        );
      }
    }
    added.push({
      id: makeId(),
      number: index + 1,
      name: isNoName(name) ? '' : name,
      who,
      next: readPlace('next', next),
      ifNo: readPlace('ifNo', ifNo),
    });
  }
  if (added.length === 0) return { problem: 'There is nothing to add yet.' };
  const total = map.steps.length + added.length;
  if (total > STEP_LIMIT) {
    return {
      problem: `That would make ${total} steps. The limit is ${STEP_LIMIT}. Nothing was added.`,
    };
  }
  const { links, problem, index } = linkSteps(added, 'line');
  if (problem) return sayNo(index, problem);
  const steps = added.map(({ id, name, who }, place) =>
    newStep(id, { name, who, ...links[place] }),
  );
  return {
    map: { ...map, steps: [...map.steps, ...steps] },
    ids: steps.map(({ id }) => id),
    message: `Added ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}.`,
  };
}
