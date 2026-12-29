import {
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { itemsIn } from './back/home.js';
import { takeAskedItem } from './openItem.js';
import { createSavedWork } from './savedWork.js';

// The React side of savedWork.js. Returns { data, problem } and the functions
// update, saveNow, replaceSaved and loadSaved.
export function useSavedWork(toolId, options) {
  const [work] = useState(() => createSavedWork(toolId, options));
  const state = useSyncExternalStore(work.subscribe, work.getState);
  // The item that a link asked for, before the page shows.
  useLayoutEffect(() => {
    const asked = takeAskedItem();
    if (asked === null) return;
    work.update((data) =>
      itemsIn(data).some(({ id }) => id === asked)
        ? { ...data, selectedId: asked }
        : data,
    );
  }, [work]);
  useEffect(() => work.start(), [work]);
  return { ...work, ...state };
}
