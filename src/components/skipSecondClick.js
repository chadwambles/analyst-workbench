const SOON = 400;
const NEAR = 24;

// For a button that goes away when it is pressed, as with "Delete" or "Start your first
// risk". Something else is under the pointer then, and the second half of a double click
// does nothing there. Safari on a phone counts two quick taps as two single ones, so there
// the time and the place say it.
export function skipSecondClick(first) {
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const isSecondTap = (event) =>
    isTouch &&
    event.detail > 0 &&
    event.timeStamp - first.timeStamp < SOON &&
    Math.hypot(event.clientX - first.clientX, event.clientY - first.clientY) <
      NEAR;
  const skip = (event) => {
    if (event.detail <= 1 && !isSecondTap(event)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  // Pressing down is what moves the focus.
  for (const type of ['mousedown', 'click'])
    document.addEventListener(type, skip, { capture: true, once: true });
}
