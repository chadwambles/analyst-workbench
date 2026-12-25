// The rules from specs/kpi-cards.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

import { cutText } from '../../lib/cutText.js';
import {
  CHOICES,
  isChoice,
  isFilled,
  isSameText,
  KINDS,
  readNumber,
  showNumber,
  withoutPercent,
} from './values.js';

export const TITLE_LIMIT = 80;
export const CARD_LIMIT = 500;
export const UNTITLED = 'Untitled measure';

// The most characters each part that is typed in takes.
export const LIMITS = {
  what: 240,
  outOf: 240,
  unit: 40,
  leftOut: 240,
  source: 160,
  baseline: 40,
  baselineFrom: 60,
  target: 40,
  targetBy: 60,
  owner: 60,
  watch: 240,
};

// R1. In order. The first one that fits wins.
export const STATUS = {
  noName: 'Name the measure',
  noCalculation: 'Say how it is worked out',
  noLeftOut: 'Say what is left out',
  noSource: 'Say where it comes from',
  badNumber: 'Fix a number',
  noBaseline: 'Measure the baseline',
  noTarget: 'Set the target',
  wrongTarget: 'Check the target',
  noOwner: 'Say who owns it',
  noWatch: 'Ask what could get worse',
  ready: 'Ready',
};

// The whole tool's data: { cards, selectedId }.
export const EMPTY = { cards: [], selectedId: null };

// Every part of a card besides its title, in the order of R3, with its column in
// the CSV. Markdown uses the same words.
export const PART_COLUMNS = {
  kind: 'kind',
  what: 'what is measured',
  outOf: 'out of',
  unit: 'unit',
  leftOut: 'left out',
  source: 'source',
  every: 'one number for each',
  better: 'better',
  baseline: 'baseline',
  baselineFrom: 'baseline from',
  target: 'target',
  targetBy: 'reach it by',
  owner: 'owner',
  watch: 'what could get worse',
};
export const PARTS = Object.keys(PART_COLUMNS);
const NUMBERS = ['baseline', 'target'];

// Excel would change these. A number that can be used stays one, unless it is so
// long that Excel rounds it. The kind makes no difference: a share of 101 is
// still a number.
const isUnsafeNumber = (text) =>
  Boolean(readNumber('number', text)?.problem) ||
  (text.includes('.') && text.trim().length > 11);

export const CSV_COLUMNS = [
  { key: 'title', label: 'measure', isReference: true },
  ...PARTS.map((part) => ({
    key: part,
    label: PART_COLUMNS[part],
    isReference: NUMBERS.includes(part) ? isUnsafeNumber : true,
  })),
  { key: 'change', label: 'change' },
  { key: 'missing', label: 'missing' },
];

export const createCard = (id, now) => ({
  id,
  title: UNTITLED,
  ...Object.fromEntries(PARTS.map((part) => [part, ''])),
  updatedAt: now,
});

const cutTitle = (text) => cutText(text.trim(), TITLE_LIMIT).trim();

// R2.
export const renameCard = (card, text) => ({
  ...card,
  title: cutTitle(text) || UNTITLED,
});

// R3. The other parts stay, also when the new kind does not ask for them.
export const changePart = (card, part, value) => ({
  ...card,
  [part]: part in LIMITS ? value.slice(0, LIMITS[part]) : value,
});

// R4. When the visitor leaves the field.
export const settleNumber = (card, part) => ({
  ...card,
  [part]: withoutPercent(card.kind, card[part]),
});

// R3 and R7. The parts that this kind asks for.
export const shownParts = ({ kind }) =>
  PARTS.filter((part) => {
    if (part === 'what') return Boolean(kind);
    if (part === 'outOf') return Boolean(KINDS[kind]?.outOf);
    if (part === 'unit') return Boolean(kind) && kind !== 'share';
    return true;
  });

export const numberOf = (card, part) => readNumber(card.kind, card[part]);

// What is wrong with a number that was typed, in words, or null.
export const numberProblem = (card, part) =>
  numberOf(card, part)?.problem ?? null;

const isMissing = (card, part) => !isFilled(card[part]);

const hasSameParts = (card) =>
  shownParts(card).includes('outOf') &&
  isFilled(card.what) &&
  isSameText(card.what, card.outOf);

// The two numbers in hundredths, or null if one can't be used.
function bothNumbers(card) {
  const [from, to] = NUMBERS.map((part) => numberOf(card, part)?.hundredths);
  return from === undefined || to === undefined ? null : { from, to };
}

// R4. The same is not worse.
function hasWrongTarget(card) {
  const numbers = bothNumbers(card);
  if (!numbers || !card.better) return false;
  const { from, to } = numbers;
  return card.better === 'higher' ? to < from : to > from;
}

// R1 and R6. The first thing missing, as { problem, part }, or null.
export function firstProblem(card) {
  const shown = shownParts(card);
  const firstOf = (...parts) =>
    parts.find((part) => shown.includes(part) && isMissing(card, part));
  const checks = {
    noName: card.title === UNTITLED && 'title',
    noCalculation:
      firstOf('kind', 'what', 'outOf', 'unit') ??
      (hasSameParts(card) && 'outOf'),
    noLeftOut: firstOf('leftOut'),
    noSource: firstOf('source', 'every'),
    badNumber: NUMBERS.find((part) => numberProblem(card, part)),
    noBaseline: firstOf('baseline', 'baselineFrom'),
    noTarget: firstOf('better', 'target', 'targetBy'),
    wrongTarget: hasWrongTarget(card) && 'target',
    noOwner: firstOf('owner'),
    noWatch: firstOf('watch'),
  };
  const problem = Object.keys(checks).find((name) => checks[name]);
  return problem ? { problem, part: checks[problem] } : null;
}

// R1.
export const cardStatus = (card) =>
  STATUS[firstProblem(card)?.problem ?? 'ready'];

// A number that can be used, with its unit: "82%" or "1200 orders".
export function amountWords(card, part) {
  const number = numberOf(card, part);
  if (number?.hundredths === undefined) return null;
  return withUnit(card, showNumber(number.hundredths));
}

const withUnit = ({ kind, unit }, shown) =>
  kind === 'share' ? `${shown}%` : `${shown} ${kind ? unit.trim() : ''}`.trim();

// R5. How far it is, in words, or null while that can't be said.
export function changeWords(card) {
  const numbers = bothNumbers(card);
  if (!numbers || !card.kind || !card.better || hasWrongTarget(card)) {
    return null;
  }
  const { from, to } = numbers;
  if (from === to) return `Stay at ${amountWords(card, 'target')}`;
  const direction = to > from ? 'Up' : 'Down';
  const size = Math.abs(to - from);
  if (card.kind === 'share') {
    const points = size === 100 ? 'point' : 'points';
    return `${direction} ${showNumber(size)} percentage ${points}`;
  }
  const change = `${direction} ${withUnit(card, showNumber(size))}`;
  if (from <= 0) return change;
  const percent = Math.round((size / from) * 1000) / 10;
  return `${change} (${percent === 0 ? 'less than 0.1' : percent}%)`;
}

const withoutPeriod = (text) => text.trim().replace(/(?<!\.)\.$/, '');
const asSentence = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);

const NOT_GIVEN = 'Not given yet';
const INSIDE = `(${NOT_GIVEN.toLowerCase()})`;

// R5. How it is worked out, in one sentence. It says so when a part is empty.
export function calculationWords(card) {
  const { kind, what, outOf, every } = card;
  const parts = [what, outOf].map(withoutPeriod);
  const join = KINDS[kind]?.join;
  const isEmpty = !kind || !(parts[0] || (join && parts[1]));
  const words = join
    ? `${parts[0] || INSIDE}, ${join} ${parts[1] || INSIDE}`
    : parts[0];
  return [
    asSentence(isEmpty ? NOT_GIVEN : words),
    `One number for each${every ? ` ${every}` : `: ${NOT_GIVEN.toLowerCase()}`}.`,
  ].join(' ');
}

const ASK_FIRST_PART = {
  number: 'What is counted or added up?',
  share: 'Which part is it? A share needs a part and a whole.',
  average: 'What is added up?',
  other: 'How is it worked out?',
};
const ASK_SECOND_PART = {
  share: 'Out of what? A share needs the whole it is part of.',
  average: 'Divided by what? An average needs a number to divide by.',
};
const SAME_PARTS = {
  share:
    'Both parts are the same, so the answer is always 100%. What is it a share of?',
  average:
    'Both parts are the same, so the answer is always 1. What is it divided by?',
};

const lowerFirst = (text) => text[0].toLowerCase() + text.slice(1);

function askForCalculation(card, part) {
  if (part === 'kind') return 'What kind of measure is it?';
  if (part === 'what') return ASK_FIRST_PART[card.kind];
  if (part === 'unit') return 'What unit is it in?';
  return (hasSameParts(card) ? SAME_PARTS : ASK_SECOND_PART)[card.kind];
}

function askAboutTarget(card) {
  const isHigher = card.better === 'higher';
  return `${isHigher ? 'Higher' : 'Lower'} is better, but the target of ${amountWords(card, 'target')} is ${isHigher ? 'below' : 'above'} the baseline of ${amountWords(card, 'baseline')}. Which one is wrong?`;
}

// R6. What the callout says, as { message, action, part }, or null when the card
// is ready. part is the field to go to.
export function nextStep(card) {
  const first = firstProblem(card);
  if (!first) return null;
  const { problem, part } = first;
  const step = (message, action) => ({ message, action, part });
  switch (problem) {
    case 'noName':
      return step('What do you want to measure?', 'Name it');
    case 'noCalculation':
      return step(askForCalculation(card, part), 'Go to the calculation');
    case 'noLeftOut':
      return step(
        "What doesn't count? Two people who leave out different things get different numbers.",
        'Go to what is left out',
      );
    case 'noSource':
      return step(
        part === 'source'
          ? 'Which system or report holds these numbers?'
          : 'Is there one number for each day, week or month?',
        'Go to the source',
      );
    case 'badNumber':
      return step(
        `${part === 'baseline' ? 'Baseline' : 'Target'}: ${lowerFirst(numberProblem(card, part))}`,
        'Go to the number',
      );
    case 'noBaseline':
      return step(
        part === 'baseline'
          ? 'Where does it stand today? Without that, nobody can tell if the target is hard or easy.'
          : 'When is the baseline from?',
        'Go to the baseline',
      );
    case 'noTarget':
      return step(
        {
          better: 'Is higher or lower better?',
          target: 'Which number do you want to reach?',
          targetBy: 'By when?',
        }[part],
        'Go to the target',
      );
    case 'wrongTarget':
      return step(askAboutTarget(card), 'Go to the target');
    case 'noOwner':
      return step(
        'Which role is responsible for this number?',
        'Go to the owner',
      );
    default:
      return step(
        'If people only chase this number, what could get worse? Say how you would notice.',
        'Go to what could get worse',
      );
  }
}

// R7.
export function countLabels(card) {
  const shown = shownParts(card);
  const isDone = (part) => !isMissing(card, part) && !isBad(card, part);
  const filled =
    shown.filter(isDone).length + (card.title === UNTITLED ? 0 : 1);
  const all = shown.length + 1;
  const gaps =
    all -
    filled +
    (hasSameParts(card) ? 1 : 0) +
    (hasWrongTarget(card) ? 1 : 0);
  return [
    { id: 'parts', count: `${filled} of ${all}`, words: 'parts filled in' },
    { id: 'gaps', count: gaps, words: gaps === 1 ? 'gap' : 'gaps' },
  ];
}

const isBad = (card, part) =>
  NUMBERS.includes(part) && Boolean(numberProblem(card, part));

// Why this many more cards can't be added, or ''. imported: whether they come
// from a file. What is there already always stays, even when it is more.
export function fullProblem({ cards }, added, imported) {
  if (cards.length + added <= CARD_LIMIT) return '';
  return imported
    ? `That would make ${cards.length + added} cards. The limit is ${CARD_LIMIT}. Nothing was added.`
    : `You have ${cards.length} cards, and the limit is ${CARD_LIMIT}. Nothing was added.`;
}

// R2. New cards go on top and are selected.
export function addCard(data, card) {
  return { cards: [card, ...data.cards], selectedId: card.id };
}

export function selectCard(data, id) {
  return data.cards.some((card) => card.id === id)
    ? { ...data, selectedId: id }
    : data;
}

// change takes the card and returns the new one.
export function updateCard(data, id, change, now) {
  return {
    ...data,
    cards: data.cards.map((card) =>
      card.id === id ? { ...change(card), updatedAt: now } : card,
    ),
  };
}

// R2.
export const copyCard = (card, id, now) => ({
  ...settleNumber(settleNumber(card, 'baseline'), 'target'),
  id,
  title: cutTitle(`Copy of ${card.title}`),
  updatedAt: now,
});

// R11. At the end, in the order of the file. The first one opens. makeId gives a
// new id each time it is called.
export function addImported(data, imported, makeId, now) {
  const cards = imported.map((card) => ({
    ...card,
    id: makeId(),
    updatedAt: now,
  }));
  return { cards: [...data.cards, ...cards], selectedId: cards[0].id };
}

// Takes an import back out. before is the work from before it, and ids are the
// cards it added.
export function undoImport(data, before, ids) {
  const cards = data.cards.filter(({ id }) => !ids.includes(id));
  if (!ids.includes(data.selectedId)) return { ...data, cards };
  const last = cards.find(({ id }) => id === before.selectedId);
  return { cards, selectedId: (last ?? cards[0])?.id ?? null };
}

// The next card down is selected, or the one above if it was the last.
export function deleteCard(data, id) {
  const index = data.cards.findIndex((card) => card.id === id);
  if (index === -1) return data;
  const cards = data.cards.filter((card) => card.id !== id);
  const neighbor = cards[Math.min(index, cards.length - 1)];
  return { cards, selectedId: neighbor?.id ?? null };
}

// R8. before is the work just before the card was deleted. New cards go on top,
// so the place is counted from the end.
export function restoreCard(data, before, id) {
  if (data.cards.some((card) => card.id === id)) return data;
  const index = before.cards.findIndex((card) => card.id === id);
  const below = before.cards.length - 1 - index;
  const place = Math.max(0, data.cards.length - below);
  return {
    cards: [
      ...data.cards.slice(0, place),
      before.cards[index],
      ...data.cards.slice(place),
    ],
    selectedId: id,
  };
}

const isCard = (card) =>
  ['id', 'title', 'updatedAt', ...PARTS].every(
    (key) => typeof card?.[key] === 'string',
  ) && Object.keys(CHOICES).every((part) => isChoice(part, card[part]));

// R9. Whether saved data has the shape in the spec.
export const isSavedWork = (data) =>
  Array.isArray(data?.cards) &&
  data.cards.every(isCard) &&
  new Set(data.cards.map(({ id }) => id)).size === data.cards.length &&
  (data.selectedId === null || typeof data.selectedId === 'string');

// R9. Opening another card is not a change to the work.
export const isSameWork = (a, b) =>
  JSON.stringify(a.cards) === JSON.stringify(b.cards);
