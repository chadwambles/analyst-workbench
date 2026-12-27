// The rules from specs/backlog-health.md. findings.js has what is found about an
// item, and columns.js reads a file. src/lib/sheet/ holds, saves, exports and
// imports the backlogs.
import { cutText } from '../../lib/cutText.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { MOST_ITEMS } from './columns.js';
import { dayOf } from './dates.js';
import {
  daysLimit,
  findingsOf,
  foundWords,
  inDays,
  sizeLimit,
} from './findings.js';

export const STATUS = {
  none: 'Add your backlog',
  badLimit: 'Check the limits',
  noTitle: 'Name every item',
  badDate: 'Fix a date',
  noDay: 'Say when you checked',
  double: 'Look at a duplicate',
  stuck: 'Ask what is in the way',
  big: 'Split a big item',
  old: 'Look at an old item',
  vague: 'Say what has to change',
  noWhy: 'Say why it matters',
  ready: 'Ready',
};
export const OPEN = 'Open a CSV file';

const limitGap = (part, label, read, ask) => ({
  status: STATUS.badLimit,
  when: (backlog) => read(backlog[part]) === null,
  ask,
  action: `Go to "${label}"`,
  goTo: { part },
});

const badDate = ({ created, started }) =>
  [
    { part: 'created', text: created },
    { part: 'started', text: started },
  ].find(({ text }) => isFilled(text) && dayOf(text) === null);

// Of an item that has no reason to stay as it is.
const openFinding = (item, backlog, kind) =>
  isFilled(item.keep)
    ? undefined
    : findingsOf(backlog)
        .get(item.id)
        ?.find((found) => found.kind === kind);

const KEEP = `If it should stay as it is, say why under "Keep it because".`;
const foundGap = (kind, part, ask) => ({
  status: STATUS[kind],
  table: 'items',
  when: (item, index, items, backlog) =>
    openFinding(item, backlog, kind) !== undefined,
  ask: (item, number, backlog) =>
    `Item ${number}, ${inQuotes(item.title)}, ${ask(openFinding(item, backlog, kind))}`,
  part,
});

// R1 and R3.
const GAPS = [
  {
    status: STATUS.none,
    when: ({ items }) => items.length === 0,
    ask: 'Where is your backlog? Open its CSV, or add items below. It stays on this device.',
    action: OPEN,
    goTo: { press: OPEN },
  },
  limitGap(
    'old',
    'Old after',
    daysLimit,
    'When is an item old? Use a whole number of days from 1 to 3,650, such as 180.',
  ),
  limitGap(
    'long',
    'Too long after',
    daysLimit,
    'When has an item been in progress too long? Use a whole number of days from 1 to 3,650, such as 14.',
  ),
  limitGap(
    'big',
    'Too big above',
    sizeLimit,
    'When is an item too big? Use a number from 0.5 to 1,000, such as 8.',
  ),
  {
    status: STATUS.noTitle,
    table: 'items',
    when: ({ title }) => !isFilled(title),
    ask: (item, number) => `Item ${number} has no title. What has to be done?`,
    part: 'title',
  },
  {
    status: STATUS.badDate,
    table: 'items',
    when: (item) => badDate(item) !== undefined,
    ask: (item) => {
      const { part, text } = badDate(item);
      return `${inQuotes(text)} is not a date. When was ${inQuotes(item.title)} ${part}? Use a date such as 2027-03-14, or leave it empty.`;
    },
    part: (item) => badDate(item).part,
  },
  {
    status: STATUS.noDay,
    when: ({ on, items }) =>
      dayOf(on) === null &&
      items.some(({ created, started }) => dayOf(created) || dayOf(started)),
    ask: "What's today's date? The tool needs it to work out how old each item is.",
    action: 'Go to "Checked on"',
    goTo: { part: 'on' },
  },
  foundGap(
    'double',
    'title',
    ({ number, title }) =>
      `looks the same as item ${number}, ${inQuotes(title)}. Merge them, or close one. ${KEEP}`,
  ),
  foundGap(
    'stuck',
    'started',
    ({ days }) =>
      `has been in progress for ${inDays(days)}. What is in the way? ${KEEP}`,
  ),
  foundGap(
    'big',
    'size',
    ({ size }) =>
      `has a size of ${size}. What is the smallest part that is worth having? ${KEEP}`,
  ),
  foundGap(
    'old',
    'created',
    ({ days }) =>
      `has been waiting for ${inDays(days)}. Would anyone miss it if you closed it? ${KEEP}`,
  ),
  foundGap(
    'vague',
    'title',
    ({ words }) =>
      `${words ? `says "${words}", which can mean anything` : 'is a very short title'}. What has to change, and for whom? ${KEEP}`,
  ),
  foundGap(
    'noWhy',
    'why',
    () =>
      "doesn't say why it matters. Who needs it, and what for? If nobody knows, close it.",
  ),
];

const rules = fromGaps(GAPS, {
  rowNames: { items: 'item' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (backlog) => [
  countOf('all', backlog.items.length, 'item'),
  countOf(
    'toLook',
    rules.countOpen(backlog, 'items'),
    'needs a look',
    'need a look',
  ),
];

export const sheet = {
  key: 'backlogs',
  item: 'backlog',
  items: 'backlogs',
  untitled: 'Untitled backlog',
  column: 'backlog',
  example: 'Clinic website',
  fields: {
    on: { name: 'checked on', limit: 40, isNumber: true },
    old: { name: 'old after', limit: 6, isNumber: true, start: '180' },
    long: { name: 'too long after', limit: 6, isNumber: true, start: '14' },
    big: { name: 'too big above', limit: 6, isNumber: true, start: '8' },
    file: { name: 'read from', limit: 200 },
  },
  tables: {
    items: {
      item: 'item',
      items: 'items',
      limit: MOST_ITEMS,
      parts: {
        title: { name: 'title', limit: 200 },
        number: { name: 'number', limit: 40, isNumber: true },
        size: { name: 'size', limit: 20, isNumber: true },
        why: { name: 'why it matters', limit: 200 },
        created: { name: 'created', limit: 40, isNumber: true },
        started: { name: 'started', limit: 40, isNumber: true },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: { rows: { items: { found: foundWords } } },
  ready: STATUS.ready,
  status: rules.status,
};

const itemsWords = (count) =>
  `${count.toLocaleString('en-US')} ${count === 1 ? 'item' : 'items'}`;

// What was read, for "The file". The name is cut first, so that the rest fits.
function readWords(fileName, { items, finished, total }) {
  const left =
    total > items.length
      ? `the first ${items.length} of ${itemsWords(total)}`
      : itemsWords(total);
  const done = `${finished.toLocaleString('en-US')} finished ${finished === 1 ? 'one was' : 'ones were'} left out.`;
  return [
    `Read from ${cutText(fileName, 60)}: ${left}.`,
    finished > 0 && done,
    total > items.length &&
      'To check the rest, split the file and open each part in its own backlog.',
  ]
    .filter(Boolean)
    .join(' ');
}

// R13. The backlog with the items of a file. read: from itemsFrom in columns.js.
export function withFile(backlog, fileName, read, today, makeId) {
  const title = fileName.replace(/\.[^.]*$/, '').trim();
  return {
    ...backlog,
    title:
      backlog.title === sheet.untitled && title
        ? cutText(title, 80)
        : backlog.title,
    on: today,
    file: readWords(fileName, read),
    items: [
      ...backlog.items,
      ...read.items.map((parts) => newRow(sheet, 'items', makeId(), parts)),
    ],
  };
}
