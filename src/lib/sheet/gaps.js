// What a tool asks for, from one list with the most important gap first. The first
// one that fits gives an item its status and its callout. See sheet in work.js.
//
// gap, about an item: { status, when(item), ask, action, goTo }
// gap, about a row: { status, table, when(row, index, rows, item), ask, part }, or
// with an action and a goTo of its own instead of part
//
// ask: the message. action: the words on the button. goTo and part: where that
// goes, see nextStep in SheetTool. Each is a value, or a function that gets the
// item, or for a row: (row, number, item).
import { isFilled, isSameText } from './work.js';

const valueOf = (value, ...about) =>
  typeof value === 'function' ? value(...about) : value;

const rowGap = ({ table, when }, item) =>
  item[table].findIndex((row, index, rows) => when(row, index, rows, item));

// rowNames: what one row of each table is called, { [table]: 'question' }. ready:
// the status without any gap.
export function fromGaps(gaps, { rowNames, ready }) {
  // The first gap that fits: { gap, index }. Without an index it is not about a row.
  function firstGap(item) {
    for (const gap of gaps) {
      if (gap.table) {
        const index = rowGap(gap, item);
        if (index !== -1) return { gap, index };
      } else if (gap.when(item)) return { gap };
    }
    return null;
  }

  return {
    status: (item) => firstGap(item)?.gap.status ?? ready,

    nextStep(item) {
      const found = firstGap(item);
      if (!found) return null;
      const { gap, index } = found;
      if (index === undefined) {
        return {
          message: valueOf(gap.ask, item),
          action: valueOf(gap.action, item),
          goTo: valueOf(gap.goTo, item),
        };
      }
      const row = item[gap.table][index];
      const number = index + 1;
      return {
        message: valueOf(gap.ask, row, number, item),
        action:
          valueOf(gap.action, row, number, item) ??
          `Go to ${rowNames[gap.table]} ${number}`,
        goTo: valueOf(gap.goTo, row, number, item) ?? {
          row: row.id,
          part: valueOf(gap.part, row, number, item),
        },
      };
    },

    // How many rows of a table have a gap, each counted once.
    countOpen: (item, table) =>
      item[table].filter((row, index, rows) =>
        gaps.some(
          (gap) => gap.table === table && gap.when(row, index, rows, item),
        ),
      ).length,
  };
}

// The place of the first row above this one with the same text in part, or -1.
// other: a part that tells two such rows apart, when both have something in it.
export function earlierTwin(rows, index, part, other) {
  const row = rows[index];
  if (!isFilled(row[part])) return -1;
  const isOther = (one) =>
    other &&
    isFilled(one[other]) &&
    isFilled(row[other]) &&
    !isSameText(one[other], row[other]);
  return rows
    .slice(0, index)
    .findIndex((one) => isSameText(one[part], row[part]) && !isOther(one));
}

// A count for the bottom bar, such as "1 question" or "2 questions".
export const countOf = (id, count, one, many = `${one}s`) => ({
  id,
  count,
  words: count === 1 ? one : many,
});
