import { cutText } from '../../lib/cutText.js';
import {
  groupRows,
  lengthProblem,
  readMarkdown,
  readTable,
  rowProblem,
  toPlainText,
} from '../../lib/import.js';
import { LABELS, NO_STEPS, REASON_LABEL } from './exports.js';
import { isFilled } from './flow.js';
import {
  createMap,
  CSV_COLUMNS,
  isNoName,
  LIMITS,
  mapStatus,
  newStep,
  PART_NAMES,
  REASON_LIMIT,
  STATUS,
  STEP_LIMIT,
  TITLE_LIMIT,
  UNTITLED,
} from './logic.js';
import { linkSteps, readPlace } from './places.js';

// R12. Reads maps from a CSV file or pasted text, for ImportPanel. Nothing is
// added here. One with any problem is left out as a whole.

export const REQUIRED = ['map', 'step'];

const quote = (text) =>
  `"${text.length > 60 ? `${cutText(text, 60)}...` : text}"`;
const oneLine = (text) => text.trim().replace(/\s*[\r\n]\s*/g, ' ');

const findTooLong = ({ title, noQuestionReason, steps }) =>
  lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
    { name: `"${REASON_LABEL}"`, text: noQuestionReason, limit: REASON_LIMIT },
    ...steps.flatMap((step) =>
      Object.entries(LIMITS).map(([part, limit]) => ({
        name: `${step.place}: ${PART_NAMES[part]}`,
        text: step[part],
        limit,
      })),
    ),
  ]);

// What ImportPanel shows for one map. steps: { name, who, next, ifNo, number,
// place }, with next and ifNo in words. place says where it is, such as "Row 3".
function toFound({ heading, problem, steps, noQuestionReason }) {
  const title = oneLine(heading) || UNTITLED;
  const tooMany =
    steps.length > STEP_LIMIT
      ? `It has ${steps.length} steps. The limit is ${STEP_LIMIT}.`
      : null;
  const firstProblem =
    problem ?? tooMany ?? findTooLong({ title, noQuestionReason, steps });
  if (firstProblem) return { title, problem: firstProblem };

  const linked = linkSteps(
    steps.map(({ next, ifNo, number }, index) => ({
      id: `step-${index}`,
      number,
      next: readPlace('next', next),
      ifNo: readPlace('ifNo', ifNo),
    })),
    'step',
  );
  if (linked.problem) {
    const { place } = steps[linked.index];
    return { title, problem: `${place}: ${linked.problem}` };
  }
  const map = {
    ...createMap('', ''),
    title,
    noQuestionReason,
    // addImported gives everything its real id.
    steps: steps.map(({ name, who }, index) => ({
      ...newStep(`step-${index}`),
      name,
      who,
      ...linked.links[index],
    })),
  };
  const status = mapStatus(map);
  return {
    title,
    detail: `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}.`,
    status,
    ready: status === STATUS.ready,
    value: map,
  };
}

// The rows of a CSV file as { rows, unused, unnamed }, or { problem } in words.
export function readRows(text) {
  const table = readTable(text, {
    columns: CSV_COLUMNS.map(({ label }) => label),
    required: REQUIRED,
    references: CSV_COLUMNS.filter((column) => column.isReference).map(
      ({ label }) => label,
    ),
  });
  if (table.status === 'missing') {
    const names = table.missing.map((name) => `"${name}"`).join(' or ');
    return { problem: `The file has no ${names} column. Nothing was added.` };
  }
  if (table.rows.length === 0) {
    return { problem: 'There are no maps in the file. Nothing was added.' };
  }
  return table;
}

const MAP_NUMBER = 'map number';
const STEP_NUMBER = 'step number';
const REASON = 'why nothing can go wrong';

// The numbers of the steps in these rows, as { numbers }, or { problem }. Without
// any, a number is the place in the map.
function readNumbers(rows) {
  const texts = rows.map(({ values }) => (values[STEP_NUMBER] ?? '').trim());
  if (!texts.some(Boolean)) return { numbers: rows.map((_, i) => i + 1) };
  const bad = texts.findIndex((text) => !/^\d+$/.test(text));
  if (bad === -1) return { numbers: texts.map(Number) };
  const { number } = rows[bad];
  return {
    problem: texts[bad]
      ? `Row ${number}: ${quote(texts[bad])} is not a step number, such as 4.`
      : `Row ${number} has no step number, and other steps of this map do.`,
  };
}

function mapFromRows(group) {
  const get = (row, column) => row.values[column] ?? '';
  // A comma without quotes moves the cells after it, so this comes first.
  let problem = group.map(rowProblem).find(Boolean) ?? null;
  // An empty cell means the same as the rows of the map that have it.
  const [heading, noQuestionReason] = ['map', REASON].map((column) => {
    const filled = group.filter((row) => isFilled(get(row, column)));
    const [first] = filled;
    const other = filled.find(
      (row) => get(row, column).trim() !== get(first, column).trim(),
    );
    if (other) {
      const link = isFilled(get(other, MAP_NUMBER)) ? MAP_NUMBER : 'title';
      problem ??= `Rows ${first.number} and ${other.number} have the same ${link}, but "${column}" is different.`;
    }
    return first ? get(first, column) : '';
  });
  // A row without any of these is how a map without steps is saved.
  const rows = group.filter((row) =>
    [STEP_NUMBER, 'step', 'who does it', 'next', 'if no'].some((column) =>
      isFilled(get(row, column)),
    ),
  );
  const { numbers, problem: badNumber } = readNumbers(rows);
  problem ??= badNumber;
  const steps = rows.map((row, index) => {
    const name = get(row, 'step');
    return {
      name: isNoName(name) ? '' : name,
      who: get(row, 'who does it'),
      next: get(row, 'next'),
      ifNo: get(row, 'if no'),
      number: numbers?.[index],
      place: `Row ${row.number}`,
    };
  });
  return toFound({ heading, noQuestionReason, steps, problem });
}

export function mapsFromCsv(text) {
  const { rows, unused, unnamed, problem } = readRows(text);
  if (problem) return { problem };
  const groups = groupRows(rows, {
    numberColumn: MAP_NUMBER,
    sharedColumns: ['map'],
  });
  return { found: groups.map(mapFromRows), unused, unnamed };
}

// "Copy as Markdown" ends a text with a period of its own. A period that was
// typed has a mark, and "..." is never one of ours.
const withoutPeriod = (text) =>
  text.trim().replace(/(?<!\\)((?:\\\\)*\\[\\.])\.$|(?<![\\.])\.$/, '$1');
const plainPart = (text) => toPlainText(withoutPeriod(text));

// "3. **Send it.** Who: Sales.", also with a colon or without a period. Two stars
// that were typed in the name have marks.
const STEP_LINE = /^\s*(\d+[.)]\s.*)$/;
const STEP_FORM =
  /^(\d+)[.)]\s+\*\*((?:\\.|\*(?!\*)|[^\\*])+?)(?:[.:]\*\*|\*\*[.:]?)(?:\s+(.*))?$/;

const PART_OF = { Who: 'who', Next: 'next', 'If yes': 'next', 'If no': 'ifNo' };
const LABEL_FORM = new RegExp(
  `(?:^|\\s)\\**(${LABELS.join('|')})\\**:\\**`,
  'gi',
);

// The parts of a line after their labels, as { parts }, with the text before the
// first label as head, or { problem }. A label that was typed has a mark before
// its colon, so it does not match.
function readLabels(line) {
  const matches = [...line.matchAll(LABEL_FORM)];
  // In other letters, in the middle of a sentence, it could be either.
  const unsure = matches.find(
    ({ index, 1: label }) =>
      !LABELS.includes(label) &&
      !/(^|[.!?])$/.test(line.slice(0, index).trim()),
  );
  if (unsure) {
    return {
      problem: `"${unsure[1]}:" is in the middle of a sentence. Put a period before it if it is a label, or a backslash before its colon if it is part of the text: ${quote(line)}`,
    };
  }
  const parts = { who: '', next: '', ifNo: '' };
  const seen = {};
  for (const [index, match] of matches.entries()) {
    const label = LABELS.find(
      (words) => words.toLowerCase() === match[1].toLowerCase(),
    );
    const part = PART_OF[label];
    if (seen[part] && seen[part] !== label) {
      return {
        problem: `"Next:" and "If yes:" say the same, so there can only be one of them: ${quote(line)}`,
      };
    }
    if (seen[part]) {
      return {
        problem: `"${label}:" appears more than once. Put a backslash before the colon of one that is part of the text: ${quote(line)}`,
      };
    }
    seen[part] = label;
    const end = matches[index + 1]?.index;
    const text = line.slice(match.index + match[0].length, end);
    // "Who: Sales, Next: Step 3."
    parts[part] = end ? text.replace(/\s*[,;]\s*$/, '') : text;
  }
  return { parts, head: line.slice(0, matches[0]?.index).trim() };
}

// One numbered line as { step }, or { problem } in words.
function stepFromPoint(point) {
  const match = point.match(STEP_FORM);
  if (!match) {
    return { problem: `This is not a step in the right form: ${quote(point)}` };
  }
  const [, number, nameText, rest = ''] = match;
  const place = `Step ${number}`;
  const { problem, parts, head } = readLabels(rest);
  if (problem) return { problem: `${place}: ${problem}` };
  if (head) {
    return {
      problem: `${place} has text before "Who:" or another label: ${quote(rest)}`,
    };
  }
  const name = isNoName(nameText.replace(/\.$/, ''))
    ? ''
    : oneLine(plainPart(nameText));
  const texts = Object.fromEntries(
    Object.entries(parts).map(([part, text]) => [part, plainPart(text)]),
  );
  return { step: { ...texts, name, number: Number(number), place } };
}

const REASON_START = new RegExp(`^\\**${REASON_LABEL}\\**:\\**\\s*`, 'i');

function mapFromSection({ heading, paragraphs, points }) {
  const isReason = (text) => REASON_START.test(text);
  const [first = '', ...others] = paragraphs.filter(
    (text) => text.toLowerCase() !== NO_STEPS.toLowerCase(),
  );
  // Only the first line can be the reason. Any other text, such as a note under
  // the steps, is named and never put in a field.
  const stray = isReason(first) ? others[0] : first;
  const reason = isReason(first) ? first.replace(REASON_START, '') : '';
  const isEmpty = paragraphs.length === 0 && points.length === 0;
  const found = points.map(stepFromPoint);
  const steps = found.filter(({ step }) => step).map(({ step }) => step);
  const odd = steps.findIndex(({ number }, index) => number !== index + 1);
  const problem =
    (isEmpty ? 'There is nothing to import under this heading.' : undefined) ??
    (stray ? `This is not part of a map: ${quote(stray)}` : undefined) ??
    found.find((one) => one.problem)?.problem ??
    (odd === -1
      ? undefined
      : `The steps have to be numbered 1, 2, 3 and so on. Step ${steps[odd].number} is where step ${odd + 1} should be.`);
  return toFound({
    heading: toPlainText(heading),
    noQuestionReason: plainPart(reason),
    steps,
    problem,
  });
}

export function mapsFromText(text) {
  const { sections, leftOut } = readMarkdown(text, {
    pointForm: STEP_LINE,
    joinLines: false,
  });
  if (sections.length === 0) {
    return {
      problem:
        'No maps were found. Each one starts with a heading, such as "## Taking an order". Nothing was added.',
    };
  }
  return { found: sections.map(mapFromSection), leftOut };
}
