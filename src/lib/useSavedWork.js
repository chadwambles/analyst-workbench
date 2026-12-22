import { useEffect, useState, useSyncExternalStore } from 'react';
import { createSavedWork } from './savedWork.js';

// The React side of savedWork.js. Returns { data, problem } and the functions
// update, saveNow, replaceSaved and loadSaved.
export function useSavedWork(toolId, options) {
  const [work] = useState(() => createSavedWork(toolId, options));
  const state = useSyncExternalStore(work.subscribe, work.getState);
  useEffect(() => work.start(), [work]);
  return { ...work, ...state };
}
