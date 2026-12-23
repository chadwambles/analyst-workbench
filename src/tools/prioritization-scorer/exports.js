// The files and text that leave the tool. See Exports in
// specs/prioritization-scorer.md.

import { toCells, toMarkdownText } from '../../lib/export.js';
import {
  hasTooManyMusts,
  isSavedWork,
  listProblems,
  NO_NAME,
} from './logic.js';
import {
  fullScore,
  groupOptions,
  rankOptions,
  scoreOf,
  showScore,
} from './scores.js';
import {
  choiceWords,
  isFilled,
  METHODS,
  PART_WORDS,
  readNumber,
} from './values.js';

const upperFirst = (text) => text[0].toUpperCase() + text.slice(1);

// What the parts are called in Markdown.
export const LABELS = {
  ...Object.fromEntries(
    Object.entries(PART_WORDS).map(([part, words]) => [
      part,
      upperFirst(words),
    ]),
  ),
  why: 'Why',
};
export const HEAD_LABELS = {
  method: 'Method',
  reachUnit: 'Reach counts',
  mustReason: 'Why more than 60%',
};
const TYPED_LABEL = new RegExp(
  `(${[...Object.values(HEAD_LABELS), ...new Set(Object.values(LABELS))].join('|')}):`,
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
  return words.toLowerCase() === NO_NAME ? `\\${words}` : words;
};
const nameOf = (text) => (isFilled(text) ? markTyped(text) : NO_NAME);

// A score as Markdown and the CSV write it.
function scoreWords(part, value) {
  if (part === 'confidence' && value) return `${value}%`;
  return part === 'group' ? choiceWords(part, value) : value;
}

// "Reach: 1200. Why: Asked for.", without the ones that are empty.
const sentences = (parts) =>
  parts
    .filter(([, text]) => isFilled(text))
    .map(([label, text]) => {
      const words = markTyped(text);
      return `${label}: ${/[!?]$/.test(words) ? words : `${words}.`}`;
    })
    .join(' ');

function optionLine(option, method) {
  const parts = [
    ...METHODS[method].parts.map((part) => [
      LABELS[part],
      scoreWords(part, option[part]),
    ]),
    [LABELS.why, option.why],
  ];
  return `- **${nameOf(option.name)}.** ${sentences(parts)}`.trimEnd();
}

// R6 and R7. The order as cells. asIs: a number, for a spreadsheet to use.
function orderCells(ranking) {
  const asIs = (text) => ({ asIs: String(text) });
  if (ranking.method === 'moscow') {
    return {
      headings: ['Group', 'Option', 'Effort', 'Share'],
      rows: groupOptions(ranking).map(
        ({ option, label, group, effort, share }) => ({
          option,
          cells: [
            group,
            label,
            readNumber('work', option.work)?.hundredths ? asIs(effort) : effort,
            asIs(share),
          ],
        }),
      ),
    };
  }
  return {
    headings: ['Rank', 'Option', 'Score', 'How'],
    rows: rankOptions(ranking).map(({ option, label, rank, score, how }) => ({
      option,
      cells: [
        asIs(rank ?? ''),
        label,
        asIs(score ? showScore(score) : ''),
        how,
      ],
    })),
  };
}

const cellText = (cell) => cell.asIs ?? cell;

// One ranking, for the clipboard, also when it is not ready.
export function toMarkdown(ranking) {
  const { title, method, reachUnit, mustReason, options } = ranking;
  const blocks = [
    `## ${keepSpaces(title)}`,
    sentences([
      [HEAD_LABELS.method, METHODS[method].words],
      [HEAD_LABELS.reachUnit, method === 'rice' ? reachUnit : ''],
      [HEAD_LABELS.mustReason, hasTooManyMusts(ranking) ? mustReason : ''],
    ]),
  ];
  if (options.length > 0) {
    blocks.push(options.map((option) => optionLine(option, method)).join('\n'));
    const { headings, rows } = orderCells(ranking);
    const line = (cells) =>
      `| ${cells
        .map((cell) => toMarkdownText(cellText(cell)).replaceAll('|', '\\|'))
        .join(' | ')} |`;
    blocks.push(
      [
        line(headings),
        `|${'---|'.repeat(headings.length)}`,
        ...rows.map(({ cells }) => line(cells)),
      ].join('\n'),
    );
  }
  return `${blocks.join('\n\n')}\n`;
}

// The order with the reasons, to paste into a spreadsheet. A score that shows
// as "under 0.01" is written out, so that it can be sorted.
export function toRankedList(ranking) {
  const { headings, rows } = orderCells(ranking);
  return toCells([
    [...headings, 'Why'],
    ...rows.map(({ option, cells }) => {
      const list = [...cells, option.why];
      const score = scoreOf(option, ranking.method);
      if (score && showScore(score).startsWith('under')) {
        list[2] = { asIs: fullScore(score) };
      }
      // A sum such as "1200 x 2" is not one that a spreadsheet would change. One
      // that starts with -0 is.
      if (score && !cells[3].startsWith('-')) list[3] = { asIs: cells[3] };
      return list;
    }),
  ]);
}

// What is missing from the whole ranking is on each of its rows.
const missingWords = (words) =>
  words.length > 0
    ? words.map((text) => text.replace(/[^.?]$/, '$&.')).join(' ')
    : 'None';

// One row for each option, with the scores of every method. A ranking without
// any gets a row of its own. The number keeps two with the same title apart when
// they come back.
export const csvRows = ({ rankings }) =>
  rankings.flatMap((ranking, index) => {
    const { method, options } = ranking;
    const shared = {
      ranking: ranking.title,
      method: METHODS[method].words,
      'reach counts': ranking.reachUnit,
      'why more than 60%': ranking.mustReason,
      'ranking number': index + 1,
    };
    const problems = listProblems(ranking);
    if (options.length === 0) {
      return [{ ...shared, missing: missingWords(problems.whole) }];
    }
    const ranked =
      method === 'moscow'
        ? new Map()
        : new Map(rankOptions(ranking).map((row) => [row.option.id, row]));
    return options.map((option, place) => {
      const { rank, score } = ranked.get(option.id) ?? {};
      const scores = Object.fromEntries(
        Object.keys(PART_WORDS).map((part) => [
          part === 'work' ? 'moscow effort' : PART_WORDS[part],
          scoreWords(part, option[part]),
        ]),
      );
      return {
        ...shared,
        option: isFilled(option.name) ? option.name : NO_NAME,
        ...scores,
        why: option.why,
        rank: rank ?? '',
        score: score ? fullScore(score) : '',
        missing: missingWords([...problems.whole, ...problems.options[place]]),
      };
    });
  });

export function backupName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `rankings-backup-${day}.json`;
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
  const mine = here === 1 ? 'your ranking' : `your ${here} rankings`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}
