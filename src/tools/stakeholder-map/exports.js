// The files and text that leave the tool. See Exports in
// specs/stakeholder-map.md.

import { toCells, toMarkdownText } from '../../lib/export.js';
import {
  isNoName,
  isSavedWork,
  listProblems,
  NO_NAME,
  placePeople,
  STATUS,
} from './logic.js';
import { choiceWords, groupOf, isFilled, NOT_PLACED } from './values.js';

// What the parts are called in Markdown, in the order they are written.
export const LABELS = {
  influence: 'Influence',
  interest: 'Interest',
  belief: 'Belief',
  test: 'Test',
  result: 'Result',
  found: 'Found',
};
export const NO_PEOPLE = `${STATUS.noPeople}.`;
export const REASON_LABEL = 'Why nobody to keep informed';
const TYPED_LABEL = new RegExp(
  `(${[REASON_LABEL, ...Object.values(LABELS)].join('|')}):`,
  'gi',
);

// Two spaces that were typed stay two.
const keepSpaces = (text) =>
  text
    .trim()
    .replace(/\s*\n\s*/g, ' ')
    .split(/([ \t]{2,})/)
    .map((words, index) => (index % 2 ? words : toMarkdownText(words)))
    .join('');

// Text for one line of Markdown. A label, a period at the end or the words for
// no name get a mark if a visitor typed them. Markdown does not show the mark,
// and import can tell them from the real ones.
const markTyped = (text) => {
  const words = keepSpaces(text)
    .replace(TYPED_LABEL, '$1\\:')
    .replace(/(?<!\\)((?:\\\\)*)\.$/, '$1\\.');
  return isNoName(words) ? `\\${words}` : words;
};
const nameOf = (text) => (isFilled(text) ? markTyped(text) : NO_NAME);

function sentence(label, text) {
  const words = markTyped(text);
  return `${label}: ${/[!?]$/.test(words) ? words : `${words}.`}`;
}

// "- **Patients.** Influence: Low. Interest: High.", without what is empty.
function personLine(person) {
  const parts = Object.entries(LABELS)
    .filter(([part]) => isFilled(person[part]))
    .map(([part, label]) =>
      sentence(
        label,
        ['influence', 'interest', 'result'].includes(part)
          ? choiceWords(part, person[part])
          : person[part],
      ),
    );
  return [`- **${nameOf(person.name)}.**`, ...parts].join(' ');
}

// R4. Everyone in the order of the groups, as [group, person, what to do].
function groupRows(map) {
  const { groups, notPlaced } = placePeople(map);
  return [
    ...groups.flatMap(({ words, line, people }) =>
      people.map(({ label }) => [words, label, line]),
    ),
    ...notPlaced.map(({ label }) => [NOT_PLACED, label, '']),
  ];
}

// One map, for the clipboard, also when it is not ready.
export function toMarkdown(map) {
  const { title, nobodyReason, people } = map;
  const blocks = [`## ${keepSpaces(title)}`];
  if (isFilled(nobodyReason)) {
    blocks.push(sentence(REASON_LABEL, nobodyReason));
  }
  // A title alone could be any heading, so import would leave it out.
  if (people.length === 0) blocks.push(NO_PEOPLE);
  else {
    blocks.push(people.map(personLine).join('\n'));
    const line = (cells) =>
      `| ${cells
        .map((cell) => toMarkdownText(cell).replaceAll('|', '\\|'))
        .join(' | ')} |`;
    blocks.push(
      [
        '| Group | Person |',
        '|---|---|',
        ...groupRows(map).map(([group, person]) => line([group, person])),
      ].join('\n'),
    );
  }
  return `${blocks.join('\n\n')}\n`;
}

// The groups to share, to paste into a spreadsheet. Nothing that the visitor
// believes about anyone is in it.
export const toSharedMap = (map) =>
  toCells([['Group', 'Person', 'What to do'], ...groupRows(map)]);

// What is missing from the whole map is on each of its rows.
const missingWords = (words) =>
  words.length > 0 ? words.map((text) => `${text}.`).join(' ') : 'None';

// One row for each person. A map without any gets a row of its own. The number
// keeps two with the same title apart when they come back.
export const csvRows = ({ maps }) =>
  maps.flatMap((map, index) => {
    const shared = {
      map: map.title,
      'why nobody to keep informed': map.nobodyReason,
      'map number': index + 1,
    };
    const problems = listProblems(map);
    if (map.people.length === 0) {
      return [{ ...shared, missing: missingWords(problems.whole) }];
    }
    return map.people.map((person, place) => ({
      ...shared,
      person: isFilled(person.name) ? person.name : NO_NAME,
      influence: choiceWords('influence', person.influence),
      interest: choiceWords('interest', person.interest),
      belief: person.belief,
      test: person.test,
      result: choiceWords('result', person.result),
      found: person.found,
      group: groupOf(person)?.words ?? NOT_PLACED,
      missing: missingWords([...problems.whole, ...problems.people[place]]),
    }));
  });

export function backupName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `maps-backup-${day}.json`;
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
  const mine = here === 1 ? 'your map' : `your ${here} maps`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}
