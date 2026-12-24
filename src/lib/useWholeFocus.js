import { useEffect } from 'react';

// Firefox, and at times Safari, leave what Tab reaches partly off the screen,
// with part of its focus ring. This brings all of it into view.
export function useWholeFocus() {
  useEffect(() => {
    let isTab = false;
    const notePress = (event) => {
      isTab = event.key === 'Tab';
    };
    const show = ({ target }) => {
      if (!isTab) return;
      isTab = false;
      const scroll = () => {
        if (target !== document.activeElement) return;
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      };
      scroll();
      // Safari scrolls to the cursor in a field a moment later.
      requestAnimationFrame(scroll);
    };
    document.addEventListener('keydown', notePress, true);
    document.addEventListener('pointerdown', notePress, true);
    document.addEventListener('focusin', show);
    return () => {
      document.removeEventListener('keydown', notePress, true);
      document.removeEventListener('pointerdown', notePress, true);
      document.removeEventListener('focusin', show);
    };
  }, []);
}
