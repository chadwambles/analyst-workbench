// "Add several at once". Rule R9 in specs/prioritization-scorer.md.

import { readCells, withoutMark } from '../../lib/import.js';
import { LIMITS, newOption, OPTION_LIMIT } from './logic.js';
import { isFilled, METHODS, PART_WORDS, readScore } from './values.js';

const oneLine = (text) => text.trim().replace(/\s*\n\s*/g, ' ');

// The cells of a pasted line, in the order on screen.
export const cellsOf = (method) => ['name', ...METHODS[method].parts, 'why'];

const wordsOf = (part) =>
  ({ name: 'The name', why: 'The reason' })[part] ?? `The ${PART_WORDS[part]}`;

// Adds the pasted options, all of them or none. Returns { ranking, ids,
// message }, or { problem } in words. makeId gives a new id each time.
export function addSeveral(ranking, text, makeId) {
  const parts = cellsOf(ranking.method);
  const added = [];
  for (const { line, cells: typed } of readCells(text)) {
    const cells = withoutMark(typed);
    if (!cells.some(isFilled)) continue;
    const sayNo = (problem) => ({
      problem: `Line ${line}: ${problem} Nothing was added.`,
    });
    if (cells.slice(parts.length).some(isFilled)) {
      return sayNo(`There are more than ${parts.length} cells.`);
    }
    const option = newOption(makeId());
    for (const [index, part] of parts.entries()) {
      const cell = oneLine(cells[index] ?? '');
      const { value, problem } =
        part === 'name' || part === 'why'
          ? { value: cell }
          : readScore(part, cell);
      if (problem) return sayNo(problem);
      if (value.length > LIMITS[part]) {
        return sayNo(
          `${wordsOf(part)} is ${value.length} characters. The limit is ${LIMITS[part]}.`,
        );
      }
      option[part] = value;
    }
    added.push(option);
  }
  if (added.length === 0) return { problem: 'There is nothing to add yet.' };
  const total = ranking.options.length + added.length;
  if (total > OPTION_LIMIT) {
    return {
      problem: `That would make ${total} options. The limit is ${OPTION_LIMIT}. Nothing was added.`,
    };
  }
  return {
    ranking: { ...ranking, options: [...ranking.options, ...added] },
    ids: added.map(({ id }) => id),
    message: `Added ${added.length} ${added.length === 1 ? 'option' : 'options'}.`,
  };
}
