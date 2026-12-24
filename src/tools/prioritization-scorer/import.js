import { cutText } from '../../lib/cutText.js';
import {
  groupRows,
  lengthProblem,
  readMarkdown,
  readTable,
  rowProblem,
  toPlainText,
} from '../../lib/import.js';
import { HEAD_LABELS, LABELS } from './exports.js';
import {
  createRanking,
  CSV_COLUMNS,
  LIMITS,
  MUST_REASON_LIMIT,
  newOption,
  NO_NAME,
  OPTION_LIMIT,
  rankingStatus,
  REACH_UNIT_LIMIT,
  STATUS,
  TITLE_LIMIT,
  UNTITLED,
} from './logic.js';
import {
  isFilled,
  METHODS,
  PART_WORDS,
  readMethod,
  readScore,
} from './values.js';

// R15. Reads rankings from a CSV file or pasted text, for ImportPanel. Nothing
// is added here. One with any problem is left out as a whole.

export const REQUIRED = ['ranking', 'method', 'option'];

const quote = (text) =>
  `"${text.length > 60 ? `${cutText(text, 60)}...` : text}"`;
const oneLine = (text) => text.trim().replace(/\s*[\r\n]\s*/g, ' ');
const isNoName = (text) => text.trim().toLowerCase() === NO_NAME;

const badMethod = (where, text) =>
  `${where} has the method ${quote(text.trim())}. It can be RICE, WSJF or MoSCoW.`;

const partWords = (part) =>
  ({ name: 'The name', why: 'The reason' })[part] ?? `The ${PART_WORDS[part]}`;

const findTooLong = ({ title, reachUnit, mustReason, options }) =>
  lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
    { name: '"Reach counts"', text: reachUnit, limit: REACH_UNIT_LIMIT },
    {
      name: '"Why more than 60%"',
      text: mustReason,
      limit: MUST_REASON_LIMIT,
    },
    ...options.flatMap((option) =>
      Object.entries(LIMITS).map(([part, limit]) => ({
        name: `${partWords(part)} of ${option.name ? quote(option.name) : option.place}`,
        text: option[part],
        limit,
      })),
    ),
  ]);

// What ImportPanel shows for one ranking. options: the parts of each, and
// place, which says where one without a name is.
function toFound({ heading, problem, options, ...parts }) {
  const read = { ...parts, options, title: oneLine(heading) || UNTITLED };
  const { title } = read;
  const tooMany =
    options.length > OPTION_LIMIT
      ? `It has ${options.length} options. The most is ${OPTION_LIMIT}.`
      : null;
  const firstProblem = problem ?? tooMany ?? findTooLong(read);
  if (firstProblem) return { title, problem: firstProblem };
  const { method, reachUnit, mustReason } = read;
  const ranking = {
    ...createRanking('', '', method),
    title,
    reachUnit,
    mustReason,
    // addImported gives everything its real id.
    options: options.map((option, index) => {
      const given = { ...option, id: `option-${index}` };
      delete given.place;
      return newOption(given.id, given);
    }),
  };
  const status = rankingStatus(ranking);
  const count = `${options.length} ${options.length === 1 ? 'option' : 'options'}`;
  return {
    title,
    detail: `${METHODS[method].words}. ${count}.`,
    status,
    ready: status === STATUS.ready,
    value: ranking,
  };
}

// The scores of an option from their words, as { scores }, or { problem }.
// where: such as "Row 3".
function readScores(texts, where) {
  const scores = {};
  for (const [part, text] of Object.entries(texts)) {
    const { value, problem } = readScore(part, text);
    if (problem) return { problem: `${where}: ${problem}` };
    scores[part] = value;
  }
  return { scores };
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
    return { problem: 'There are no rankings in the file. Nothing was added.' };
  }
  return table;
}

const NUMBER = 'ranking number';
const SHARED = ['ranking', 'method', 'reach counts', 'why more than 60%'];
const PART_COLUMNS = Object.keys(PART_WORDS).map((part) => [
  part,
  part === 'work' ? 'moscow effort' : PART_WORDS[part],
]);

function rankingFromRows(group) {
  const get = (row, column) => row.values[column] ?? '';
  // A comma without quotes moves the cells after it, so this comes first.
  let problem = group.map(rowProblem).find(Boolean) ?? null;
  // An empty cell means the same as the rows of the ranking that have it.
  const shared = Object.fromEntries(
    SHARED.map((column) => {
      const filled = group.filter((row) => isFilled(get(row, column)));
      const [first] = filled;
      const same = (row) => {
        const text = get(row, column).trim();
        return column === 'method' ? (readMethod(text) ?? text) : text;
      };
      const other = filled.find((row) => same(row) !== same(first));
      if (other) {
        const link = isFilled(get(other, NUMBER)) ? NUMBER : 'title';
        problem ??= `Rows ${first.number} and ${other.number} have the same ${link}, but "${column}" is different.`;
      }
      return [column, first ? get(first, column) : ''];
    }),
  );
  const method = readMethod(shared.method);
  if (!method) {
    const row = group.find((one) => isFilled(get(one, 'method')));
    problem ??= badMethod(`Row ${row.number}`, shared.method);
  }
  const options = [];
  for (const row of group) {
    const name = get(row, 'option');
    const why = get(row, 'why');
    const texts = Object.fromEntries(
      PART_COLUMNS.map(([part, column]) => [part, get(row, column)]),
    );
    // How a ranking without options is saved.
    if (![name, why, ...Object.values(texts)].some(isFilled)) continue;
    const where = `Row ${row.number}`;
    const { scores, problem: badScore } = readScores(texts, where);
    problem ??= badScore;
    options.push({
      name: isNoName(name) ? '' : name,
      why,
      ...scores,
      place: `row ${row.number}`,
    });
  }
  return toFound({
    heading: shared.ranking,
    method,
    reachUnit: shared['reach counts'],
    mustReason: shared['why more than 60%'],
    options,
    problem,
  });
}

export function rankingsFromCsv(text) {
  const { rows, unused, unnamed, problem } = readRows(text);
  if (problem) return { problem };
  const groups = groupRows(rows, {
    numberColumn: NUMBER,
    sharedColumns: ['ranking'],
  });
  return { found: groups.map(rankingFromRows), unused, unnamed };
}

// "Copy as Markdown" ends a text with a period of its own. A period that was
// typed has a mark, and "..." is never one of ours.
const withoutPeriod = (text) =>
  text.trim().replace(/(?<!\\)((?:\\\\)*\\[\\.])\.$|(?<![\\.])\.$/, '$1');
const plainPart = (text) => toPlainText(withoutPeriod(text));

// "**Dark mode.** Reach: 1200.", also with a colon or without a period.
const OPTION_FORM = /^\*\*(.+?)(?:[.:]\*\*|\*\*[.:]?)(?:\s+(.*))?$/;

// The parts of a line after their labels, as { parts }, with the text before the
// first label as head, or { problem }. labels: { [part]: label }. A label that
// was typed has a mark before its colon, so it does not match.
function readLabels(line, labels) {
  const form = new RegExp(
    `(?:^|\\s)\\**(${Object.values(labels).join('|')})\\**:\\**`,
    'gi',
  );
  const matches = [...line.matchAll(form)].filter(
    ({ index, 1: label }) =>
      // In other letters it only counts at the start of a sentence, because it
      // is more likely to be text.
      Object.values(labels).includes(label) ||
      /(^|[.!?])$/.test(line.slice(0, index).trim()),
  );
  const parts = Object.fromEntries(
    Object.keys(labels).map((part) => [part, '']),
  );
  const seen = new Set();
  for (const [index, match] of matches.entries()) {
    const [part, label] = Object.entries(labels).find(
      ([, words]) => words.toLowerCase() === match[1].toLowerCase(),
    );
    if (seen.has(part)) {
      return {
        problem: `"${label}:" is there more than once. Put a backslash before the colon of one that is part of the text: ${quote(line)}`,
      };
    }
    seen.add(part);
    parts[part] = line.slice(
      match.index + match[0].length,
      matches[index + 1]?.index,
    );
  }
  return { parts, head: line.slice(0, matches[0]?.index).trim() };
}

const ALL_LABELS = [...new Set(Object.values(LABELS))];

// One line as { option }, or { problem } in words.
function optionFromPoint(point, method) {
  const match = point.match(OPTION_FORM);
  if (!match) {
    return {
      problem: `This is not an option in the right form: ${quote(point)}`,
    };
  }
  const [, nameText, rest = ''] = match;
  const name = isNoName(nameText.replace(/\.$/, ''))
    ? ''
    : oneLine(plainPart(nameText));
  const where = name ? `The option ${quote(name)}` : 'An option without a name';
  const { why: whyLabel, ...others } = LABELS;
  const labels = Object.fromEntries([
    ...METHODS[method].parts.map((part) => [part, others[part]]),
    ['why', whyLabel],
  ]);
  const { problem, parts, head } = readLabels(rest, labels);
  if (problem) return { problem };
  const { why, ...texts } = parts;
  // A score of another method would end up inside one of this method.
  const stray = [head, ...Object.values(texts)]
    .join(' ')
    .match(new RegExp(`(?:^|\\s)\\**(${ALL_LABELS.join('|')})\\**:`, 'i'));
  if (stray) {
    return {
      problem: `${where} has "${stray[1]}:", which is not a score of ${METHODS[method].words}: ${quote(rest)}`,
    };
  }
  if (head) {
    return { problem: `${where} has text before its scores: ${quote(rest)}` };
  }
  const { scores, problem: badScore } = readScores(
    Object.fromEntries(
      Object.entries(texts).map(([part, text]) => [part, plainPart(text)]),
    ),
    where,
  );
  if (badScore) return { problem: badScore };
  return { option: { name, ...scores, why: plainPart(why) } };
}

const HEAD_START = new RegExp(
  `^\\**(${Object.values(HEAD_LABELS).join('|')})\\**:`,
  'i',
);

function rankingFromSection({ heading, paragraphs, points }) {
  const {
    problem,
    parts = {},
    head,
  } = readLabels(paragraphs.join(' '), HEAD_LABELS);
  const methodText = plainPart(parts.method ?? '');
  const method = readMethod(methodText);
  // Text after the first line, such as a note under the options, would end up
  // in the last label.
  const stray =
    head || paragraphs.slice(1).find((text) => !HEAD_START.test(text));
  const isEmpty = paragraphs.length === 0 && points.length === 0;
  const badHead =
    problem ??
    (isEmpty ? 'There is nothing under this heading.' : undefined) ??
    (stray ? `This is not part of a ranking: ${quote(stray)}` : undefined) ??
    (method ? undefined : badMethod('It', methodText));
  const found = badHead
    ? []
    : points.map((point) => optionFromPoint(point, method));
  return toFound({
    heading: toPlainText(heading),
    method,
    reachUnit: plainPart(parts.reachUnit ?? ''),
    mustReason: plainPart(parts.mustReason ?? ''),
    options: found
      .filter(({ option }) => option)
      .map(({ option }) => ({
        ...newOption(''),
        ...option,
        place: 'an option without a name',
      })),
    problem: badHead ?? found.find((one) => one.problem)?.problem,
  });
}

// The order is worked out from the scores, so it is not read. Any other table
// stands apart, so that it is named and not taken for an option.
function withoutOrder(text) {
  let isOrder = false;
  let wasTable = false;
  const lines = [];
  for (const line of text.split(/\r\n?|\n/)) {
    const isTable = /^\s*\|/.test(line);
    if (isTable && !wasTable) {
      isOrder = /^\s*\|\s*\**(rank|group)\**\s*\|\s*\**option\**\s*\|/i.test(
        line,
      );
      lines.push('');
    }
    if (!isTable || !isOrder) lines.push(line);
    wasTable = isTable;
  }
  return lines.join('\n');
}

export function rankingsFromText(text) {
  const { sections, leftOut } = readMarkdown(withoutOrder(text));
  if (sections.length === 0) {
    return {
      problem:
        'No rankings were found. Each one starts with a heading, such as "## Ideas for spring". Nothing was added.',
    };
  }
  return { found: sections.map(rankingFromSection), leftOut };
}
