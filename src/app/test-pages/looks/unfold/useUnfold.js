import { useState } from 'react';
import { flushSync } from 'react-dom';

const topOf = (element) =>
  element.getBoundingClientRect().top +
  Number.parseFloat(getComputedStyle(element).paddingTop);

// Where a press landed in a text, as a number of letters. Null when it is not
// known, and then the cursor goes to the end.
export function letterAt({ clientX, clientY }, words) {
  const at = document.caretPositionFromPoint?.(clientX, clientY);
  const range = at ? null : document.caretRangeFromPoint?.(clientX, clientY);
  const node = at?.offsetNode ?? range?.startContainer;
  if (node?.nodeType !== Node.TEXT_NODE || !words?.contains(node)) return null;
  return at?.offset ?? range.startOffset;
}

// Puts the cursor in a field without moving the page.
export function putCursor(field, letter) {
  if (!field) return;
  field.focus({ preventScroll: true });
  if (!field.matches('textarea')) return;
  const place = letter ?? field.value.length;
  field.setSelectionRange(place, place);
}

export function reveal(element) {
  element?.scrollIntoView({ block: 'nearest' });
}

// Makes a change, and scrolls so that what find() gives stays where it was.
export function keepStill(find, change) {
  const before = topOf(find());
  flushSync(change);
  window.scrollBy(0, topOf(find()) - before);
}

// Which row is open. A row opens in place: the words that were pressed stay under
// the pointer, also when the row above them closes. The page scrolls by what
// went away above. Near the top there is nothing left to scroll. A row above then
// stays open, quietly, until there is room to close it.
//
// focus: see useLookWork. A row that was added or brought back opens.
// Returns { open, left, openRow, closeRow }. left: the rows that still have to
// close.
export function useUnfold(listRef, focus) {
  const [shown, setShown] = useState({ open: null, left: [], seen: null });
  if (focus?.row && focus.id !== shown.seen)
    setShown({ open: focus.row, left: [], seen: focus.id });

  const rowOf = (id) => listRef.current.querySelector(`[data-row="${id}"]`);
  const fieldOf = (id, part) =>
    listRef.current.querySelector(`[data-field-id="${id}-${part}"]`);
  const wordsOf = (id, part) =>
    rowOf(id).querySelector(`[data-words="${part}"]`) ??
    fieldOf(id, part) ??
    rowOf(id).querySelector('[data-words="number"]');

  function change(open, id, part) {
    const find = () => wordsOf(id, part);
    const heightOf = (one) => rowOf(one).offsetHeight;
    const before = topOf(find());
    const closing = [shown.open, ...shown.left]
      .filter((one) => one && one !== open && rowOf(one))
      .map((one) => ({ id: one, tall: heightOf(one) }));
    const show = (left) =>
      flushSync(() => setShown((now) => ({ ...now, open, left })));
    show([]);
    // What the page can't scroll back, because it is at the top already.
    let lacking = before - topOf(find()) - window.scrollY;
    const left = [];
    if (open) {
      const own = rowOf(open).getBoundingClientRect().top;
      const above = closing
        .map((one) => ({
          ...one,
          top: rowOf(one.id).getBoundingClientRect().top,
        }))
        .filter(({ top }) => top < own)
        .sort((a, b) => b.top - a.top);
      for (const one of above) {
        if (lacking < 1) break;
        left.push(one.id);
        lacking -= one.tall - heightOf(one.id);
      }
      if (left.length > 0) show(left);
    }
    window.scrollBy(0, topOf(find()) - before);
  }

  return {
    ...shown,
    // letter: where the cursor goes in the text. toField: false leaves the focus
    // where it is. isWhole: scroll until all of the row is in view, for a visitor
    // who did not press words in it.
    openRow(id, part, { letter, toField = true, isWhole = false } = {}) {
      if (shown.open !== id) change(id, id, part);
      if (toField) putCursor(fieldOf(id, part), letter);
      if (!isWhole) return;
      reveal(rowOf(id));
      reveal(fieldOf(id, part));
    },
    closeRow(id) {
      change(null, id, 'number');
      const number = rowOf(id).querySelector('[data-words="number"]');
      number.focus({ preventScroll: true });
      reveal(number);
    },
  };
}
