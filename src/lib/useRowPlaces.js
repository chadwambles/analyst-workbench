import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { showWhole } from './useWholeFocus.js';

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
    const left = elsewhere.current;
    elsewhere.current = null;
    if (left?.isConnected) {
      if (left !== document.activeElement) left.focus();
      // Safari can let go of it once more when it draws the row again.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) left.focus();
      });
    }
    if (!movedId.current) return;
    const place = listRef.current.querySelector(
      `[data-field-id="${movedId.current}-${PLACE}"]`,
    );
    movedId.current = null;
    if (!place) return;
    place.focus();
    // It kept the focus, so the page does not follow it by itself.
    showWhole(place);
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
  const latestMove = useRef(move);
  useEffect(() => {
    finish.current = finishTyping;
    latestMove.current = move;
  });
  useEffect(() => {
    if (!typed) return undefined;
    const timer = setTimeout(() => finish.current(), TYPING_PAUSE);
    // Before the work is saved for the last time.
    const finishNow = () => finish.current();
    window.addEventListener('pagehide', finishNow, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', finishNow, true);
    };
  }, [typed]);

  // What the mouse or a finger is on, until it lets go.
  const pressed = useRef(null);
  useEffect(() => {
    const press = ({ target }) => {
      pressed.current = target;
    };
    const release = () => {
      pressed.current = null;
    };
    window.addEventListener('pointerdown', press, true);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    return () => {
      window.removeEventListener('pointerdown', press, true);
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
    };
  }, []);

  // goesTo: what the visitor went to, when that is no longer this row's place.
  function move(id, place, goesTo = null) {
    // Undo can take a row away while its typed place still waits.
    if (!rows.some((row) => row.id === id)) return;
    if (goesTo) elsewhere.current = goesTo;
    else movedId.current = id;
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
    onBlur({ relatedTarget }) {
      if (!typed) return;
      setTyped(null);
      // Once the focus has arrived, or Firefox and Safari lose it on the way.
      const { id, place } = typed;
      const moveSoon = () =>
        setTimeout(() => {
          const { activeElement, body } = document;
          latestMove.current(
            id,
            place,
            activeElement === body ? (relatedTarget ?? body) : activeElement,
          );
        });
      // A button in the table would move away from under the mouse.
      if (listRef.current.contains(pressed.current)) {
        window.addEventListener('pointerup', moveSoon, { once: true });
      } else moveSoon();
    },
  };
}
