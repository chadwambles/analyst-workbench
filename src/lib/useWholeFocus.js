import { useEffect } from 'react';

// Safari scrolls to the cursor in a field a moment later, and on a busy device
// that takes longer. For this many milliseconds a scroll is put right again.
const SETTLE = 400;
// Enter can open the next row first, so the focus moves twice after one key.
const MOVES = 100;
// Above and below it, for the focus ring. The same as scroll-padding in base.css,
// which Safari leaves out for something that only just fits.
const ROOM = 8;

// Some fields show the ring on the box around them, which is larger.
const ringed = (target) => target.closest('[data-ring]') ?? target;

// Where the screen ends for something: at the bar at the bottom, or at the message
// about what just happened, if that lies over it.
function endOfScreen({ left, right }) {
  const tops = [...document.querySelectorAll('[data-over-page]')]
    .map((one) => one.getBoundingClientRect())
    .filter(
      (own) =>
        own.height > 0 && own.left < right + ROOM && own.right > left - ROOM,
    )
    .map(({ top }) => top);
  return Math.min(window.innerHeight, ...tops);
}

// Something of a tool that stays on top while the rest scrolls under it, such as the
// formula on a phone.
function underWhatStays(target) {
  // Of several, the one that the target scrolls under.
  const stays = [...document.querySelectorAll('[data-stays]')].findLast(
    (own) => own.closest('[data-two-sides]')?.contains(target) ?? true,
  );
  if (!stays || stays.contains(target)) return 0;
  const isBefore =
    stays.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING;
  const { position } = getComputedStyle(stays);
  const { top, bottom } = stays.getBoundingClientRect();
  return isBefore && position === 'sticky' && top <= 1 && bottom > 0
    ? bottom
    : 0;
}

// Where it starts: under the headings of the table, which stay on top.
function startOfScreen(target) {
  const heads = target
    .closest('[role="table"]')
    ?.querySelector('[data-row-heads]')
    ?.getBoundingClientRect();
  return heads?.top <= 0 && heads.bottom > 0
    ? heads.bottom
    : underWhatStays(target);
}

// Brings all of what has the focus into view. Does nothing when it shows already.
export function showWhole(target) {
  if (target.closest('[data-over-page]')) return;
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  // The sidebar stays where it is when the page scrolls.
  const sidebar = target.closest('[data-sidebar]');
  if (sidebar && getComputedStyle(sidebar).position !== 'static') return;
  const place = ringed(target).getBoundingClientRect();
  const { top, bottom } = place;
  const start = startOfScreen(target) + ROOM;
  const under = bottom + ROOM - endOfScreen(place);
  if (top < start) window.scrollBy(0, top - start);
  else if (under > 0) window.scrollBy(0, Math.min(under, top - start));
}

// Firefox, and at times Safari, leave what Tab reaches partly off the screen,
// with part of its focus ring. So does Safari with the field that Enter goes on to.
// This brings all of it into view.
export function useWholeFocus() {
  useEffect(() => {
    let movesUntil = 0;
    let settling = null;
    const notePress = (event) => {
      const isMove =
        event.key === 'Tab' ||
        (event.key === 'Enter' && event.target.matches('textarea'));
      movesUntil = isMove ? performance.now() + MOVES : 0;
      settling = null;
    };
    const settle = () => {
      if (!settling || performance.now() > settling.until) return;
      const { target } = settling;
      if (target === document.activeElement) showWhole(target);
    };
    // The visitor scrolls: leave it to them.
    const stop = () => {
      settling = null;
    };
    const show = ({ target }) => {
      if (performance.now() > movesUntil) return;
      settling = { target, until: performance.now() + SETTLE };
      settle();
      requestAnimationFrame(settle);
    };
    document.addEventListener('keydown', notePress, true);
    document.addEventListener('pointerdown', notePress, true);
    document.addEventListener('focusin', show);
    document.addEventListener('scroll', settle, true);
    document.addEventListener('wheel', stop, { passive: true });
    document.addEventListener('touchmove', stop, { passive: true });
    return () => {
      document.removeEventListener('keydown', notePress, true);
      document.removeEventListener('pointerdown', notePress, true);
      document.removeEventListener('focusin', show);
      document.removeEventListener('scroll', settle, true);
      document.removeEventListener('wheel', stop);
      document.removeEventListener('touchmove', stop);
    };
  }, []);
}
