import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

// The value as it was when it last stayed the same for a while.
// A press anywhere doesn't wait, so "Copy" never gives what was there before the typing.
export function useRest(value, wait) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    const now = ({ target }) => {
      // A box is already ticked when its press gets here. Drawing the page now would put
      // it back, and the press would be lost.
      if (target.matches?.('[type="checkbox"], [type="radio"]')) return;
      flushSync(() => setSettled(value));
    };
    document.addEventListener('click', now, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', now, true);
    };
  }, [value, wait]);
  return settled;
}
