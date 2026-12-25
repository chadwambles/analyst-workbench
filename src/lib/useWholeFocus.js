import { useEffect } from 'react';

// Safari scrolls to the cursor in a field a moment later, and on a busy device
// that takes longer. For this many milliseconds a scroll is put right again.
const SETTLE = 400;
// Above and below it, for the focus ring. The same as scroll-padding in base.css,
// which Safari leaves out for something that only just fits.
const ROOM = 8;

// Some fields show the ring on the box around them, which is larger.
const ringed = (target) => target.closest('[data-ring]') ?? target;

// Firefox, and at times Safari, leave what Tab reaches partly off the screen,
// with part of its focus ring. This brings all of it into view.
export function useWholeFocus() {
  useEffect(() => {
    let isTab = false;
    let settling = null;
    const notePress = (event) => {
      isTab = event.key === 'Tab';
      settling = null;
    };
    // Does nothing when all of it shows already.
    const settle = () => {
      if (!settling || performance.now() > settling.until) return;
      const { target } = settling;
      if (target !== document.activeElement) return;
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const { top, bottom } = ringed(target).getBoundingClientRect();
      const under = bottom + ROOM - window.innerHeight;
      if (top < ROOM) window.scrollBy(0, top - ROOM);
      else if (under > 0) window.scrollBy(0, Math.min(under, top - ROOM));
    };
    // The visitor scrolls: leave it to them.
    const stop = () => {
      settling = null;
    };
    const show = ({ target }) => {
      if (!isTab) return;
      isTab = false;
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
