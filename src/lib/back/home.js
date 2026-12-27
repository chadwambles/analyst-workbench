// What the home page remembers: the pinned tools and what was opened last. Only ids,
// never a title. Rule R3 in specs/easy-to-come-back.md.
import { MOST_PINS } from './backup.js';

export const HOME = 'home';
export const EMPTY_HOME = { pins: [], opened: [] };
const MOST_OPENED = 20;

const isText = (value) => typeof value === 'string';

// What was saved, or an empty one when it can't be read. Nothing depends on it.
export function readHome({ status, data }) {
  if (status !== 'ok') return EMPTY_HOME;
  const isWhole =
    Array.isArray(data?.pins) &&
    data.pins.every(isText) &&
    Array.isArray(data.opened) &&
    data.opened.every(
      (one) => isText(one?.tool) && isText(one.item) && isText(one.at),
    );
  return isWhole ? { pins: data.pins, opened: data.opened } : EMPTY_HOME;
}

// The last one goes first, and each item is in it once.
export const withOpened = (home, tool, item, at) => ({
  ...home,
  opened: [
    { tool, item, at },
    ...home.opened.filter((one) => one.tool !== tool || one.item !== item),
  ].slice(0, MOST_OPENED),
});

export const withPin = (home, tool) =>
  home.pins.includes(tool) || home.pins.length >= MOST_PINS
    ? home
    : { ...home, pins: [...home.pins, tool] };

export const withoutPin = (home, tool) => ({
  ...home,
  pins: home.pins.filter((one) => one !== tool),
});

// The items in saved work, whatever the tool calls them: its one list of things with
// an id and a title. So the home page doesn't have to load the tool.
export function itemsIn(data) {
  if (data === null || typeof data !== 'object') return [];
  const list = Object.values(data).find((value) => Array.isArray(value)) ?? [];
  return list.filter((item) => isText(item?.id) && isText(item.title));
}

// What was opened and is still there: [{ tool, item, at, title }]. read(tool) gives
// what storage.js has for it. isOpen(tool): whether the tool opens on this site.
export function openedItems(home, read, isOpen) {
  const lists = new Map();
  const listOf = (tool) => {
    if (!lists.has(tool)) {
      const stored = read(tool);
      lists.set(tool, stored.status === 'ok' ? itemsIn(stored.data) : []);
    }
    return lists.get(tool);
  };
  return home.opened.flatMap((one) => {
    if (!isOpen(one.tool)) return [];
    const found = listOf(one.tool).find(({ id }) => id === one.item);
    return found ? [{ ...one, title: found.title }] : [];
  });
}

const dayOf = (date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

// "Today", "Yesterday", "March 14" or, in another year, "March 14, 2026".
export function whenOpened(at, now) {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  const days = dayOf(now) - dayOf(date);
  // A clock that was set back is no reason to name a day that hasn't come.
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  });
}
