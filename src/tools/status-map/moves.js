// What the moves of a map allow: rules R8 to R10 in specs/status-map.md.
import { toMarkdownTable } from '../../lib/sheet/out.js';
import { isFilled, isSameText } from '../../lib/sheet/work.js';

export const isStart = ({ kind }) => kind === 'start';
export const isEnd = ({ kind }) => kind === 'end';

export const statusOf = (map, id) => map.statuses.find((one) => one.id === id);

// The moves that go somewhere else, without a second one between the same two.
export const pairsOf = (map) =>
  map.moves.filter(
    ({ from, to }, index, all) =>
      statusOf(map, from) &&
      statusOf(map, to) &&
      from !== to &&
      all.findIndex((one) => one.from === from && one.to === to) === index,
  );

// Everything that can be got to from the first ones. next(id) gives the ids that
// are one move away.
function follow(first, next) {
  const found = new Set(first);
  for (const id of found) for (const one of next(id)) found.add(one);
  return found;
}

const idsWhere = (map, isOne) => map.statuses.filter(isOne).map(({ id }) => id);

// R9. The ids of the statuses that a start leads to.
export const canBeReached = (map) =>
  follow(idsWhere(map, isStart), (id) =>
    pairsOf(map)
      .filter(({ from }) => from === id)
      .map(({ to }) => to),
  );

// R9. The ids of the statuses that lead to an end.
export const hasWayOut = (map) =>
  follow(idsWhere(map, isEnd), (id) =>
    pairsOf(map)
      .filter(({ to }) => to === id)
      .map(({ from }) => from),
  );

const isTwice = (move, before) =>
  before.some(
    ({ from, to, who }) =>
      from === move.from && to === move.to && isSameText(who, move.who),
  );

// R8. The first move to fix: { index, why, first }, or null. first is the index of
// the same move before it.
export function moveToFix(map) {
  for (const [index, move] of map.moves.entries()) {
    if (move.from === move.to) return { index, why: 'same' };
    if (isEnd(statusOf(map, move.from))) return { index, why: 'end' };
    const before = map.moves.slice(0, index);
    if (isTwice(move, before)) {
      const first = before.findIndex((one) => isTwice(move, [one]));
      return { index, why: 'twice', first };
    }
  }
  return null;
}

const namedOf = ({ statuses }) => statuses.filter(({ name }) => isFilled(name));

export const showsRefusals = (map) =>
  namedOf(map).length > 1 && map.moves.some(({ from, to }) => from && to);

// R10. For each status with a name: { from, may, refuse, isEnd }, in names.
export function refusals(map) {
  const pairs = pairsOf(map);
  const named = namedOf(map);
  return named.map((status) => {
    const isAllowed = ({ id }) =>
      pairs.some(({ from, to }) => from === status.id && to === id);
    const others = named.filter(({ id }) => id !== status.id);
    const names = (list) => list.map(({ name }) => name.trim());
    return {
      from: status.name.trim(),
      may: names(others.filter(isAllowed)),
      refuse: names(others.filter((one) => !isAllowed(one))),
      isEnd: isEnd(status),
    };
  });
}

export const COLUMNS = ['From', 'Can go to', 'Must be refused'];

export const refusalRows = (map) =>
  refusals(map).map(({ from, may, refuse, isEnd: isLast }) => [
    from,
    may.join(', ') || (isLast ? 'Nothing, it is an end' : 'Nothing yet'),
    refuse.join(', ') || 'Nothing',
  ]);

export const toTable = (map) => toMarkdownTable(COLUMNS, refusalRows(map));
