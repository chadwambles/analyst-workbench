import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// The part of a row that holds its number in the list, for ChecksTable.
export const PLACE = 'place';
// After this long without another digit, a typed place is finished.
const TYPING_PAUSE = 900;

// Rows that move when the visitor chooses another number for them. rows:
// [{ id }]. listRef: the element around the table. onMove gets the id of a row
// and the number it should have. The cursor stays with the row that moved.
// Returns { placed, choose, onKeyDown, onPointerDown, onBlur }: the rows with
// their place, what to call with a chosen one, and what the element listens to.
export function useRowPlaces(rows, listRef, onMove) {
  // Moving a row can take the focus out of it.
  const movedId = useRef(null);
  // What had it before a row moved that the visitor has already left.
  const elsewhere = useRef(null);
  useLayoutEffect(() => {
    if (elsewhere.current !== document.activeElement)
      elsewhere.current?.focus();
    elsewhere.current = null;
    if (!movedId.current) return;
    listRef.current
      .querySelector(`[data-field-id="${movedId.current}-${PLACE}"]`)
      ?.focus();
    movedId.current = null;
  }, [rows, listRef]);

  // Moving a row makes the browser forget the digits typed so far, and 12 would
  // become 1. So a typed place waits: { id, place }.
  const [typed, setTyped] = useState(null);
  const isTyping = useRef(false);

  function finishTyping() {
    isTyping.current = false;
    if (!typed) return;
    setTyped(null);
    move(typed.id, typed.place);
  }

  // Without a new timer for every other change.
  const finish = useRef(finishTyping);
  useEffect(() => {
    finish.current = finishTyping;
  });
  useEffect(() => {
    if (!typed) return undefined;
    const timer = setTimeout(() => finish.current(), TYPING_PAUSE);
    return () => clearTimeout(timer);
  }, [typed]);

  function move(id, place, keepFocus = true) {
    // Undo can take a row away while its typed place still waits.
    if (!rows.some((row) => row.id === id)) return;
    if (keepFocus) movedId.current = id;
    else elsewhere.current = document.activeElement;
    onMove(id, Number(place));
  }

  return {
    placed: rows.map((row, index) => ({
      ...row,
      [PLACE]: typed?.id === row.id ? typed.place : `${index + 1}`,
    })),
    choose(id, place) {
      if (isTyping.current) setTyped({ id, place });
      else {
        setTyped(null);
        move(id, place);
      }
    },
    onKeyDown({ target, key }) {
      if (!target.dataset.fieldId?.endsWith(`-${PLACE}`)) return;
      isTyping.current = /^\d$/.test(key);
      if (key === 'Enter') finishTyping();
    },
    onPointerDown() {
      isTyping.current = false;
    },
    onBlur() {
      if (!typed) return;
      setTyped(null);
      // Once the focus has arrived, or Firefox and Safari lose it on the way.
      const { id, place } = typed;
      setTimeout(() => move(id, place, false));
    },
  };
}
