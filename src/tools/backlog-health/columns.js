// R13 in specs/backlog-health.md: which column of a file is which, and the items
// that come from it.
import { cutText } from '../../lib/cutText.js';
import { readValue } from '../../lib/readValue.js';
import { isFilled } from '../../lib/sheet/work.js';
import { readDay, wordsOf } from './dates.js';

export const MOST_ITEMS = 300;

const list = (words) => words.split(', ');
// In the order of the dropdowns. The first heading of a list that is there counts.
const HEADINGS = {
  title: list(
    'title, summary, name, card name, issue name, subject, user story, story, item, task, work item, issue',
  ),
  number: list(
    'issue key, key, id, issue id, card id, number, ticket, no, reference',
  ),
  size: list(
    'story points, story point estimate, points, estimate, size, effort, t shirt size',
  ),
  why: list(
    'why, why it matters, reason, so that, benefit, business value, value, goal, description, card description, body, notes, details',
  ),
  created: list(
    'created, created date, created at, created on, date created, creation date, opened, opened at, added',
  ),
  started: list(
    'started, start date, started at, started on, activated date, in progress since',
  ),
  state: list('state, status, status category, list name, list, stage, column'),
};
const FINISHED = new Set(
  list(
    'done, closed, resolved, complete, completed, finished, released, shipped, deployed, removed, archived, rejected, canceled, cancelled, duplicate, wont do, wont fix',
  ),
);

const plain = (text) =>
  text
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const headingOf = (text) =>
  plain(text.trim().replace(/^custom field \((.*)\)$/i, '$1'));

// { title, number, size, ... }, each the place of a heading or null.
export function guessColumns(headings) {
  const names = headings.map(headingOf);
  const taken = new Set();
  return Object.fromEntries(
    Object.entries(HEADINGS).map(([part, wanted]) => {
      const place = wanted
        .map((name) =>
          names.findIndex((one, index) => one === name && !taken.has(index)),
        )
        .find((index) => index !== -1);
      if (place !== undefined) taken.add(place);
      return [part, place ?? null];
    }),
  );
}

const isKnown = (place) => place !== null && place !== undefined;
// In which order the day and the month are in a column: 'day', 'month', 'unclear'
// with the first date that is, or null when there is nothing to know.
function orderOf(rows, place) {
  let unclear = null;
  for (const { cells } of rows) {
    const day = readDay(cells[place] ?? '');
    if (['day', 'month'].includes(day?.order)) return { order: day.order };
    if (day?.order === 'unclear') unclear ??= cells[place].trim();
  }
  return unclear ? { order: 'unclear', text: unclear } : null;
}

// The first date that can be read two ways, or null when nobody has to ask.
export const unclearDate = (rows, places) =>
  places
    .filter(isKnown)
    .map((place) => orderOf(rows, place))
    .find((found) => found?.order === 'unclear')?.text ?? null;

function dateWords(text, isDayFirst) {
  // "N/A" and the like.
  if (readValue(text).kind === 'none') return '';
  const day = readDay(text);
  if (!day) return text;
  const { month, day: number } = day;
  return wordsOf(
    day.order === 'unclear' && isDayFirst
      ? { ...day, month: number, day: month }
      : day,
  );
}

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
// Azure DevOps writes a description as HTML.
const withoutTags = (text) =>
  /^\s*<[a-z][^<>]*>/i.test(text)
    ? text.replace(/<[^<>]*>/g, ' ').replaceAll('&nbsp;', ' ')
    : text;

// { items: [parts], finished, total }. chosen: as guessColumns gives it.
export function itemsFrom(rows, chosen, isDayFirst) {
  const cellOf = ({ cells }, part) =>
    isKnown(chosen[part]) ? (cells[chosen[part]] ?? '') : '';
  const isDone = (row) => FINISHED.has(plain(cellOf(row, 'state')));
  const titled = rows.filter((row) => isFilled(cellOf(row, 'title')));
  const open = titled.filter((row) => !isDone(row));
  const dayFirstIn = Object.fromEntries(
    ['created', 'started'].map((part) => {
      const order = isKnown(chosen[part])
        ? orderOf(rows, chosen[part])?.order
        : null;
      return [part, order === 'day' || (order === 'unclear' && isDayFirst)];
    }),
  );
  const text = (row, part, limit) =>
    cutText(oneLine(withoutTags(cellOf(row, part))), limit).trim();
  const date = (row, part) =>
    cutText(dateWords(oneLine(cellOf(row, part)), dayFirstIn[part]), 40).trim();
  return {
    items: open.slice(0, MOST_ITEMS).map((row) => ({
      title: text(row, 'title', 200),
      number: text(row, 'number', 40),
      size: text(row, 'size', 20),
      why: text(row, 'why', 200),
      created: date(row, 'created'),
      started: date(row, 'started'),
    })),
    finished: titled.length - open.length,
    total: open.length,
  };
}
