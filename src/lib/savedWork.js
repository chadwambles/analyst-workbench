import { load, onOtherTabSave, save } from './storage.js';

// Well inside the half second the specs ask for.
export const SAVE_DELAY = 300;

// The work on the page that has a change which is not saved yet, by its saveNow.
const waiting = new Set();

// Saves what still waits. Returns whether everything typed on this page is saved, so
// that nothing is lost by leaving it.
export function saveAll() {
  [...waiting].forEach((saveNow) => saveNow());
  return waiting.size === 0;
}

// Whether the last work that left the page was saved by then.
let wasSaved = true;
export const isAllSaved = () => wasSaved && saveAll();

// Holds one tool's work, saves it shortly after each change, and never saves
// over work it has not seen.
//
// empty: the work of a first visit.
// isValid(data): whether saved work has the shape the tool expects.
// isSame(a, b): whether two versions hold the same work.
// complete(data): saved work with what the tool has added to it since.
//
// toSave(data): the work as it may leave the page, when a part of it stays there.
// withUnsaved(data, was): saved work with those parts as they were on this page. They live
// in its memory, also while another page of the site shows, and go with a refresh.
//
// The state is { data, problem }. problem is null or { reason, text }:
// full, blocked, failed: the last save did not work.
// damaged: the saved work cannot be read. text holds it as it was saved.
// changed: another tab saved different work.
// After damaged and changed, nothing is saved until the visitor chooses.
const onPage = new Map();
export function createSavedWork(
  toolId,
  {
    empty,
    isValid,
    isSame,
    complete = (data) => data,
    toSave = (data) => data,
    withUnsaved,
  },
) {
  const listeners = new Set();
  let timer = null;
  let unsaved = false;

  function read() {
    const stored = load(toolId);
    if (stored.status !== 'ok') return stored;
    const data = complete(stored.data);
    return isValid(data)
      ? { status: 'ok', data }
      : { status: 'damaged', text: JSON.stringify(stored.data) };
  }

  const first = read();
  // The saved work as this tab last saw it.
  let seen = first.status === 'ok' ? first.data : empty;
  const filled = (data, was = onPage.get(toolId)) =>
    withUnsaved && was ? withUnsaved(data, was) : data;
  let state = {
    data: filled(seen),
    problem:
      first.status === 'damaged'
        ? { reason: 'damaged', text: first.text }
        : null,
  };

  function setUnsaved(is) {
    unsaved = is;
    if (is) waiting.add(saveNow);
    else waiting.delete(saveNow);
  }

  function setState(changes) {
    state = { ...state, ...changes };
    if (withUnsaved) onPage.set(toolId, state.data);
    listeners.forEach((listener) => listener());
  }

  const isWaiting = () =>
    ['damaged', 'changed'].includes(state.problem?.reason);

  function stopTimer() {
    clearTimeout(timer);
    timer = null;
  }

  function write(options) {
    stopTimer();
    const data = toSave(state.data);
    const { status } = save(toolId, data, options);
    if (status !== 'ok') return setState({ problem: { reason: status } });
    seen = data;
    setUnsaved(false);
    if (state.problem) setState({ problem: null });
  }

  function saveNow() {
    // First, because a timer that is left here keeps later changes from getting one.
    stopTimer();
    if (isWaiting()) return;
    const stored = read();
    if (stored.status === 'damaged') {
      return setState({ problem: { reason: 'damaged', text: stored.text } });
    }
    if (
      stored.status === 'ok' &&
      !isSame(stored.data, seen) &&
      !isSame(stored.data, toSave(state.data))
    ) {
      return setState({ problem: { reason: 'changed' } });
    }
    write();
  }

  const saveIfNeeded = () => unsaved && saveNow();
  const saveWhenHidden = () =>
    document.visibilityState === 'hidden' && saveIfNeeded();

  function handleOtherTab() {
    const stored = read();
    if (stored.status !== 'ok') return;
    // Nobody saved. What differs was changed here, and is about to be saved.
    if (!isWaiting() && isSame(stored.data, seen)) return;
    if (!isSame(stored.data, toSave(state.data))) {
      return setState({ problem: { reason: 'changed' } });
    }
    seen = stored.data;
    if (isWaiting()) setState({ problem: null });
  }

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    // Starts listening to the page. Returns a function that stops, and saves
    // what is left.
    start() {
      const stopListening = onOtherTabSave(toolId, handleOtherTab);
      // Another tab may have saved between the first look and now.
      handleOtherTab();
      window.addEventListener('pagehide', saveIfNeeded);
      document.addEventListener('visibilitychange', saveWhenHidden);
      return () => {
        stopListening();
        window.removeEventListener('pagehide', saveIfNeeded);
        document.removeEventListener('visibilitychange', saveWhenHidden);
        saveIfNeeded();
        stopTimer();
        wasSaved = !unsaved;
        waiting.delete(saveNow);
      };
    },

    // change takes the work and returns the edited work.
    update(change) {
      const data = change(state.data);
      if (data === state.data) return;
      setUnsaved(true);
      setState({ data });
      // An earlier timer keeps its time, so steady typing is saved too.
      if (!isWaiting()) timer ??= setTimeout(saveNow, SAVE_DELAY);
    },

    saveNow,

    // Saves what is on screen over damaged work or another tab's work.
    replaceSaved: () => write({ replaceDamaged: true }),

    // Shows what another tab saved instead of what is on screen.
    loadSaved() {
      const stored = read();
      if (stored.status === 'damaged') {
        return setState({ problem: { reason: 'damaged', text: stored.text } });
      }
      if (stored.status === 'blocked') {
        return setState({ problem: { reason: 'blocked' } });
      }
      stopTimer();
      seen = stored.status === 'ok' ? stored.data : empty;
      setUnsaved(false);
      setState({ data: filled(seen, state.data), problem: null });
    },
  };
}
