// The rules from specs/stakeholder-map.md. Nothing here changes the work it is
// given. Functions that edit return a new copy. values.js has the choices and
// the four groups.

import { cutText } from '../../lib/cutText.js';
import { CHOICES, groupOf, GROUPS, isChoice, isFilled } from './values.js';

export const TITLE_LIMIT = 80;
export const REASON_LIMIT = 240;
export const PEOPLE_LIMIT = 200;
export const UNTITLED = 'Untitled map';

// The most characters each field that is typed in takes.
export const LIMITS = { name: 120, belief: 240, test: 240, found: 240 };

export const PART_NAMES = {
  name: 'The name',
  belief: 'The belief',
  test: 'The test',
  found: 'What was found',
};

// R1. In order. The first one that fits wins.
export const STATUS = {
  noPeople: 'No people yet',
  noName: 'Finish the people',
  onlyOne: 'Add another person',
  notPlaced: 'Place every person',
  noSay: 'Ask who has no say',
  noBelief: 'Say what you believe',
  noTest: 'Say how to test it',
  noResult: 'Finish the results',
  ready: 'Ready',
};

// The whole tool's data: { maps, selectedId }.
export const EMPTY = { maps: [], selectedId: null };

// What a person with an empty name is called in a file or in Markdown. Import
// reads it as empty.
export const NO_NAME = '(no name yet)';
export const isNoName = (text) => text.trim().toLowerCase() === NO_NAME;

// The columns with text that Excel could change, such as a name like mar2.
const TYPED = {
  map: true,
  person: (text) => text !== NO_NAME,
  belief: true,
  test: true,
  found: true,
  'why nobody to keep informed': true,
};

export const CSV_COLUMNS = [
  'map',
  'person',
  'influence',
  'interest',
  'belief',
  'test',
  'result',
  'found',
  'why nobody to keep informed',
  'group',
  'missing',
  'map number',
].map((key) => ({ key, label: key, isReference: TYPED[key] }));

export const createMap = (id, now) => ({
  id,
  title: UNTITLED,
  nobodyReason: '',
  people: [],
  updatedAt: now,
});

const cutTitle = (text) => cutText(text.trim(), TITLE_LIMIT).trim();

// R2.
export const renameMap = (map, text) => ({
  ...map,
  title: cutTitle(text) || UNTITLED,
});

export const changeReason = (map, text) => ({
  ...map,
  nobodyReason: text.slice(0, REASON_LIMIT),
});

// R2. New maps go on top and are selected.
export function addMap(data, map) {
  return { maps: [map, ...data.maps], selectedId: map.id };
}

export function selectMap(data, id) {
  return data.maps.some((map) => map.id === id)
    ? { ...data, selectedId: id }
    : data;
}

// change takes the map and returns the new one.
export function updateMap(data, id, change, now) {
  return {
    ...data,
    maps: data.maps.map((map) =>
      map.id === id ? { ...change(map), updatedAt: now } : map,
    ),
  };
}

// A person with anything not given left empty.
export const newPerson = (id, parts = {}) => ({
  id,
  name: '',
  influence: '',
  interest: '',
  belief: '',
  test: '',
  result: '',
  found: '',
  ...parts,
});

export const isFull = (map) => map.people.length >= PEOPLE_LIMIT;

// R5. An empty person at the end of the list.
export const addPerson = (map, id) =>
  isFull(map) ? map : { ...map, people: [...map.people, newPerson(id)] };

const changePerson = (map, id, change) => ({
  ...map,
  people: map.people.map((person) =>
    person.id === id ? { ...person, ...change } : person,
  ),
});

export const updatePerson = (map, id, part, value) =>
  changePerson(map, id, { [part]: value.slice(0, LIMITS[part]) });

// R3. The test stays, because it may fit the new belief too.
export const clearResult = (map, id) =>
  changePerson(map, id, { result: '', found: '' });

// R3. Whether a cleared result can come back without replacing newer work.
export const canRestoreResult = (map, { id }) =>
  map.people.some(
    (person) =>
      person.id === id && person.result === '' && !isFilled(person.found),
  );

// cleared: { id, result, found }.
export const restoreResult = (map, cleared) =>
  canRestoreResult(map, cleared)
    ? changePerson(map, cleared.id, {
        result: cleared.result,
        found: cleared.found,
      })
    : map;

// The people with these ids, to see if they have changed.
export const pickPeople = (map, ids) =>
  map.people.filter(({ id }) => ids.includes(id));

export const deletePeople = (map, ids) => ({
  ...map,
  people: map.people.filter(({ id }) => !ids.includes(id)),
});

// R8. New people go at the end, so the place is counted from the start.
export function restorePerson(map, { person, index }) {
  if (map.people.some(({ id }) => id === person.id)) return map;
  return {
    ...map,
    people: [...map.people.slice(0, index), person, ...map.people.slice(index)],
  };
}

// R4. Someone without a name is called by their place in the list.
export const labelOf = ({ name }, index) =>
  isFilled(name) ? name.trim() : `Person ${index + 1}`;

// R4. The grid: { groups, notPlaced }. Each group has people, and a person is
// { person, label }.
export function placePeople({ people }) {
  const labeled = people.map((person, index) => ({
    person,
    label: labelOf(person, index),
  }));
  return {
    groups: GROUPS.map((group) => ({
      ...group,
      people: labeled.filter(({ person }) => groupOf(person) === group),
    })),
    notPlaced: labeled.filter(({ person }) => !groupOf(person)),
  };
}

// R4. Whether to ask why there is nobody to keep informed.
export const asksForReason = ({ people }) =>
  people.length > 1 &&
  people.every(groupOf) &&
  !people.some((person) => groupOf(person).id === 'informed');

// R1. What a person misses, as the part that is empty, or null.
const PERSON_PROBLEMS = {
  noName: ({ name }) => (isFilled(name) ? null : 'name'),
  notPlaced: ({ influence, interest }) => {
    if (!influence) return 'influence';
    return interest ? null : 'interest';
  },
  noBelief: ({ influence, belief, test, result, found }) =>
    !isFilled(belief) &&
    (influence === 'high' || isFilled(test) || result || isFilled(found))
      ? 'belief'
      : null,
  noTest: ({ belief, test }) =>
    isFilled(belief) && !isFilled(test) ? 'test' : null,
  noResult: ({ result, found }) => {
    if (Boolean(result) === isFilled(found)) return null;
    return result ? 'found' : 'result';
  },
};

// R1. The problems of the map as a whole.
const MAP_PROBLEMS = {
  onlyOne: ({ people }) => people.length === 1,
  noSay: (map) => asksForReason(map) && !isFilled(map.nobodyReason),
};

// R1 and R6. The first thing missing, as { problem, index, part }, or null.
// index is the person who misses it, if it is about one.
export function firstProblem(map) {
  if (map.people.length === 0) return { problem: 'noPeople' };
  for (const problem of Object.keys(STATUS)) {
    if (MAP_PROBLEMS[problem]?.(map)) return { problem };
    const find = PERSON_PROBLEMS[problem];
    if (!find) continue;
    const index = map.people.findIndex(find);
    if (index !== -1) return { problem, index, part: find(map.people[index]) };
  }
  return null;
}

// R1.
export const mapStatus = (map) => STATUS[firstProblem(map)?.problem ?? 'ready'];

// Everything missing, in words, for the CSV: { whole, people }, where people has
// a list of words for each person.
export function listProblems(map) {
  return {
    whole: [
      map.people.length === 0 && STATUS.noPeople,
      ...Object.keys(MAP_PROBLEMS).map(
        (problem) => MAP_PROBLEMS[problem](map) && STATUS[problem],
      ),
    ].filter(Boolean),
    people: map.people.map((person) => {
      const { influence, interest } = person;
      const { noName, noBelief, noTest, noResult } = PERSON_PROBLEMS;
      return [
        noName(person) && 'No name',
        !influence && 'No influence',
        !interest && 'No interest',
        noBelief(person) && 'No belief',
        noTest(person) && 'No test',
        { result: 'No result', found: 'Nothing found' }[noResult(person)],
      ].filter(Boolean);
    }),
  };
}

export const shorten = (name) =>
  name.length > 40 ? `${cutText(name, 40)}...` : name;

// R6. What the callout asks about a person, by the part that is missing.
const QUESTIONS = {
  influence: (label) => `Can ${label} stop this, or make it happen?`,
  interest: (label) =>
    `How much does ${label} care, or how much does it change for them?`,
  belief: (label) => `What do you believe about ${label}?`,
  test: (label) => `What would show that you are wrong about ${label}?`,
  result: (label) => `Did your belief about ${label} hold up?`,
  found: (label) => `What showed you the result for ${label}?`,
};

// R6. What the callout says, or null when the map is ready. fieldId is where to
// go. Without one, the button adds a person.
export function nextStep(map) {
  const first = firstProblem(map);
  if (!first) return null;
  const { problem, index, part } = first;
  switch (problem) {
    case 'noPeople':
      return {
        message: 'Who can stop this, and who has to live with it?',
        action: 'Add a person',
      };
    case 'onlyOne':
      return {
        message: 'One person is not a map yet. Who else does this touch?',
        action: 'Add a person',
      };
    case 'noSay':
      return {
        message:
          "Who has to live with this, but can't stop it? Add them. If there is nobody, say why.",
        action: 'Go to the reason',
        fieldId: `${map.id}-nobodyReason`,
      };
  }
  const person = map.people[index];
  const label = labelOf(person, index);
  const fieldId = `${person.id}-${part}`;
  if (problem === 'noName') {
    return {
      message: `${label} has no name yet.`,
      action: `Go to person ${index + 1}`,
      fieldId,
    };
  }
  return {
    message: QUESTIONS[part](label),
    action: `Go to ${shorten(label)}`,
    fieldId,
  };
}

// R7. A person with two problems is one gap.
export function countLabels(map) {
  const { people } = map;
  const beliefs = people.filter(({ belief }) => isFilled(belief));
  const tested = beliefs.filter(
    ({ result }) => result === 'held' || result === 'wrong',
  );
  const hasGap = (person) =>
    Object.values(PERSON_PROBLEMS).some((find) => find(person));
  const gaps =
    people.filter(hasGap).length +
    Object.values(MAP_PROBLEMS).filter((applies) => applies(map)).length;
  const count = (id, number, one, many) => ({
    id,
    count: number,
    words: number === 1 ? one : many,
  });
  return [
    count('people', people.length, 'person', 'people'),
    count('beliefs', beliefs.length, 'belief', 'beliefs'),
    count('tested', tested.length, 'tested', 'tested'),
    count('gaps', gaps, 'gap', 'gaps'),
  ];
}

// makeId gives a new id each time it is called.
const withNewIds = (map, makeId, now) => ({
  ...map,
  id: makeId(),
  people: map.people.map((person) => ({ ...person, id: makeId() })),
  updatedAt: now,
});

// R2.
export const copyMap = (map, makeId, now) => ({
  ...withNewIds(map, makeId, now),
  title: cutTitle(`Copy of ${map.title}`),
});

// R11. At the end, in the order of the file. The first one opens.
export function addImported(data, imported, makeId, now) {
  const maps = imported.map((map) => withNewIds(map, makeId, now));
  return { maps: [...data.maps, ...maps], selectedId: maps[0].id };
}

// Takes an import back out. before is the work from before it, and ids are the
// maps it added.
export function undoImport(data, before, ids) {
  const maps = data.maps.filter(({ id }) => !ids.includes(id));
  if (!ids.includes(data.selectedId)) return { ...data, maps };
  const last = maps.find(({ id }) => id === before.selectedId);
  return { maps, selectedId: (last ?? maps[0])?.id ?? null };
}

// The next map down is selected, or the one above if it was the last.
export function deleteMap(data, id) {
  const index = data.maps.findIndex((map) => map.id === id);
  if (index === -1) return data;
  const maps = data.maps.filter((map) => map.id !== id);
  const neighbor = maps[Math.min(index, maps.length - 1)];
  return { maps, selectedId: neighbor?.id ?? null };
}

// R8. before is the work just before the map was deleted. New maps go on top, so
// the place is counted from the end.
export function restoreMap(data, before, id) {
  if (data.maps.some((map) => map.id === id)) return data;
  const index = before.maps.findIndex((map) => map.id === id);
  const below = before.maps.length - 1 - index;
  const place = Math.max(0, data.maps.length - below);
  return {
    maps: [
      ...data.maps.slice(0, place),
      before.maps[index],
      ...data.maps.slice(place),
    ],
    selectedId: id,
  };
}

const allText = (item, keys) =>
  keys.every((key) => typeof item?.[key] === 'string');
const isUnique = (values) => new Set(values).size === values.length;

const isPerson = (person) =>
  allText(person, Object.keys(newPerson(''))) &&
  Object.keys(CHOICES).every((part) => isChoice(part, person[part]));

const isMap = (map) =>
  allText(map, ['id', 'title', 'nobodyReason', 'updatedAt']) &&
  Array.isArray(map.people) &&
  map.people.every(isPerson) &&
  isUnique(map.people.map(({ id }) => id));

// R9. Whether saved data has the shape in the spec.
export const isSavedWork = (data) =>
  Array.isArray(data?.maps) &&
  data.maps.every(isMap) &&
  isUnique(data.maps.map(({ id }) => id)) &&
  (data.selectedId === null || typeof data.selectedId === 'string');

// R9. Opening another map is not a change to the work.
export const isSameWork = (a, b) =>
  JSON.stringify(a.maps) === JSON.stringify(b.maps);
