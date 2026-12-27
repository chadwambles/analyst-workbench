import { useSyncExternalStore } from 'react';

// The same widths as in the CSS files.
const PHONE = '(max-width: 699.98px)';
const NARROW = '(max-width: 1099.98px)';

const listenTo = (width) => (tell) => {
  const query = window.matchMedia(width);
  query.addEventListener('change', tell);
  return () => query.removeEventListener('change', tell);
};
const listenToPhone = listenTo(PHONE);
const listenToNarrow = listenTo(NARROW);
const isNarrowNow = () => window.matchMedia(NARROW).matches;

export const isPhoneNow = () => window.matchMedia(PHONE).matches;
export const useIsPhone = () => useSyncExternalStore(listenToPhone, isPhoneNow);

// Whether the sidebar has no place of its own beside the work.
export const useIsNarrow = () =>
  useSyncExternalStore(listenToNarrow, isNarrowNow);
