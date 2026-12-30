import { useEffect, useLayoutEffect, useRef } from 'react';

// How long a press that takes the focus away may last before the page gets shorter.
const PRESS = 400;

// While somebody types at the left, what goes away at the right leaves its room. Otherwise
// the page gets shorter, and the browser moves the field they are in.
export function useSteadyHeight() {
  const sidesRef = useRef(null);
  const isHeld = useRef(false);
  const timer = useRef(null);
  const hold = () => {
    const sides = sidesRef.current;
    if (isHeld.current) sides.style.minHeight = `${sides.offsetHeight}px`;
  };
  useLayoutEffect(hold);
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    sidesRef,
    keep() {
      clearTimeout(timer.current);
      isHeld.current = true;
      hold();
    },
    letGo({ currentTarget, relatedTarget }) {
      if (currentTarget.contains(relatedTarget)) return;
      timer.current = setTimeout(() => {
        isHeld.current = false;
        sidesRef.current.style.minHeight = '';
      }, PRESS);
    },
  };
}
