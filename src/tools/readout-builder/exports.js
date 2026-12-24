// The files and text that leave the tool, besides the two versions. See Exports
// in specs/readout-builder.md.

import { toMarkdownText } from '../../lib/export.js';
import { GOES_TO, KINDS, NEEDS } from './choices.js';
import {
  isNoWords,
  isSavedWork,
  NO_WORDS,
  readoutStatus,
  STATUS,
} from './logic.js';
import { isFilled } from './versions.js';

// The parts of the whole readout, as the CSV and Markdown call them.
export const SHARED = {
  asOf: 'as of',
  bottomLine: 'bottom line',
  need: 'needed from the sponsor',
  needWhat: 'what exactly',
  needBy: 'by when',
  noProblemReason: 'why there is no problem',
  oneVersionReason: 'why only one hears about a problem',
};
// The parts of a fact after its words.
export const FACT_PARTS = {
  kind: 'kind',
  goesTo: 'who gets it',
  sponsor: 'for the sponsor',
  team: 'for the team',
};
export const toLabel = (name) => name[0].toUpperCase() + name.slice(1);
export const NO_FACTS = `${STATUS.noFacts}.`;

const LABELS = Object.values(FACT_PARTS).map(toLabel);
const TYPED_LABEL = new RegExp(`(${LABELS.join('|')}):`, 'gi');

// Two spaces that were typed stay two, and one that keeps words together stays
// that kind.
const keepSpaces = (text) =>
  text
    .trim()
    .replace(/\s*\n\s*/g, ' ')
    .split(/(\s{2,}|[^\S ])/)
    .map((words, index) => (index % 2 ? words : toMarkdownText(words)))
    .join('');

// Text for the line of a fact. A label, a period at the end or the words for no
// words get a mark if a visitor typed them. Markdown does not show the mark, and
// import can tell them from the real ones.
const markTyped = (text) => {
  const words = keepSpaces(text)
    .replace(TYPED_LABEL, '$1\\:')
    .replace(/(?<!\\)((?:\\\\)*)\.$/, '$1\\.');
  return isNoWords(words) ? `\\${words}` : words;
};

const withPeriod = (words) =>
  /[!?\uFF1F\u061F]$/.test(words) ? words : `${words}.`;

// "1. **Labels fail.** Kind: Problem. Who gets it: Both. For the sponsor: ..."
function factLine(fact, index) {
  const words = {
    kind: KINDS[fact.kind] ?? '',
    goesTo: GOES_TO[fact.goesTo],
    sponsor: markTyped(fact.sponsor),
    team: markTyped(fact.team),
  };
  const text = isFilled(fact.text) ? markTyped(fact.text) : NO_WORDS;
  return [
    `${index + 1}. **${withPeriod(text)}**`,
    ...Object.entries(FACT_PARTS)
      .filter(([part]) => words[part])
      .map(([part, name]) => `${toLabel(name)}: ${withPeriod(words[part])}`),
  ].join(' ');
}

// One readout, for the clipboard, also when it is not ready. Parts that are
// hidden on screen are in it too.
export function toMarkdown(readout) {
  const { title, need, facts } = readout;
  const shared = { ...readout, need: NEEDS[need] ?? '' };
  const lines = Object.entries(SHARED)
    .filter(([part]) => isFilled(shared[part]))
    .map(
      ([part, name]) => `- **${toLabel(name)}:** ${keepSpaces(shared[part])}`,
    );
  const blocks = [
    `## ${keepSpaces(title)}`,
    lines.join('\n'),
    // A title alone could be any heading, so import would leave it out.
    facts.length > 0 ? facts.map(factLine).join('\n') : NO_FACTS,
  ];
  return `${blocks.filter(Boolean).join('\n\n')}\n`;
}

// One row for each fact. A readout without any gets a row of its own. The number
// keeps two with the same title apart when they come back.
export const csvRows = ({ readouts }) =>
  readouts.flatMap((readout, index) => {
    const status = readoutStatus(readout);
    const shared = {
      readout: readout.title,
      ...Object.fromEntries(
        Object.entries(SHARED).map(([part, name]) => [name, readout[part]]),
      ),
      [SHARED.need]: NEEDS[readout.need],
      missing: status === STATUS.ready ? '' : status,
      'readout number': index + 1,
    };
    if (readout.facts.length === 0) return [shared];
    return readout.facts.map((fact) => ({
      ...shared,
      fact: isFilled(fact.text) ? fact.text : NO_WORDS,
      [FACT_PARTS.kind]: KINDS[fact.kind],
      [FACT_PARTS.goesTo]: GOES_TO[fact.goesTo],
      [FACT_PARTS.sponsor]: fact.sponsor,
      [FACT_PARTS.team]: fact.team,
    }));
  });

export function backupName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `readouts-backup-${day}.json`;
}

export const toBackup = (data) => JSON.stringify(data, null, 2);

// The work in a backup file, or null if it is not one.
export function readBackup(text) {
  try {
    const data = JSON.parse(text);
    return isSavedWork(data) ? data : null;
  } catch {
    return null;
  }
}

export function restoreQuestion(here, inBackup) {
  const mine = here === 1 ? 'your readout' : `your ${here} readouts`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}
