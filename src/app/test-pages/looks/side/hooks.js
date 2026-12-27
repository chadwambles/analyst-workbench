import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useLocation, useNavigate } from 'react-router';

export const PHONE = '(max-width: 699.98px)';
export const WIDE = '(min-width: 1100px)';

export function useMedia(query) {
  const listen = useCallback(
    (call) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', call);
      return () => media.removeEventListener('change', call);
    },
    [query],
  );
  return useSyncExternalStore(listen, () => window.matchMedia(query).matches);
}

// Whether a phone shows a screen of its own over the list. The browser keeps it with
// the page, so the back button leaves it.
export function useOwnScreen() {
  const { state, search } = useLocation();
  const navigate = useNavigate();
  const isOpen = Boolean(state?.ownScreen);
  return {
    isOpen,
    open: () => !isOpen && navigate({ search }, { state: { ownScreen: true } }),
    close: () => isOpen && navigate(-1),
  };
}

// Something that a button opens over the page. boxRef goes on the element around
// both. It closes on Escape, and when the visitor goes elsewhere.
export function usePopover() {
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = ({ target, type }) => {
      // In Safari a press on a button gives the focus to the page around it.
      if (type === 'focusin' && target.contains(boxRef.current)) return;
      if (!boxRef.current?.contains(target)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [isOpen]);

  function close() {
    boxRef.current.querySelector('[aria-expanded]').focus();
    setIsOpen(false);
  }
  return {
    isOpen,
    boxRef,
    close,
    toggle: () => setIsOpen((open) => !open),
    onKeyDown(event) {
      if (event.key !== 'Escape' || !isOpen || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    },
  };
}

const STEPS = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

// The place an arrow key, Home or End leads to in a list, or null.
export function placeAfter(key, place, count, keys) {
  if (count === 0) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (!keys.includes(key)) return null;
  return Math.min(count - 1, Math.max(0, place + STEPS[key]));
}
