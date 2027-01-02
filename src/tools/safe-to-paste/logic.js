// The word lists of Safe to paste: rules R1 to R4 and R16 in specs/safe-to-paste.md. The
// text itself is in session.js, in the memory of the page. src/lib/sheet/ holds, saves,
// exports and imports the lists.
import { countOf, earlierTwin, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';

export const STATUS = {
  empty: 'Write every word',
  double: 'Remove the duplicate',
  ready: 'Ready to look',
};
export const MOST_CHARACTERS = 50000;

export const OWN_KINDS = {
  person: 'Person',
  company: 'Company',
  project: 'Project',
  place: 'Place',
  other: 'Other',
};

const shape = {
  key: 'lists',
  item: 'word list',
  items: 'word lists',
  untitled: 'Untitled word list',
  ready: STATUS.ready,
  column: 'list',
  number: 'list number',
  hasNoRow: true,
  fields: {
    keep: {
      name: 'keep these words',
      choices: { yes: 'Yes' },
      also: { No: '' },
      start: '',
    },
  },
  tables: {
    words: {
      item: 'word',
      items: 'words',
      limit: 200,
      parts: {
        word: { name: 'word', limit: 80 },
        kind: { name: 'kind', choices: OWN_KINDS, start: 'other' },
      },
    },
  },
};

const rules = fromGaps(
  [
    {
      status: STATUS.empty,
      table: 'words',
      when: ({ word }) => !isFilled(word),
      ask: (_, number) =>
        `Word ${number} is empty. Which word is private at your work?`,
      part: 'word',
    },
    {
      status: STATUS.double,
      table: 'words',
      when: (_, index, words) => earlierTwin(words, index, 'word') !== -1,
      ask: (_, number, { words }) =>
        `Words ${earlierTwin(words, number - 1, 'word') + 1} and ${number} are the same. Which one stays?`,
      part: 'word',
    },
  ],
  { rowNames: { words: 'word' }, ready: STATUS.ready },
);
// Without a text. screen.js has the steps and the counts with one.
export const { nextStep } = rules;
export const counts = ({ words }) => [countOf('words', words.length, 'word')];

// The list as it may leave the memory of the page: saved, backed up and in a file.
export const savedOf = (item) =>
  item.keep === 'yes' ? item : { ...item, words: [] };
// The list as it was on this page, with its words that are not kept. was: that list, or
// undefined after a refresh.
export const withWordsOf = (saved, was) =>
  saved.keep !== 'yes' && saved.words.length === 0 && was
    ? { ...saved, words: was.words }
    : saved;

export const NOT_KEPT =
  'These words are not kept, so they are not in this file.';
export const hidesWords = ({ keep, words }) =>
  keep !== 'yes' && words.length > 0;

export const sheet = {
  ...shape,
  status: rules.status,
  savedOf,
  leftOut: (item) => (hidesWords(item) ? NOT_KEPT : ''),
  withUnsaved: withWordsOf,
  nothing: {
    words: 'No words yet.',
    when: ({ words }) => words.length === 0,
    also: [NOT_KEPT],
  },
  // A list that forgets its words at once would be no import.
  settle: (item) => ({
    ...item,
    keep: item.words.length > 0 ? 'yes' : (item.keep ?? ''),
  }),
  csv: { fields: {} },
};
