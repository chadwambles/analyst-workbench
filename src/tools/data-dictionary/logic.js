// The rules from specs/data-dictionary.md. findings.js has the ones about words.
// src/lib/sheet/ holds, saves, exports and imports the dictionaries.
import { isFilled } from '../../lib/sheet/work.js';
import { findingsOf, foundWords } from './findings.js';

export const STATUS = {
  none: 'Add a term',
  noName: 'Name every term',
  noMeaning: 'Say what it means',
  duplicate: 'Remove the duplicate',
  twoMeanings: 'Settle on one meaning',
  repeats: 'Say more than the term',
  sameMeaning: 'Settle on one term',
  noCode: 'Explain every code',
  noOwner: 'Give every term an owner',
  ready: 'Ready',
};

// R12. A reason closes all findings of a term, except that it is there twice.
const isOpen = ({ kind }, { keep }) => kind === 'duplicate' || !isFilled(keep);
export const openFindings = ({ terms }) =>
  findingsOf(terms).map((all, index) =>
    all.filter((one) => isOpen(one, terms[index])),
  );

const IN_ORDER = [
  'duplicate',
  'twoMeanings',
  'repeats',
  'sameMeaning',
  'noCode',
];

// The most important thing that is missing, or null: { status, index, finding }.
function firstGap(dictionary) {
  const { terms } = dictionary;
  if (terms.length === 0) return { status: 'none' };
  const firstWithout = (part) =>
    terms.findIndex((term) => !isFilled(term[part]));
  const noName = firstWithout('term');
  if (noName !== -1) return { status: 'noName', index: noName };
  const noMeaning = firstWithout('meaning');
  if (noMeaning !== -1) return { status: 'noMeaning', index: noMeaning };
  const open = openFindings(dictionary);
  for (const status of IN_ORDER) {
    const is = ({ kind }) => kind === status;
    const index = open.findIndex((all) => all.some(is));
    if (index !== -1) return { status, index, finding: open[index].find(is) };
  }
  const noOwner = firstWithout('owner');
  return noOwner === -1 ? null : { status: 'noOwner', index: noOwner };
}

// R1.
export const dictionaryStatus = (dictionary) =>
  STATUS[firstGap(dictionary)?.status ?? 'ready'];

const twice = (index, { other }) => `terms ${other + 1} and ${index + 1}`;

const MESSAGES = {
  noName: (name, index) => `Term ${index + 1} has no name. What is the word?`,
  noMeaning: (name) => `What does "${name}" mean?`,
  duplicate: (name, index, finding) =>
    `"${name}" is in the list twice, as ${twice(index, finding)}, with the same meaning. Which one stays?`,
  twoMeanings: (name, index, finding) =>
    `"${name}" means two things, in ${twice(index, finding)}. Which one is right?`,
  repeats: (name) =>
    `The meaning of "${name}" only repeats the term. What would someone new get wrong?`,
  sameMeaning: (name, index, { other }, terms) =>
    `"${terms[other].term.trim()}" and "${name}" mean the same thing. Which word will you use?`,
  noCode: (name, index, { codes: [code] }) =>
    `What does the code "${code}" mean in "${name}"?`,
  noOwner: (name) => `Who decides what "${name}" means?`,
};

const PARTS = {
  noName: 'term',
  noCode: 'codes',
  noOwner: 'owner',
  sameMeaning: 'term',
};

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(dictionary) {
  const gap = firstGap(dictionary);
  if (!gap) return null;
  if (gap.status === 'none') {
    return {
      message: 'Which word do people keep asking about?',
      action: 'Add a term',
      goTo: 'terms',
    };
  }
  const { status, index, finding } = gap;
  const { terms } = dictionary;
  const { id, term } = terms[index];
  return {
    message: MESSAGES[status](term.trim(), index, finding, terms),
    action: `Go to term ${index + 1}`,
    goTo: { row: id, part: PARTS[status] ?? 'meaning' },
  };
}

// R4.
export function counts(dictionary) {
  const { terms } = dictionary;
  const open = openFindings(dictionary);
  const isToSettle = (row, index) =>
    open[index].length > 0 ||
    ['term', 'meaning', 'owner'].some((part) => !isFilled(row[part]));
  const found = findingsOf(terms);
  const kept = terms.filter(
    ({ keep }, index) => found[index].length > 0 && isFilled(keep),
  ).length;
  return [
    {
      id: 'all',
      count: terms.length,
      words: terms.length === 1 ? 'term' : 'terms',
    },
    {
      id: 'toSettle',
      count: terms.filter(isToSettle).length,
      words: 'to settle',
    },
    { id: 'kept', count: kept, words: 'kept' },
  ];
}

export const sheet = {
  key: 'dictionaries',
  item: 'dictionary',
  items: 'dictionaries',
  untitled: 'Untitled dictionary',
  column: 'dictionary',
  example: 'Online store',
  fields: {},
  tables: {
    terms: {
      item: 'term',
      items: 'terms',
      limit: 500,
      parts: {
        term: { name: 'term', limit: 80 },
        meaning: { name: 'meaning', limit: 500 },
        owner: { name: 'owner', limit: 80 },
        example: { name: 'example', limit: 200 },
        codes: { name: 'codes', limit: 1000 },
        source: { name: 'comes from', limit: 200 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: {
    rows: {
      terms: {
        found: ({ terms }, row) => foundWords(terms, terms.indexOf(row)),
      },
    },
  },
  ready: STATUS.ready,
  status: dictionaryStatus,
};
