// The text, the choices and the answer, in the memory of the page and nowhere else: "Never
// saved" in specs/safe-to-paste.md. They stay while another page of the site shows, and go
// with a refresh, or when somebody leaves the site.
import { createContext, useSyncExternalStore } from 'react';
import { forget, newSession, withText, withWords } from './session.js';

const empty = () => ({
  session: newSession(),
  // What is being typed in a long text, until it rests.
  draft: null,
  answer: '',
  // Whether the answer was here before any made-up word was given, as after a refresh.
  isLost: false,
  // Whether the visitor did something, so leaving the page asks first.
  isTouched: false,
  // The sample list whose own text is in the box.
  sample: null,
  // Why a text that was pasted in the title is nowhere, in words.
  notice: '',
  // Goes up with "Clear everything", so a field and its undo start again.
  round: 0,
});

const pages = new Map();
const asksFirst = (event) => event.preventDefault();
const holdsText = ({ session, draft, answer, isTouched }) =>
  isTouched && (session.text !== '' || Boolean(draft) || answer !== '');
function askBeforeLeaving() {
  const isNeeded = [...pages.values()].some(({ get }) => holdsText(get()));
  // The same one twice is one.
  if (isNeeded) window.addEventListener('beforeunload', asksFirst);
  else window.removeEventListener('beforeunload', asksFirst);
}

function createPage() {
  let state = empty();
  const listeners = new Set();
  const set = (change) => {
    state = change(state);
    askBeforeLeaving();
    listeners.forEach((listener) => listener());
  };
  return {
    get: () => state,
    set,
    clear() {
      const { round, sample } = state;
      forget();
      set(() => ({ ...empty(), round: round + 1, sample }));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// name: the key that the lists are saved under, so the samples have a page of their own.
export function pageOf(name) {
  if (!pages.has(name)) pages.set(name, createPage());
  return pages.get(name);
}

// A browser can keep the whole page for "Back" from another site.
window.addEventListener('pagehide', () =>
  pages.forEach((page) => page.clear()),
);
window.addEventListener('pageshow', ({ persisted }) => {
  if (persisted) window.location.reload();
});

// The visitor's own words as session.js wants them. The same object for the same list, so
// looking is done once.
const known = new WeakMap();
export function sessionFor({ session }, { words }) {
  const last = known.get(session);
  if (last?.words === words) return last.own;
  const own = withWords(
    session,
    words
      .filter(({ word }) => word.trim() !== '')
      .map(({ word, kind }) => ({ word, kind })),
  );
  known.set(session, { words, own });
  return own;
}
// What was typed goes in before anything else is done with the text.
export const settled = (state) =>
  state.draft === null
    ? state
    : {
        ...state,
        session: withText(state.session, state.draft),
        draft: null,
      };

// Whether another answer took the place of the old one: less than half of it is the same at
// the start and the end.
function isOther(old, typed) {
  const least = Math.min(old.length, typed.length);
  let same = 0;
  while (same < least && old[same] === typed[same]) same += 1;
  let end = 0;
  while (end < least - same && old.at(-1 - end) === typed.at(-1 - end))
    end += 1;
  return same + end < least / 2;
}

export const withAnswer = (state, typed) => {
  const now = settled(state);
  const hasNothing = Object.keys(now.session.meanings).length === 0;
  const stays = now.isLost && !isOther(now.answer, typed);
  return {
    ...now,
    isTouched: true,
    answer: typed,
    isLost: typed.trim() !== '' && (stays || hasNothing),
  };
};

export const PageContext = createContext(null);
export function usePage(name) {
  const page = pageOf(name);
  return { page, state: useSyncExternalStore(page.subscribe, page.get) };
}
