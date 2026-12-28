import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

// The room that the bar at the bottom takes.
const BAR = 64;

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
    if (!next) {
      setBackTo(null);
      return;
    }
    const box = boxRef.current;
    const field = box.querySelector('textarea, pre');
    const { lineHeight, paddingTop } = getComputedStyle(field);
    const height = parseFloat(lineHeight);
    const top = parseFloat(paddingTop) + (next.from - 1) * height;
    const end = top + (next.to - next.from + 1) * height;
    if (top < field.scrollTop || end > field.scrollTop + field.clientHeight) {
      // All of them, with a line above. When they don't fit, the first ones.
      field.scrollTop = Math.max(0, top - height);
    }
    // Whether the first of them is in the window.
    const first = field.getBoundingClientRect().top + top - field.scrollTop;
    if (first >= 0 && first + height <= window.innerHeight - BAR) return;
    flushSync(() => setBackTo(next.id));
    box.scrollIntoView({ block: 'center' });
    const seen = field.getBoundingClientRect().top + top - field.scrollTop;
    if (seen < 0 || seen + height > window.innerHeight - BAR) {
      window.scrollBy(0, seen - window.innerHeight / 3);
    }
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
