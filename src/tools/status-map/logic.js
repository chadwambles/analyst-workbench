// The rules from specs/status-map.md. moves.js has the ones about moves, and
// diagram.js the picture. src/lib/sheet/ holds, saves, exports and imports the maps.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import {
  canBeReached,
  hasWayOut,
  isEnd,
  isStart,
  moveToFix,
  pairsOf,
  refusals,
  showsRefusals,
  statusOf,
} from './moves.js';

export const STATUS = {
  none: 'Add a status',
  noName: 'Name every status',
  twice: 'Say it once',
  noStart: 'Choose where it starts',
  noEnd: 'Choose where it ends',
  noMoves: 'Add a move',
  unfinished: 'Finish the moves',
  fix: 'Fix a move',
  unreached: 'Reach every status',
  noWayOut: 'Find a way out',
  nobody: 'Say who',
  ready: 'Ready',
};

const addMove = (parts) => ({
  action: 'Add a move',
  goTo: { add: 'moves', parts },
});

const goToStatus = ({ statuses }, index, part) => ({
  action: `Go to status ${index + 1}`,
  goTo: { row: statuses[index].id, part },
});

const goToMove = ({ moves }, index, part) => ({
  action: `Go to move ${index + 1}`,
  goTo: { row: moves[index].id, part },
});

const nameOf = (map, id) => `"${statusOf(map, id).name.trim()}"`;

// What is missing in the list of statuses alone.
function statusGap(map) {
  const { statuses } = map;
  if (statuses.length === 0) {
    return {
      status: STATUS.none,
      message: 'What is the first status it gets?',
      action: 'Add a status',
      goTo: { add: 'statuses', parts: {} },
    };
  }
  const empty = statuses.findIndex(({ name }) => !isFilled(name));
  if (empty !== -1) {
    return {
      status: STATUS.noName,
      message: `Status ${empty + 1} has no name. What do people call it?`,
      ...goToStatus(map, empty, 'name'),
    };
  }
  for (const [index, { name }] of statuses.entries()) {
    const first = statuses.findIndex((one) => isSameText(one.name, name));
    if (first < index) {
      return {
        status: STATUS.twice,
        message: `Statuses ${first + 1} and ${index + 1} are both called "${name.trim()}". What is the difference?`,
        ...goToStatus(map, index, 'name'),
      };
    }
  }
  if (!statuses.some(isStart)) {
    return {
      status: STATUS.noStart,
      message: 'Which status does a new one get?',
      ...goToStatus(map, 0, 'kind'),
    };
  }
  if (!statuses.some(isEnd)) {
    return {
      status: STATUS.noEnd,
      message: 'Which status means it is finished?',
      ...goToStatus(map, statuses.length - 1, 'kind'),
      action: 'Go to the last status',
    };
  }
  return null;
}

function unfinishedMove(map) {
  const index = map.moves.findIndex(({ from, to }) => !from || !to);
  if (index === -1) return null;
  const { from } = map.moves[index];
  return {
    status: STATUS.unfinished,
    message: from
      ? `Move ${index + 1} leaves ${nameOf(map, from)}. Where does it go?`
      : `Move ${index + 1} has no status to leave.`,
    ...goToMove(map, index, from ? 'to' : 'from'),
  };
}

function wrongMove(map) {
  const wrong = moveToFix(map);
  if (!wrong) return null;
  const { index, why, first } = wrong;
  const { from } = map.moves[index];
  const name = nameOf(map, from);
  const number = index + 1;
  const [message, part] = {
    same: [
      `Move ${number} goes from ${name} to ${name}. Where should it go?`,
      'to',
    ],
    end: [
      `${name} is an end, but move ${number} leaves it. Is it really the end?`,
      'from',
    ],
    twice: [
      `Moves ${first + 1} and ${number} are the same. Is one of them meant to be something else?`,
      'from',
    ],
  }[why];
  return { status: STATUS.fix, message, ...goToMove(map, index, part) };
}

function lostStatus(map) {
  const { statuses } = map;
  const reached = canBeReached(map);
  const lost = statuses.filter(({ id }) => !reached.has(id));
  if (lost.length > 0) {
    // One that nothing leads to comes first, because the others may only wait for it.
    const isAlone = ({ id }) => !pairsOf(map).some(({ to }) => to === id);
    const alone = lost.find(isAlone);
    const unreached = alone ?? lost[0];
    const name = nameOf(map, unreached.id);
    return {
      status: STATUS.unreached,
      message: alone
        ? `Nothing leads to ${name}. How does it get there?`
        : `You can never reach ${name} from a start. How does it get there?`,
      ...addMove({ to: unreached.id }),
    };
  }
  const out = hasWayOut(map);
  const stuck = statuses.find(({ id }) => !out.has(id));
  if (!stuck) return null;
  const name = nameOf(map, stuck.id);
  return {
    status: STATUS.noWayOut,
    message: pairsOf(map).some(({ from }) => from === stuck.id)
      ? `You can never reach an end from ${name}. What is the way out?`
      : `${name} is a dead end. What can happen after it?`,
    ...addMove({ from: stuck.id }),
  };
}

function moveGap(map) {
  if (map.moves.length === 0) {
    const { id } = map.statuses.find(isStart);
    return {
      status: STATUS.noMoves,
      message: `What can happen after ${nameOf(map, id)}?`,
      ...addMove({ from: id }),
    };
  }
  const gap = unfinishedMove(map) ?? wrongMove(map) ?? lostStatus(map);
  if (gap) return gap;
  const index = map.moves.findIndex(({ who }) => !isFilled(who));
  if (index === -1) return null;
  const { from, to } = map.moves[index];
  return {
    status: STATUS.nobody,
    message: `Who can move it from ${nameOf(map, from)} to ${nameOf(map, to)}?`,
    ...goToMove(map, index, 'who'),
  };
}

const firstGap = (map) => statusGap(map) ?? moveGap(map);

// R1.
export const mapStatus = (map) => firstGap(map)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(map) {
  const gap = firstGap(map);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

// R4.
export function counts(map) {
  const refused = showsRefusals(map)
    ? refusals(map).reduce((sum, { refuse }) => sum + refuse.length, 0)
    : 0;
  return [
    ['statuses', map.statuses.length, 'status', 'statuses'],
    ['moves', map.moves.length, 'move', 'moves'],
    ['refuse', refused, 'move to refuse', 'moves to refuse'],
  ].map(([id, count, one, many]) => ({
    id,
    count,
    words: count === 1 ? one : many,
  }));
}

export const sheet = {
  key: 'maps',
  item: 'map',
  items: 'maps',
  untitled: 'Untitled map',
  column: 'map',
  example: 'Order',
  fields: {},
  tables: {
    statuses: {
      item: 'status',
      items: 'statuses',
      limit: 30,
      parts: {
        name: { name: 'status', limit: 40 },
        kind: {
          name: 'kind',
          choices: { middle: 'In between', start: 'Start', end: 'End' },
          start: 'middle',
        },
      },
    },
    moves: {
      item: 'move',
      items: 'moves',
      limit: 100,
      parts: {
        from: { name: 'from', rowOf: 'statuses' },
        to: { name: 'to', rowOf: 'statuses' },
        who: { name: 'who', limit: 60 },
        when: { name: 'when', limit: 120 },
      },
    },
  },
  ready: STATUS.ready,
  status: mapStatus,
};
