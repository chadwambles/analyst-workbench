import { useEffect } from 'react';

// Keeps the field that somebody types in where it is in the window, while something
// above it gets taller or shorter. boxRef: what can change.
export function useStill(boxRef) {
  useEffect(() => {
    let last = null;
    const note = () => {
      const field = document.activeElement;
      const isBelow =
        boxRef.current.compareDocumentPosition(field) &
        Node.DOCUMENT_POSITION_FOLLOWING;
      last = isBelow ? { field, top: field.getBoundingClientRect().top } : null;
    };
    const watcher = new ResizeObserver(() => {
      if (!last || last.field !== document.activeElement) return;
      const moved = last.field.getBoundingClientRect().top - last.top;
      if (Math.abs(moved) > 1) window.scrollBy(0, moved);
    });
    watcher.observe(boxRef.current);
    document.addEventListener('beforeinput', note, true);
    document.addEventListener('focusin', note);
    window.addEventListener('scroll', note, { passive: true });
    return () => {
      watcher.disconnect();
      document.removeEventListener('beforeinput', note, true);
      document.removeEventListener('focusin', note);
      window.removeEventListener('scroll', note);
    };
  }, [boxRef]);
}
