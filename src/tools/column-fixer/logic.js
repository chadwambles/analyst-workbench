// The rules from specs/column-fixer.md. read.js reads what is pasted, clean.js works out
// what each value becomes, and formula.js makes the formula. src/lib/sheet/ holds, saves,
// exports and imports the columns. No value of a column is ever in the work.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { cleanColumn, REASONS } from './clean.js';
import { isDays } from './dates.js';
import { coveredCount, formsIn, formulaFor, readForm } from './formula.js';
import { isEmpty, isHeading, suggestKind, tidy } from './read.js';

export const STATUS = {
  paste: 'Paste a column',
  kind: 'Say what they are',
  mixed: 'Two orders in one column',
  order: 'Say which comes first',
  mark: 'Say what the comma means',
  years: 'Say which century',
  left: 'Look at what is left',
  ready: 'Ready',
};

const HOW = { proof: 'Proof', answer: 'Answer' };
const onlySaved = (limit) => ({ name: '', limit, isOnlySaved: true });
const shape = {
  key: 'columns',
  item: 'column',
  items: 'columns',
  untitled: 'Untitled column',
  ready: STATUS.ready,
  column: 'name',
  required: 'kind',
  hasNoRow: true,
  example: 'Order dates from the old system',
  forFiles,
  settle: fromFiles,
  fields: {
    program: {
      name: 'for',
      choices: { excel: 'Excel', sheets: 'Google Sheets' },
      start: 'excel',
    },
    kind: { name: 'kind', choices: { date: 'Dates', number: 'Numbers' } },
    order: {
      name: 'first',
      choices: { dmy: 'Day', mdy: 'Month', ymd: 'Year' },
    },
    mark: { name: 'decimals', choices: { period: 'Period', comma: 'Comma' } },
    // In files, this is how the order or the sign is known.
    orderFrom: { name: 'how we know', choices: HOW },
    markFrom: { ...onlySaved(10) },
    years: {
      name: 'two-digit years',
      choices: { 1900: 'Up to 29 in the 2000s', 2000: 'All in the 2000s' },
    },
    cell: { name: 'first cell', limit: 10, start: 'A2' },
    keep: { name: 'leave them because', limit: 200, isLast: true },
    serial: {
      name: 'numbers such as 45000',
      choices: { yes: 'Dates', no: 'Not dates' },
      isLast: true,
    },
    // The ways of writing, how many there are of each, and what still has to be answered.
    // See formsIn in formula.js. No value is in it.
    forms: { name: 'ways of writing', limit: 2000, isLast: true },
    semicolon: { name: 'uses ;', choices: { yes: 'Yes' }, isLast: true },
    total: onlySaved(10),
    clean: onlySaved(10),
    left: onlySaved(10),
    // Which paste the values came from. The page keeps them by it. See pasted.js.
    paste: onlySaved(60),
  },
  tables: {
    reasons: {
      item: 'reason',
      items: 'reasons',
      limit: 20,
      parts: {
        reason: { name: 'left because', limit: 40, isNeeded: true },
        count: { name: 'how many', limit: 10 },
      },
    },
  },
};

const isDate = ({ kind }) => kind === 'date';
function forFiles(item) {
  return isDate(item) ? item : { ...item, orderFrom: item.markFrom };
}
const isCount = (text) => /^\d{1,7}$/.test(text.trim());
const sumOf = (reasons) =>
  reasons.reduce(
    (sum, { count }) => sum + (isCount(count) ? Number(count) : 1),
    0,
  );
// What can be in "ways of writing". A file can say anything there.
const EXTRA =
  /^(\?(serial|order|mark|years|mixed|again|year[23])|\+([sdp]|8201|8722|8217))$/;
const knownForms = (forms) =>
  forms.split(/\s+/).filter((one) => EXTRA.test(one) || readForm(one));
// A file has no values and no counts of them. What was left is in its rows.
function fromFiles(item) {
  const own = isDate(item)
    ? { mark: '', markFrom: '' }
    : { order: '', orderFrom: '', markFrom: item.orderFrom };
  return {
    ...item,
    ...own,
    forms: knownForms(item.forms).join(' '),
    total: '',
    clean: '',
    left: item.reasons.length > 0 ? String(sumOf(item.reasons)) : '',
    paste: '',
  };
}

// ---- What is still open ----

const tokens = ({ forms }) => forms.split(' ').filter(Boolean);
const OPEN = '?';
const isOpen = (item, id) => tokens(item).includes(OPEN + id);
// The first question that isn't answered: 'serial', 'order', 'mark', 'years', or null.
export const openQuestion = (item) =>
  ['serial', 'order', 'mark', 'years'].find((id) => isOpen(item, id)) ?? null;
// Whether the question is where the year is in a date such as 27-03-14: how many answers it
// has, or 0.
export const yearAsked = (item) =>
  [2, 3].find((count) => isOpen(item, `year${count}`)) ?? 0;
export const isMixed = (item) => isOpen(item, 'mixed');
// Answered after a refresh, when there are no values to count with.
export const needsValues = (item) => isOpen(item, 'again');
export const wasPasted = ({ total, kind }) => Number(total) > 0 || kind !== '';

const countedIn = (values) =>
  values.filter((value, index) => !isEmpty(value) && !isHeading(value, index));

// What the visitor answered. What a value proved isn't an answer.
const answersOf = (item) => ({
  order: item.orderFrom === 'answer' ? item.order : '',
  mark: item.markFrom === 'answer' ? item.mark : '',
  years: item.years,
  serial: item.serial,
});
export const cleaned = (item, values) =>
  values && item.kind
    ? cleanColumn(values, { kind: item.kind, ...answersOf(item) })
    : null;

// The item after a paste or an answer, with what was found in the values. None of them is
// in it.
export function withValues(item, values) {
  const kind = item.kind || suggestKind(values);
  const own = { ...item, kind };
  const found = cleaned(own, values);
  if (!found) {
    const count = String(countedIn(values).length);
    return {
      ...own,
      total: count,
      clean: '0',
      left: count,
      forms: '',
      reasons: [],
    };
  }
  const many = new Map();
  for (const { reason } of found.rows)
    if (REASONS[reason]) many.set(reason, (many.get(reason) ?? 0) + 1);
  const from = (used, proof) => (proof ? 'proof' : used ? 'answer' : '');
  return {
    ...own,
    order: found.order,
    orderFrom: from(found.order, found.orderProof),
    mark: found.mark,
    markFrom: from(found.mark, found.markProof),
    total: String(found.counts.values),
    clean: String(found.counts.clean),
    left: String(found.counts.left),
    forms: [
      ...(found.isMixed ? [`${OPEN}mixed`] : []),
      ...found.asks.map((id) => OPEN + id),
      // It stays after the answer, and says what the answer was about.
      ...(found.yearAnswers.length > 0
        ? [`${OPEN}year${found.yearAnswers.length}`]
        : []),
      ...formsIn(found.rows),
    ].join(' '),
    reasons: [...many]
      .toSorted(([, one], [, two]) => two - one)
      .map(([id, count]) => ({
        id,
        reason: REASONS[id],
        count: String(count),
      })),
  };
}
// A reason for what was left stays as long as the same is left.
const about = ({ reasons }) =>
  reasons
    .map(({ reason, count }) => `${reason} ${count}`)
    .toSorted()
    .join();
const withKeep = (item, next) => ({
  ...next,
  keep: about(item) === about(next) || !wasPasted(item) ? item.keep : '',
});
// The item after new values were pasted. The kind that they show wins from one of before.
export function withPaste(item, values) {
  const own = { ...item, kind: suggestKind(values) || item.kind };
  // "The day", said about 3/4/2027, says nothing about 27-03-14.
  const knewShort =
    yearAsked(item) > 0 || (own.order === 'ymd' && own.orderFrom === 'answer');
  const isOther =
    !knewShort && isDate(own) && cleaned(own, values).yearAnswers.length > 0;
  const next = withValues(isOther ? { ...own, order: '' } : own, values);
  return withKeep(item, next);
}

const ANSWERS = {
  order: (order) => ({ order, orderFrom: 'answer' }),
  mark: (mark) => ({ mark, markFrom: 'answer' }),
  years: (years) => ({ years }),
  serial: (serial) => ({ serial }),
};
// The item after an answer. Without the values it can't count again.
export function withAnswer(item, id, answer, values) {
  const next = { ...item, ...ANSWERS[id](answer) };
  if (values) return withKeep(item, withValues(next, values));
  const forms = tokens(item).filter(
    (one) => ![OPEN + id, `${OPEN}again`].includes(one),
  );
  return { ...next, forms: [`${OPEN}again`, ...forms].join(' ') };
}
// Somebody who says that 45000 and 45001 are dates has answered that question too.
export function withKind(item, kind, values) {
  const areDays =
    kind === 'date' &&
    values &&
    countedIn(values).every((value) => isDays(tidy(value)));
  const next = {
    ...item,
    kind,
    order: '',
    orderFrom: '',
    mark: '',
    markFrom: '',
    years: '',
    serial: areDays ? 'yes' : '',
  };
  if (values) return withKeep(item, withValues(next, values));
  return { ...next, reasons: [], forms: `${OPEN}again` };
}

// ---- R1 and R3 ----

const TO_QUESTION = 'Go to the question';
const question = { goTo: { part: 'ask' }, action: TO_QUESTION };
const left = (item) => Number(item.left);
const toValues = { action: 'Go to "Values"', goTo: { part: 'values' } };
const rules = fromGaps(
  [
    {
      status: STATUS.paste,
      when: (item) => !wasPasted(item),
      ask: 'Copy the column from your sheet and paste it here. Your values are never saved.',
      ...toValues,
    },
    {
      status: STATUS.paste,
      when: needsValues,
      ask: 'Paste the column again to count with this answer.',
      ...toValues,
    },
    {
      status: STATUS.kind,
      when: ({ kind }) => kind === '',
      ask: 'Are these dates or numbers?',
      action: TO_QUESTION,
      goTo: { part: 'kind' },
    },
    {
      status: STATUS.kind,
      when: (item) => isOpen(item, 'serial'),
      ask: 'Are numbers such as 45000 dates in this column?',
      ...question,
    },
    {
      status: STATUS.mixed,
      when: (item) => isMixed(item) && !isFilled(item.keep),
      ask: '14/3/2027 has the day first and 3/14/2027 has the month first. No formula can fix this. Ask where the column comes from.',
      action: 'Go to "What was found"',
      goTo: { place: 'found' },
    },
    {
      status: STATUS.order,
      when: (item) => isOpen(item, 'order'),
      ask: (item) =>
        ({
          2: 'Is 27-03-14 March 14, 2027 or March 27, 2014? Nothing in the column proves it.',
          3: 'Which date is 05-03-04? Nothing in the column proves it.',
        })[yearAsked(item)] ??
        'Is 3/4/2027 March 4 or April 3? Nothing in the column proves it.',
      ...question,
    },
    {
      status: STATUS.mark,
      when: (item) => isOpen(item, 'mark'),
      ask: 'Is 1,234 one thousand two hundred thirty-four, or a little more than one?',
      ...question,
    },
    {
      status: STATUS.years,
      when: (item) => isOpen(item, 'years'),
      ask: 'Is 3/4/31 in 1931 or in 2031?',
      ...question,
    },
    {
      status: STATUS.left,
      when: (item) => left(item) > 0 && !isFilled(item.keep),
      ask: (item) =>
        `${left(item) === 1 ? '1 value is left as it is' : `${left(item).toLocaleString('en-US')} values are left as they are`}. Is that fine? If so, say why.`,
      action: 'Go to "Left as they are"',
      goTo: { part: 'keep' },
    },
  ],
  { rowNames: {}, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4.
export const counts = (item) => {
  const ofLeft = countOf('left', left(item), 'left', 'left');
  // After an import only what was left is known.
  if (item.total === '' && left(item) > 0) return [ofLeft];
  return [
    countOf('values', Number(item.total), 'value'),
    countOf('clean', Number(item.clean), 'clean', 'clean'),
    ofLeft,
  ];
};

// ---- The formula ----

// A sheet ends at XFD1048576.
export function isCell(text) {
  const [, column, row] =
    /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/i.exec(text.trim()) ?? [];
  if (!column || Number(row) > 1048576) return false;
  return column.length < 3 || column.toUpperCase() <= 'XFD';
}
// The formula is copied down, so its row can't be fixed.
export const cellIn = ({ cell }) =>
  cell
    .trim()
    .toUpperCase()
    .replace(/\$(?=\d)/, '');
// What an agent wrote has no ways of writing. These are the most common ones.
const USUAL = {
  date: ({ order, years }) => [
    ...(order === 'ymd' && years ? ['yf.2.:0'] : []),
    ...(order === 'dmy' || order === 'mdy' ? ['dm.4.:0'] : []),
    'iso.4.:0',
    'dn.4.:0',
    ...['+s', '+d', '+p'],
  ],
  number: ({ mark }) =>
    mark === ''
      ? ['np......:0', 'nm......:0']
      : ['np...g.d..:0', 'nm...g.d..:0'],
};
export function choicesFor(item) {
  const forms = tokens(item).filter((one) => !one.startsWith(OPEN));
  return {
    kind: item.kind,
    order: item.order === 'ymd' ? '' : item.order,
    mark: item.mark,
    years: item.years,
    forms: forms.length > 0 || item.total ? forms : USUAL[item.kind](item),
    cell: cellIn(item),
    program: item.program,
    semicolon: item.semicolon === 'yes',
  };
}
// '' while something isn't known.
export const formulaOf = (item) =>
  item.kind && !openQuestion(item) && !needsValues(item) && isCell(item.cell)
    ? formulaFor(choicesFor(item))
    : '';
export const coveredIn = (item) => coveredCount(choicesFor(item));

export const sheet = {
  ...shape,
  status: rules.status,
  worked: {
    isOnlyInCsv: true,
    fields: {
      values: ({ total }) => total,
      clean: ({ clean }) => clean,
      left: (item) => item.left,
    },
    steps(item) {
      const code = formulaOf(item);
      return code ? [{ words: 'The formula', code }] : [];
    },
  },
};
