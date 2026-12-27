// R20 in specs/timeline-builder.md: reads one timeline from a file that Chronos
// wrote, its JSON or its CSV. What this tool has no place for is left out, and each
// kind of it is named with the events it was in.
import { listOf } from '../../lib/back/words.js';
import { cutText } from '../../lib/cutText.js';
import { readTable, rowProblem } from '../../lib/import.js';
import { itemFrom } from '../../lib/sheet/in.js';
import { isFilled } from '../../lib/sheet/work.js';
import { dateWords, readDate } from './dates.js';
import { sheet } from './logic.js';

const MOST_DETAIL = sheet.tables.events.parts.detail.limit;
const NAMELESS = 'Timeline from Chronos'; // The CSV has no title.
const WHOLE_ACCOUNT =
  'This is your whole Chronos account. Export one timeline instead.';
const NOTHING = 'Nothing was added.';

// Its CSV, and the template for its map.
const COLUMNS = [
  'title',
  'startyear',
  'startmonth',
  'startday',
  'startera',
  'endyear',
  'endmonth',
  'endday',
  'endera',
  'startdate',
  'enddate',
  'description',
  'category',
  'color',
  'tags',
  'videourl',
  'lat',
  'lng',
  'location',
  'mapicon',
  'mapmarkersize',
  'photo',
];

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const words = (value) =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';
// Whether anything is filled in there.
const has = (value) =>
  Array.isArray(value)
    ? value.some(has)
    : isObject(value)
      ? Object.values(value).some(has)
      : isFilled(words(value));

function readJson(text) {
  try {
    const data = JSON.parse(text.replace(/^\uFEFF/, ''));
    return isObject(data) ? data : null;
  } catch {
    return null;
  }
}
const isAccount = (data) =>
  data !== null && 'exportVersion' in data && 'timelines' in data;

function readCsv(text) {
  const table = readTable(text, { columns: COLUMNS, required: ['title'] });
  if (table.status !== 'ok') return null;
  const [header] = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const names = header
    .toLowerCase()
    .split(/[,;\t]/)
    .map((name) => name.replace(/"/g, '').trim());
  const isTheirs =
    !names.includes(sheet.column) &&
    (names.includes('startyear') || names.includes('startdate'));
  return isTheirs ? table : null;
}

export function isChronos(text) {
  const data = readJson(text);
  if (data) return data.chronosExport === true || isAccount(data);
  return readCsv(text) !== null;
}

// The words in a description, which is HTML there. This is only ever shown as text.
const SIGNS = new Map(
  Object.entries({
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  }),
);
// None of these goes past the next "<", or a long text full of them would take minutes.
const INLINE = /<\/?(?:a|b|em|i|mark|s|span|strong|sub|sup|u)(?:\s[^<>]*)?>/gi;
const TAG = /<\/?[a-z][^<>]*>/gi;
// What is between two marks, with the marks themselves.
function without(text, open, close) {
  // Some letters get longer in lower case, and then the places would be wrong.
  const low = text.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
  let kept = '';
  let at = 0;
  for (;;) {
    const from = low.indexOf(open, at);
    const to = from === -1 ? -1 : low.indexOf(close, from + open.length);
    if (to === -1) return kept + text.slice(at);
    kept += `${text.slice(at, from)} `;
    at = to + close.length;
  }
}
const toText = (html) =>
  [
    ['<!--', '-->'],
    ['<script', '</script>'],
    ['<style', '</style>'],
  ]
    .reduce((text, [open, close]) => without(text, open, close), html)
    .replace(INLINE, '')
    .replace(TAG, ' ')
    .replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (whole, name) => {
      if (name[0] !== '#') return SIGNS.get(name.toLowerCase()) ?? whole;
      const code = /^#x/i.test(name)
        ? parseInt(name.slice(2), 16)
        : Number(name.slice(1));
      const isSign = code > 0 && code <= 0x10ffff;
      return isSign ? String.fromCodePoint(code) : whole;
    })
    .replace(/\s+/g, ' ')
    .trim();

// What stands for each of the eight colors here, in red, green and blue.
const NEAR = {
  green: [67, 160, 71],
  blue: [30, 136, 229],
  purple: [142, 36, 170],
  red: [229, 57, 53],
  orange: [251, 140, 0],
  yellow: [253, 216, 53],
  brown: [121, 85, 72],
  gray: [128, 128, 128],
};
function nearestColor(value) {
  const typed = words(value).trim().toLowerCase();
  if (Object.hasOwn(NEAR, typed)) return typed;
  const [, hex] = typed.match(/^#([\da-f]{3}|[\da-f]{6})$/) ?? [];
  if (!hex) return '';
  const full = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex;
  const own = [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16));
  const away = (color) =>
    color.reduce((sum, part, index) => sum + (part - own[index]) ** 2, 0);
  return Object.keys(NEAR).reduce((a, b) =>
    away(NEAR[b]) < away(NEAR[a]) ? b : a,
  );
}

// A date as { year, month, day }, with 0 for what wasn't given, or null. Theirs has
// the year plus 99999 in six digits, so that dates sort by themselves. Older ones
// don't.
const MORE = 99_999;
function keyDate(key) {
  const [, year, month, day] =
    words(key)
      .trim()
      // A year alone is fine too.
      .match(/^(\d{4}|\d{6})(?:-(\d\d)(?:-(\d\d))?)?$/) ?? [];
  if (!year) return null;
  return {
    year: Number(year) - (year.length === 6 ? MORE : 0),
    month: Number(month ?? 0),
    day: Number(day ?? 0),
  };
}
// One as someone typed it, or as Excel changed it. typed: a date to ask about.
function typedDate(text) {
  if (!has(text)) return null;
  const key = keyDate(text);
  if (key) return key;
  const read = readDate(words(text));
  if (read.status === 'ok') return read;
  return { year: 1, month: 0, day: 0, typed: words(text).trim() };
}
const MONTHS = 12;
function monthOf(text) {
  if (!has(text)) return 0;
  const month = Number(text);
  if (!Number.isNaN(month)) return month;
  // "March"
  const read = readDate(`${words(text).trim()} 2000`);
  return read.status === 'ok' && read.month > 0 ? read.month : MONTHS + 1;
}
function columnDate(row, part) {
  const year = Number(row[`${part}year`]);
  if (!has(row[`${part}year`]) || Number.isNaN(year)) {
    return typedDate(row[`${part}date`] || row[`${part}year`]);
  }
  const isEarly = /^b\.? ?c\.?( ?e\.?)?$/i.test(
    (row[`${part}era`] ?? '').trim(),
  );
  const [day, month] = [row[`${part}day`], row[`${part}month`]];
  const dayNumber = Number((day ?? '').trim().replace(/(st|nd|rd|th)$/i, ''));
  // Asked about, with what was there.
  if (!isEarly && Number.isNaN(dayNumber)) {
    const typed = [month, day, row[`${part}year`]].filter(has).join(' ');
    return { year, month: 0, day: 0, typed };
  }
  return {
    year: isEarly ? 1 - year : year,
    month: monthOf(month),
    day: dayNumber || 0,
  };
}
// As this tool writes it. One that doesn't exist comes in as numbers, so that it is
// asked about.
function toWords(date) {
  if (!date || date.year < 1) return '';
  if (date.typed) return date.typed;
  const { year, month, day } = date;
  const pad = (number, length) => String(number).padStart(length, '0');
  const typed = [
    pad(year, 4),
    // A day without a month is asked about too.
    (month || day) && pad(month, 2),
    day && pad(day, 2),
  ]
    .filter(Boolean)
    .join('-');
  const read = readDate(typed);
  return read.status === 'ok' ? dateWords(read) : typed;
}

const LAYOUTS = new Map(
  Object.entries({
    horizontal: 'horizontal',
    swimlane: 'swimlane',
    vertical: 'vertical',
    zigzag: 'vertical',
    storyline: 'vertical',
    spine: 'vertical',
  }),
);

const IMAGE = /<img\b/i;
const VIDEO = /<(?:iframe|video|embed|object)\b/i;
// What an event can have that has no place here, by what it is called.
const LEFT_OUT = [
  ['Photos', (one) => has(one.photo) || IMAGE.test(words(one.description))],
  ['Videos', (one) => has(one.videoUrl) || VIDEO.test(words(one.description))],
  [
    'Links to web pages',
    (one) => /<a\s[^<>]*href/i.test(words(one.description)),
  ],
  ['Places', (one) => has(one.location)],
  ['Pins on the map', (one) => has(one.mapIcon) || has(one.mapMarkerSize)],
  ['Tags', (one) => has(one.tags)],
  ['Categories', (one) => has(one.category)],
  ['Links to other events', (one) => has(one.dependsOn)],
  [
    'Links between people',
    (one) =>
      [
        one.parentEventId,
        one.secondParentEventId,
        one.spouseEventIds,
        one.adoptedByEventIds,
      ].some(has),
  ],
  ['Sources', (one) => has(one.sources)],
  ['Quotes', (one) => has(one.pullQuote)],
  ['Percentages done', (one) => has(one.progress)],
];

const nameOf = ({ title }) => words(title).trim() || 'an event without a title';
const eventsIn = (list) =>
  `${list.length} ${list.length === 1 ? 'event' : 'events'}: ${listOf(
    list.map((one) => (has(one.title) ? `"${nameOf(one)}"` : nameOf(one))),
  )}`;

// The eras that somebody made. Without them, the chapters are the eras.
const ownEras = ({ colors }) =>
  isObject(colors) && Array.isArray(colors.eras)
    ? colors.eras.filter(isObject)
    : [];
function erasOf(timeline, events) {
  const { chapters } = timeline;
  const own = ownEras(timeline);
  if (own.length > 0) {
    return own.map(({ label, startDate, endDate, color }) => ({
      name: words(label),
      start: toWords(keyDate(startDate)),
      end: toWords(keyDate(endDate)),
      color: nearestColor(color),
    }));
  }
  const names = Array.isArray(chapters) ? chapters.map(words) : [];
  return names.filter(isFilled).flatMap((name) => {
    const inside = events.filter(({ chapter }) => words(chapter) === name);
    if (inside.length === 0) return [];
    const byTime = (dates) =>
      dates.toSorted(
        (a, b) => a.year - b.year || a.month - b.month || a.day - b.day,
      );
    const starts = byTime(inside.map(({ start }) => start));
    const ends = byTime(inside.map(({ start, end }) => end ?? start));
    return [
      { name, start: toWords(starts[0]), end: toWords(ends.at(-1)), color: '' },
    ];
  });
}

const isSame = (a, b) =>
  a &&
  b &&
  a.year === b.year &&
  a.month === b.month &&
  a.day === b.day &&
  a.typed === b.typed;

const WHERE = { events: 'Event', lanes: 'Lane', eras: 'Era' };

// events: with start and end as { year, month, day } or null.
function toItem(timeline, events) {
  const kept = events.filter(({ start }) => start && start.year > 0);
  const early = events.filter(({ start }) => start && start.year < 1);
  const undated = events.filter(({ start }) => !start);
  const isBadEnd = ({ end, endDate }) => !end && has(endDate);
  const cut = [];
  const rows = kept.map((one) => {
    const text = toText(words(one.description));
    if (text.length > MOST_DETAIL) cut.push(one);
    return {
      name: words(one.title),
      start: toWords(one.start),
      // Theirs has the start as the end when there is none.
      end: isSame(one.start, one.end) ? '' : toWords(one.end),
      lane: words(one.swimlane),
      detail: cutText(text, MOST_DETAIL),
      color: nearestColor(one.color),
    };
  });
  const eras = erasOf(timeline, kept);
  // In the order they come. The colors of lanes are kept beside the timeline.
  const colors = isObject(timeline.swimlaneColors)
    ? timeline.swimlaneColors
    : {};
  const lanes = [
    ...new Map(
      rows
        .filter(({ lane }) => isFilled(lane))
        .map(({ lane }) => [lane.trim().toLowerCase(), lane]),
    ).values(),
  ].map((name) => ({
    name,
    color: Object.hasOwn(colors, name) ? nearestColor(colors[name]) : '',
  }));
  const earlyEras = ownEras(timeline).filter(({ startDate, endDate }) =>
    [startDate, endDate].some((key) => keyDate(key)?.year < 1),
  );
  const item = itemFrom(sheet, {
    title: words(timeline.title) || NAMELESS,
    fields: { layout: LAYOUTS.get(timeline.orientation) ?? 'horizontal' },
    rows: Object.fromEntries(
      Object.entries({ events: rows, lanes, eras }).map(([table, list]) => [
        table,
        list.map((texts, index) => ({
          texts,
          where: `${WHERE[table]} ${index + 1}: `,
        })),
      ]),
    ),
    problem: null,
  });
  if (item.problem) return item;
  const notes = [
    cut.length > 0 &&
      `The detail is cut at 1,000 characters in ${eventsIn(cut)}. All of it is still in Chronos.`,
    early.length > 0 && `Left out, before the year 1: ${eventsIn(early)}.`,
    undated.length > 0 && `Left out, without a date: ${eventsIn(undated)}.`,
    ...LEFT_OUT.map(([what, isIn]) => {
      const list = kept.filter(isIn);
      return list.length > 0 && `${what} are left out of ${eventsIn(list)}.`;
    }),
    kept.some(isBadEnd) &&
      `An end that can't be read is left out of ${eventsIn(kept.filter(isBadEnd))}.`,
    earlyEras.length > 0 &&
      `A date before the year 1 is left out of ${earlyEras.length} ${earlyEras.length === 1 ? 'era' : 'eras'}: ${listOf(earlyEras.map(({ label }) => `"${words(label)}"`))}.`,
    has(timeline.bgImage) && 'The picture behind the timeline is left out.',
    has(timeline.description) &&
      'The description of the whole timeline is left out.',
    has(timeline.category) && 'The category of the whole timeline is left out.',
    ownEras(timeline).length > 0 &&
      kept.some(({ chapter }) => has(chapter)) &&
      'The chapters are left out, because the timeline has eras of its own.',
  ].filter(Boolean);
  return { ...item, notes };
}

export function fromChronos(text) {
  const data = readJson(text);
  if (isAccount(data)) return { problem: WHOLE_ACCOUNT };
  if (data) {
    const { timeline } = data;
    if (!isObject(timeline) || !Array.isArray(timeline.events)) {
      return {
        problem: `There is no timeline in this file from Chronos. ${NOTHING}`,
      };
    }
    const events = timeline.events.filter(isObject).map((one) => ({
      ...one,
      start: keyDate(one.startDate),
      end: keyDate(one.endDate),
    }));
    return { found: [toItem(timeline, events)] };
  }
  const { rows, unused, unnamed } = readCsv(text) ?? { rows: [] };
  if (rows.length === 0) {
    return {
      problem: `There are no events in this file from Chronos. ${NOTHING}`,
    };
  }
  const problem = rows.map(rowProblem).find(Boolean);
  if (problem) return { found: [{ title: NAMELESS, problem }] };
  const events = rows.map(({ values }) => ({
    ...values,
    videoUrl: values.videourl,
    location: [values.location, values.lat, values.lng],
    mapIcon: values.mapicon,
    mapMarkerSize: values.mapmarkersize,
    start: columnDate(values, 'start'),
    end: columnDate(values, 'end'),
  }));
  return { found: [toItem({}, events)], unused, unnamed };
}
