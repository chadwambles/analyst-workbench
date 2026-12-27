import { useEffect, useRef } from 'react';

// On a phone the click comes this long after the touch at most.
const TOUCH_DELAY = 300;

// Returns a function that calls back once a press outside the element is over, or any
// press when there is no element, or
// at once when there is none. What the callback shows can move the page below the
// element, and a press would then miss its button.
export function useAfterPress(elementRef) {
  const isPressed = useRef(false);
  const waiting = useRef([]);
  useEffect(() => {
    const start = ({ target }) => {
      if (!elementRef?.current?.contains(target)) isPressed.current = true;
    };
    const end = ({ pointerType }) =>
      setTimeout(
        () => {
          isPressed.current = false;
          waiting.current.splice(0).forEach((call) => call());
        },
        pointerType === 'touch' ? TOUCH_DELAY : 0,
      );
    const events = [
      ['pointerdown', start],
      ['pointerup', end],
      ['pointercancel', end],
    ];
    events.forEach(([name, handle]) =>
      document.addEventListener(name, handle, true),
    );
    return () =>
      events.forEach(([name, handle]) =>
        document.removeEventListener(name, handle, true),
      );
  }, [elementRef]);
  return (call) => {
    if (isPressed.current) waiting.current.push(call);
    else call();
  };
}
