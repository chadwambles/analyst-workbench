import { useSyncExternalStore } from 'react';
import { HOME, readHome } from './back/home.js';
import { load, onOtherTabSave, readText, save } from './storage.js';

// What the home page remembers, see back/home.js. Every page of the site shares it.

const listeners = new Set();
let last = { text: undefined, home: null };

// The same object as long as nothing was saved, as React asks.
function getHome() {
  const text = readText(HOME);
  if (last.home === null || text !== last.text) {
    last = { text, home: readHome(load(HOME)) };
  }
  return last.home;
}

function subscribe(listener) {
  listeners.add(listener);
  const stop = onOtherTabSave(HOME, listener);
  return () => {
    listeners.delete(listener);
    stop();
  };
}

export const useHome = () => useSyncExternalStore(subscribe, getHome);

// change gets what is remembered and returns what it should be. Returns whether it is
// saved. No work depends on it, so one that can't be read is replaced.
export function changeHome(change) {
  const home = getHome();
  const next = change(home);
  if (next === home) return true;
  const { status } = save(HOME, next, { replaceDamaged: true });
  listeners.forEach((listener) => listener());
  return status === 'ok';
}
