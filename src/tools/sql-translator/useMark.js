import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

// The room that the bar at the bottom takes, and a line or two of the box.
const EDGE = 100;

// Which lines of the query are marked: { id, from, to }, with the id of the button
// that was pressed. went: { line }, from a button that goes to a line.
export function useMark(went) {
  const [marked, setMarked] = useState(null);
  const [seen, setSeen] = useState(went);
  // The button to go back to, when the box was out of view.
  const [backTo, setBackTo] = useState(null);
  const boxRef = useRef(null);
  const backRef = useRef(null);
  if (went !== seen) {
    setSeen(went);
    setMarked({ id: '', from: went.line, to: went.line });
  }

  function onMark(next) {
    flushSync(() => setMarked(next));
    if (!next) return;
    const box = boxRef.current;
    const field = box.querySelector('textarea, pre');
    const height = parseFloat(getComputedStyle(field).lineHeight);
    const top = (next.from - 1) * height;
    if (
      top < field.scrollTop ||
      top + 2 * height > field.scrollTop + field.clientHeight
    ) {
      field.scrollTop = Math.max(0, top - 2 * height);
    }
    const { top: above, bottom } = box.getBoundingClientRect();
    if (bottom >= EDGE && above <= window.innerHeight - EDGE) return;
    flushSync(() => setBackTo(next.id));
    box.scrollIntoView({ block: 'center' });
    backRef.current?.focus({ preventScroll: true });
  }

  function goBack() {
    const button = document.getElementById(backTo);
    setBackTo(null);
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: 'center' });
  }

  return {
    marked,
    onMark,
    // A change to the query takes it away.
    clear() {
      setMarked(null);
      setBackTo(null);
    },
    boxRef,
    backRef,
    goBack: backTo ? goBack : null,
  };
}
