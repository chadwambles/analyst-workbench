// What a tool holds only while the page is open, such as the rows of a file. It is
// never saved. By the id of the item it belongs to.
import { useSyncExternalStore } from 'react';

const NOTHING = {};

export function createMemory() {
  const all = new Map();
  const listeners = new Set();
  const listen = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const get = (id) => all.get(id) ?? NOTHING;
  return {
    get,
    // Adds these parts to what is there.
    keep(id, parts) {
      all.set(id, { ...get(id), ...parts });
      listeners.forEach((listener) => listener());
    },
    listen,
    // For a component that shows it.
    useKept: (id) => useSyncExternalStore(listen, () => get(id)),
  };
}
