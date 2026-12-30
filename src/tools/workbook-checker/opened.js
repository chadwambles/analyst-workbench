// The file that was opened. It stays in the page until that is closed or refreshed, and only
// for "Keep the values of cells too". It is never saved.
import { inTurns } from '../../lib/inTurns.js';
import { createMemory } from '../../lib/pageMemory.js';
import { LIMITS, openWorkbook, PROBLEMS } from './book.js';
import { findSteps } from './find.js';

const memory = createMemory();
export const keepFound = (id, found) => memory.keep(id, { found });
export const useFound = ({ id }) => memory.useKept(id).found;
// The reading stops when somebody opens another workbook, and this one says so later.
export const keepStopped = (id, stopped) => memory.keep(id, { stopped });
export const useStopped = ({ id }) => memory.useKept(id).stopped === true;

// { problem }, { book, found }, or null when it was stopped.
export async function lookInto({ status, name, bytes }, isWanted) {
  if (status !== 'ok')
    return {
      problem: status === 'large' ? PROBLEMS.file : PROBLEMS.damaged,
    };
  const read = await openWorkbook(bytes, { name, isWanted });
  if (!read?.book) return read;
  try {
    const found = await inTurns(findSteps(read.book), isWanted, () => {});
    return found && { book: read.book, found };
  } catch {
    // Something in the file that no program should have written.
    return { problem: PROBLEMS.damaged };
  }
}
export const MOST_BYTES = LIMITS.file;
