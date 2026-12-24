// The rules from specs/readout-builder.md. Nothing here changes the work it is
// given. Functions that edit return a new copy. versions.js writes the two
// versions.

import { cutText } from '../../lib/cutText.js';
import { GOES_TO, KINDS, NEEDS } from './choices.js';
import { countWords, gets, isFilled, READERS } from './versions.js';

export const TITLE_LIMIT = 80;
export const FACT_LIMIT = 30;
export const UNTITLED = 'Untitled readout';

// The most characters each part of a readout takes, and each part of a fact.
export const LIMITS = {
  asOf: 60,
  bottomLine: 240,
  needWhat: 240,
  needBy: 60,
  noProblemReason: 240,
  oneVersionReason: 240,
};
export const FACT_LIMITS = { text: 240, sponsor: 240, team: 240 };

export const PART_NAMES = {
  text: 'The fact',
  sponsor: '"What it means for the sponsor"',
  team: '"What it means for the team"',
};

// R1. In order. The first one that fits wins.
export const STATUS = {
  untitled: 'Name the readout',
  noFacts: 'No facts yet',
  unfinished: 'Finish the facts',
  noProblem: 'Ask what is going wrong',
  oneEmpty: 'Give both some facts',
  oneSided: 'Tell both about the problem',
  noMeaning: 'Say what it means',
  noNeed: 'Say what you need',
  noBottomLine: 'Write the bottom line',
  noDate: 'Say when it is from',
  ready: 'Ready',
};

// The whole tool's data: { readouts, selectedId }.
export const EMPTY = { readouts: [], selectedId: null };

export const createReadout = (id, now) => ({
  id,
  title: UNTITLED,
  asOf: '',
  bottomLine: '',
  need: '',
  needWhat: '',
  needBy: '',
  noProblemReason: '',
  oneVersionReason: '',
  facts: [],
  updatedAt: now,
});

const cutTitle = (text) => cutText(text.trim(), TITLE_LIMIT).trim();

// R2.
export const renameReadout = (readout, text) => ({
  ...readout,
  title: cutTitle(text) || UNTITLED,
});

// Any part besides the title and the facts.
export const changePart = (readout, part, value) => ({
  ...readout,
  [part]: value.slice(0, LIMITS[part]),
});

// R2. New readouts go on top and are selected.
export const addReadout = (data, readout) => ({
  readouts: [readout, ...data.readouts],
  selectedId: readout.id,
});

export const selectReadout = (data, id) =>
  data.readouts.some((readout) => readout.id === id)
    ? { ...data, selectedId: id }
    : data;

// change takes the readout and returns the new one.
export const updateReadout = (data, id, change, now) => ({
  ...data,
  readouts: data.readouts.map((readout) =>
    readout.id === id ? { ...change(readout), updatedAt: now } : readout,
  ),
});

// R3. A fact goes to both until the visitor says otherwise.
export const newFact = (id, parts = {}) => ({
  id,
  text: '',
  kind: '',
  goesTo: 'both',
  sponsor: '',
  team: '',
  ...parts,
});

export const isFull = ({ facts }) => facts.length >= FACT_LIMIT;

// R8. An empty fact at the end of the list.
export const addFact = (readout, id) =>
  isFull(readout)
    ? readout
    : { ...readout, facts: [...readout.facts, newFact(id)] };

export const updateFact = (readout, id, part, value) => ({
  ...readout,
  facts: readout.facts.map((fact) =>
    fact.id === id
      ? { ...fact, [part]: value.slice(0, FACT_LIMITS[part]) }
      : fact,
  ),
});

// R3. place: the number the fact gets, counted from 1.
export function moveFact(readout, id, place) {
  const fact = readout.facts.find((one) => one.id === id);
  if (!fact) return readout;
  const others = readout.facts.filter((one) => one !== fact);
  return {
    ...readout,
    facts: [...others.slice(0, place - 1), fact, ...others.slice(place - 1)],
  };
}

export const deleteFacts = (readout, ids) => ({
  ...readout,
  facts: readout.facts.filter(({ id }) => !ids.includes(id)),
});

// R11. New facts go at the end, so the place is counted from the start.
export function restoreFact(readout, { fact, index }) {
  const { facts } = readout;
  if (isFull(readout) || facts.some(({ id }) => id === fact.id)) return readout;
  return {
    ...readout,
    facts: [...facts.slice(0, index), fact, ...facts.slice(index)],
  };
}

const plain = (text) => text.trim().toLowerCase().replace(/\s+/g, ' ');
export const saysTheSame = ({ goesTo, sponsor, team }) =>
  goesTo === 'both' && isFilled(sponsor) && plain(sponsor) === plain(team);

// R1. The part of a fact that is missing, or null.
function unfinishedPart({ text, kind }) {
  if (!isFilled(text)) return 'text';
  return kind ? null : 'kind';
}
function meaningPart(fact) {
  const missing = READERS.find(
    (reader) => gets(fact, reader) && !isFilled(fact[reader]),
  );
  return missing ?? (saysTheSame(fact) ? 'team' : null);
}
const FACT_PROBLEMS = { unfinished: unfinishedPart, noMeaning: meaningPart };

const isFinished = ({ facts }) =>
  facts.length > 0 && !facts.some(unfinishedPart);
const isOneSided = ({ kind, goesTo }) =>
  kind === 'problem' && goesTo !== 'both';
// The one of the two that gets no facts, if there is one.
const withoutFacts = ({ facts }) =>
  READERS.find((reader) => !facts.some((fact) => gets(fact, reader)));

// R4. Which of the two reasons to ask for.
export const asksWhyNoProblem = (readout) =>
  isFinished(readout) && !readout.facts.some(({ kind }) => kind === 'problem');
export const asksWhyOneSided = ({ facts }) => facts.some(isOneSided);

// R5. What is missing about the need, or null.
function needPart({ need, needWhat, needBy }) {
  if (!need) return 'need';
  if (need === 'nothing') return null;
  if (!isFilled(needWhat)) return 'needWhat';
  return isFilled(needBy) ? null : 'needBy';
}

// R1. The problems of the readout as a whole.
const WHOLE_PROBLEMS = {
  untitled: ({ title }) => title === UNTITLED,
  noFacts: ({ facts }) => facts.length === 0,
  noProblem: (readout) =>
    asksWhyNoProblem(readout) && !isFilled(readout.noProblemReason),
  oneEmpty: (readout) => isFinished(readout) && Boolean(withoutFacts(readout)),
  oneSided: (readout) =>
    asksWhyOneSided(readout) && !isFilled(readout.oneVersionReason),
  noNeed: (readout) => needPart(readout) !== null,
  noBottomLine: ({ bottomLine }) => !isFilled(bottomLine),
  noDate: ({ asOf }) => !isFilled(asOf),
};

const firstProblem = (readout) =>
  Object.keys(STATUS).find(
    (problem) =>
      WHOLE_PROBLEMS[problem]?.(readout) ||
      (FACT_PROBLEMS[problem] && readout.facts.some(FACT_PROBLEMS[problem])),
  ) ?? 'ready';

// R1.
export const readoutStatus = (readout) => STATUS[firstProblem(readout)];

const NEED_QUESTIONS = {
  need: () => 'What do you need from the sponsor? Nothing is an answer too.',
  needWhat: (need) =>
    need === 'decision'
      ? 'What exactly should the sponsor decide?'
      : 'What exactly do you need help with?',
  needBy: () => 'By when do you need it?',
};

const other = { sponsor: 'team', team: 'sponsor' };

// R9. What the callout says, or null when the readout is ready. fieldId is where
// to go. Without one, the button goes to the title or adds a fact.
export function nextStep(readout) {
  const { id, facts, need } = readout;
  const problem = firstProblem(readout);
  const goTo = (part, action, message) => ({
    message,
    action,
    fieldId: `${id}-${part}`,
  });
  const goToFact = (index, part, message) => ({
    message,
    action: `Go to fact ${index + 1}`,
    fieldId: `${facts[index].id}-${part}`,
  });
  switch (problem) {
    case 'ready':
      return null;
    case 'untitled':
      return {
        message: 'What is this readout about?',
        action: 'Name it',
        isTitle: true,
      };
    case 'noFacts':
      return {
        message: 'What do you know now that they should know too?',
        action: 'Add a fact',
      };
    case 'unfinished': {
      const index = facts.findIndex(unfinishedPart);
      const part = unfinishedPart(facts[index]);
      return goToFact(
        index,
        part,
        part === 'text'
          ? `Fact ${index + 1} has no words yet.`
          : `Is fact ${index + 1} a problem, going well, or only worth knowing?`,
      );
    }
    case 'noProblem':
      return goTo(
        'noProblemReason',
        'Go to the reason',
        'Nothing here is a problem. What would you not like to be asked about? If there is really nothing, say why.',
      );
    case 'oneEmpty':
      return goToFact(
        0,
        'goesTo',
        `The ${withoutFacts(readout)} gets no facts. Which one matters to them?`,
      );
    case 'oneSided': {
      const index = facts.findIndex(isOneSided);
      const { goesTo } = facts[index];
      return goToFact(
        index,
        'goesTo',
        `Only the ${goesTo} hears about fact ${index + 1}, and it is a problem. Tell the ${other[goesTo]} too, or say why not.`,
      );
    }
    case 'noMeaning': {
      const index = facts.findIndex(meaningPart);
      const number = index + 1;
      const part = meaningPart(facts[index]);
      if (part === 'sponsor') {
        return goToFact(
          index,
          part,
          `What does fact ${number} mean for the sponsor? Think of money, dates, customers or risk.`,
        );
      }
      return goToFact(
        index,
        part,
        saysTheSame(facts[index])
          ? `Fact ${number} says the same to both. What does the team do with it?`
          : `What does the team do with fact ${number}?`,
      );
    }
    case 'noNeed': {
      const part = needPart(readout);
      return goTo(part, 'Go to what you need', NEED_QUESTIONS[part](need));
    }
    case 'noBottomLine':
      return goTo(
        'bottomLine',
        'Go to the bottom line',
        'If they read only one sentence, which one?',
      );
    default:
      return goTo(
        'asOf',
        'Go to the date',
        'When were these facts true? Readouts get forwarded and read later.',
      );
  }
}

// R10. A fact with two problems is one gap.
export function countLabels(readout) {
  const { facts } = readout;
  const gaps =
    facts.filter((fact) => unfinishedPart(fact) || meaningPart(fact)).length +
    Object.values(WHOLE_PROBLEMS).filter((applies) => applies(readout)).length;
  const count = (id, number, one, many) => ({
    id,
    count: number,
    words: number === 1 ? one : many,
  });
  const words = (reader) =>
    count(
      `${reader}-words`,
      countWords(readout, reader, UNTITLED),
      `word for the ${reader}`,
      `words for the ${reader}`,
    );
  return [
    count('facts', facts.length, 'fact', 'facts'),
    count(
      'problems',
      facts.filter(({ kind }) => kind === 'problem').length,
      'problem',
      'problems',
    ),
    ...READERS.map(words),
    count('gaps', gaps, 'gap', 'gaps'),
  ];
}

// makeId gives a new id each time it is called.
const withNewIds = (readout, makeId, now) => ({
  ...readout,
  id: makeId(),
  facts: readout.facts.map((fact) => ({ ...fact, id: makeId() })),
  updatedAt: now,
});

// R2. Without the two reasons, so that the tool asks again.
export const copyReadout = (readout, makeId, now) => ({
  ...withNewIds(readout, makeId, now),
  title: cutTitle(`Copy of ${readout.title}`),
  noProblemReason: '',
  oneVersionReason: '',
});

// R14. At the end, in the order of the file. The first one opens.
export function addImported(data, imported, makeId, now) {
  const added = imported.map((readout) => withNewIds(readout, makeId, now));
  return { readouts: [...data.readouts, ...added], selectedId: added[0].id };
}

// Takes an import back out. before is the work from before it, and ids are the
// readouts it added.
export function undoImport(data, before, ids) {
  const readouts = data.readouts.filter(({ id }) => !ids.includes(id));
  if (!ids.includes(data.selectedId)) return { ...data, readouts };
  const last = readouts.find(({ id }) => id === before.selectedId);
  return { readouts, selectedId: (last ?? readouts[0])?.id ?? null };
}

// The next readout down is selected, or the one above if it was the last.
export function deleteReadout(data, id) {
  const index = data.readouts.findIndex((readout) => readout.id === id);
  if (index === -1) return data;
  const readouts = data.readouts.filter((readout) => readout.id !== id);
  const neighbor = readouts[Math.min(index, readouts.length - 1)];
  return { readouts, selectedId: neighbor?.id ?? null };
}

// R11. before is the work just before the readout was deleted. New readouts go
// on top, so the place is counted from the end.
export function restoreReadout(data, before, id) {
  if (data.readouts.some((readout) => readout.id === id)) return data;
  const index = before.readouts.findIndex((readout) => readout.id === id);
  const below = before.readouts.length - 1 - index;
  const place = Math.max(0, data.readouts.length - below);
  return {
    readouts: [
      ...data.readouts.slice(0, place),
      before.readouts[index],
      ...data.readouts.slice(place),
    ],
    selectedId: id,
  };
}

const allText = (item, keys) =>
  keys.every((key) => typeof item?.[key] === 'string');
const isUnique = (values) => new Set(values).size === values.length;
const isOneOf = (choices, value) => Object.hasOwn(choices, value);

const isFact = (fact) =>
  allText(fact, Object.keys(newFact(''))) &&
  (fact.kind === '' || isOneOf(KINDS, fact.kind)) &&
  isOneOf(GOES_TO, fact.goesTo);

const TEXTS = Object.keys(createReadout('', '')).filter(
  (key) => key !== 'facts',
);
const isReadout = (readout) =>
  allText(readout, TEXTS) &&
  (readout.need === '' || isOneOf(NEEDS, readout.need)) &&
  Array.isArray(readout.facts) &&
  readout.facts.every(isFact) &&
  isUnique(readout.facts.map(({ id }) => id));

// R12. Whether saved data has the shape in the spec.
export const isSavedWork = (data) =>
  Array.isArray(data?.readouts) &&
  data.readouts.every(isReadout) &&
  isUnique(data.readouts.map(({ id }) => id)) &&
  (data.selectedId === null || typeof data.selectedId === 'string');

// R12. Opening another readout is not a change to the work.
export const isSameWork = (a, b) =>
  JSON.stringify(a.readouts) === JSON.stringify(b.readouts);

// What a fact without words is called in a file or in Markdown. Import reads it
// as empty.
export const NO_WORDS = '(no words yet)';
export const isNoWords = (text) => text.trim().toLowerCase() === NO_WORDS;

// Excel could change anything that is typed, such as a date. These columns hold
// the tool's own words.
const IS_TYPED = {
  fact: (text) => text !== NO_WORDS,
  kind: false,
  'who gets it': false,
  'needed from the sponsor': false,
  missing: false,
  'readout number': false,
};

export const CSV_COLUMNS = [
  'readout',
  'fact',
  'kind',
  'who gets it',
  'for the sponsor',
  'for the team',
  'as of',
  'bottom line',
  'needed from the sponsor',
  'what exactly',
  'by when',
  'why there is no problem',
  'why only one hears about a problem',
  'missing',
  'readout number',
].map((key) => ({ key, label: key, isReference: IS_TYPED[key] ?? true }));
