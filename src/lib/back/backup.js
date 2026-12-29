// One file with everything saved in every tool, and putting it back. Restoring only
// adds. Rules R1 and R2 in specs/easy-to-come-back.md.
//
// saved: how a tool describes its work, see saved.js in its folder:
//   { key, item, items, parts, isSaved(data), complete(data),
//     add(data, items, makeId, now), closed }. parts: see known.js. closed: items of a
//     kind that isn't open here, { isIn(item), why }, or undefined.
// stored: what storage.js gave for it: { status, data }.
import { contentsOf } from './contents.js';
import { isKnown } from './known.js';

export const MOST_BYTES = 60 * 1024 * 1024;
export const MOST_PINS = 8;
const VERSION = 1;

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const textsIn = (value) =>
  Array.isArray(value) ? value.filter((one) => typeof one === 'string') : [];

export const emptyWork = ({ key }) => ({ [key]: [], selectedId: null });

// The work in a tool: { status, data }. ok, empty, damaged or blocked.
export function workIn(saved, stored) {
  if (stored.status !== 'ok') return { status: stored.status };
  let data;
  try {
    data = saved.complete(stored.data);
  } catch {
    return { status: 'damaged' };
  }
  if (!saved.isSaved(data)) return { status: 'damaged' };
  return { status: data[saved.key].length > 0 ? 'ok' : 'empty', data };
}

// tools: [{ id, name, saved, stored }]. Returns { backup, things, tools, damaged },
// where things and tools are how many are in it, and damaged are the names of the
// tools whose work can't be read.
export function makeBackup(tools, pins, now) {
  const backup = {
    analystWorkbench: 'backup',
    version: VERSION,
    madeAt: now,
    pins,
    tools: {},
  };
  const damaged = [];
  let things = 0;
  for (const { id, name, saved, stored } of tools) {
    const { status, data } = workIn(saved, stored);
    if (status === 'damaged') damaged.push(name);
    if (status !== 'ok') continue;
    backup.tools[id] = data;
    things += data[saved.key].length;
  }
  return {
    backup,
    things,
    tools: Object.keys(backup.tools).length,
    damaged,
  };
}

export function backupFileName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `analyst-workbench-backup-${day}.json`;
}

// The text of a file: { backup }, or { problem }: 'other' for a file that isn't a
// backup, 'tool' for the backup of one tool, with its data, or 'newer'.
export function readBackupFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { problem: 'other' };
  }
  if (!isObject(data)) return { problem: 'other' };
  if (data.analystWorkbench !== 'backup') {
    const isOfTool =
      Object.hasOwn(data, 'selectedId') &&
      Object.values(data).some((value) => Array.isArray(value));
    return isOfTool ? { problem: 'tool', data } : { problem: 'other' };
  }
  if (data.version > VERSION) return { problem: 'newer' };
  if (!isObject(data.tools)) return { problem: 'other' };
  return {
    backup: {
      madeAt: typeof data.madeAt === 'string' ? data.madeAt : '',
      tools: data.tools,
      pins: textsIn(data.pins),
    },
  };
}

// Which of items are here already, and which come in. Each one here answers for one
// in the file, so two that are alike stay two. changed: how many of those that come in
// are here in another version, with the same id or the same title.
function compare(items, here) {
  const left = here.map((item) => ({ item, contents: contentsOf(item) }));
  const all = items.map((item) => ({ item, contents: contentsOf(item) }));
  const without = (isSame) => (one) => {
    const at = left.findIndex((other) => isSame(one, other));
    if (at === -1) return true;
    left.splice(at, 1);
    return false;
  };
  const isAlike = (a, b) => a.contents === b.contents;
  // The very same one first, so that its twin isn't taken for a change of it.
  const add = all
    .filter(without((a, b) => a.item.id === b.item.id && isAlike(a, b)))
    .filter(without(isAlike));
  // A restored item has an id of its own, so its title has to tell. A title that
  // nobody gave says nothing.
  const isVersion = ({ item: a }, { item: b }) =>
    a.id === b.id || (a.title === b.title && !a.title.startsWith('Untitled'));
  const changed = add.length - add.filter(without(isVersion)).length;
  return { add: add.map(({ item }) => item), changed };
}

// What the backup would do in one tool.
// The title, or the place in the file of one that has none.
const nameOf = (item, index) =>
  typeof item?.title === 'string' && item.title.trim() !== ''
    ? item.title
    : index + 1;

function planTool(tool, inBackup) {
  const { id, name, saved, stored } = tool;
  const { key, parts } = saved;
  const left = (why) => ({ id, name, why, add: [], here: 0, changed: 0 });
  let data;
  try {
    data = saved.complete(inBackup);
  } catch {
    return left('damaged');
  }
  const all = data?.[key];
  if (!Array.isArray(all)) return left('damaged');
  const isClosed = (item) => isObject(item) && saved.closed?.isIn(item);
  const found = all.filter((item) => !isClosed(item));
  const isNewer =
    Object.keys(data).some((part) => part !== key && part !== 'selectedId') ||
    found.some((item) => isObject(item) && !isKnown(item, parts));
  if (isNewer) return left('newer');
  const now = workIn(saved, stored);
  if (now.status === 'damaged') return left('unread');
  const work = now.data ?? emptyWork(saved);
  const isGood = (item) => {
    try {
      return saved.isSaved({ [key]: [item], selectedId: null });
    } catch {
      return false;
    }
  };
  const items = found.filter(isGood);
  const { add, changed } = compare(items, work[key]);
  return {
    id,
    name,
    work,
    add,
    here: items.length - add.length,
    changed,
    // Those of a kind that isn't open here: { title, why }. title: or its place.
    closed: all
      .map((item, index) => ({ item, title: nameOf(item, index) }))
      .filter(({ item }) => isClosed(item))
      .map(({ title }) => ({ title, why: saved.closed.why })),
    // The titles of those that can't be read, or their place in the file.
    broken: all.flatMap((item, index) =>
      isClosed(item) || isGood(item) ? [] : [nameOf(item, index)],
    ),
  };
}

// tools: [{ id, name, saved, stored }], those that open on this site. Returns
// { plans, unknown, pins, pinsLeft, unknownPins }. A plan has the items to add, how many are here
// already, how many of those to add are here in another version, which are broken, and
// why the tool is left out, if it is: damaged, newer, or unread for the work that is
// here. unknown: ids of tools that this site doesn't have. unknownPins: those that are
// pinned and have no work in the file.
export function planRestore(backup, tools, pinsHere) {
  const ids = Object.keys(backup.tools);
  const known = new Map(tools.map((tool) => [tool.id, tool]));
  const allPins = [...new Set(backup.pins)];
  const newPins = allPins.filter(
    (id) => known.has(id) && !pinsHere.includes(id),
  );
  const room = Math.max(0, MOST_PINS - pinsHere.length);
  return {
    plans: tools
      .filter(({ id }) => Object.hasOwn(backup.tools, id))
      .map((tool) => planTool(tool, backup.tools[tool.id])),
    unknown: ids.filter((id) => !known.has(id)),
    pins: newPins.slice(0, room),
    pinsLeft: newPins.slice(room),
    unknownPins: allPins.filter((id) => !known.has(id) && !ids.includes(id)),
    hasPins: backup.pins.length > 0,
  };
}

export const countAdds = ({ plans }) =>
  plans.reduce((sum, { add }) => sum + add.length, 0);

// The work of one tool with what its plan adds. What was open stays open. Each item
// keeps the time it was changed.
export function addPlanned(saved, { work, add }, makeId, now) {
  if (add.length === 0) return work;
  const all = saved.add(work, add, makeId, now);
  const items = all[saved.key];
  const first = items.length - add.length;
  return {
    [saved.key]: items.map((item, index) =>
      index < first
        ? item
        : { ...item, updatedAt: add[index - first].updatedAt },
    ),
    selectedId: work.selectedId ?? all.selectedId,
  };
}

// Writes all of it, or nothing. writes: [{ id, before, after }]: the text that was
// saved, or null, and the data to save. save(id, data) and putBack(id, text) are
// from storage.js. Returns { status, isBack }: that of the last save, and whether
// everything is as it was after one that failed.
export function writeAll(writes, save, putBack) {
  const done = [];
  for (const { id, before, after } of writes) {
    const { status } = save(id, after);
    if (status !== 'ok') {
      // The other way round, so there is room again for each one.
      const back = done.reverse().map((one) => putBack(one.id, one.before));
      return { status, isBack: !back.includes(false) };
    }
    done.push({ id, before });
  }
  return { status: 'ok' };
}
