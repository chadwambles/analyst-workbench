import { cutText } from '../../lib/cutText.js';
import {
  groupRows,
  lengthProblem,
  readMarkdown,
  readTable,
  rowProblem,
  toPlainText,
} from '../../lib/import.js';
import {
  countCases,
  CSV_COLUMNS,
  importedSet,
  KINDS,
  LIMITS,
  RULE_LIMIT,
  setStatus,
  STATUS,
  TITLE_LIMIT,
} from './logic.js';

// R10. Reads test sets from a CSV file or pasted text, for ImportPanel.
// Nothing is added here. One with any problem is left out as a whole.

export const REQUIRED = ['test set', 'kind'];

// The parts of a case, with their CSV column and their label in Markdown.
const PARTS = [
  { part: 'setup', column: 'set up', label: 'Set up' },
  { part: 'steps', column: 'steps', label: 'Steps' },
  { part: 'data', column: 'test data', label: 'Test data' },
  { part: 'expected', column: 'expected result', label: 'Expected' },
];

const kindFrom = (text) => {
  const wanted = text.trim().toLowerCase();
  return Object.keys(KINDS).find((kind) => kind === wanted);
};

const quote = (text) =>
  `"${text.length > 60 ? `${cutText(text, 60)}...` : text}"`;

const findTooLong = ({ title, rule, cases }) =>
  lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
    { name: 'The rule', text: rule, limit: RULE_LIMIT },
    ...cases.flatMap((item, index) =>
      PARTS.map(({ part, column }) => ({
        name: `The ${column} in case ${index + 1}`,
        text: item[part],
        limit: LIMITS[part],
      })),
    ),
  ]);

// What ImportPanel shows for one test set.
function toFound(parts, problem) {
  const set = importedSet(parts);
  const trouble = problem ?? findTooLong(parts);
  if (trouble) return { title: set.title, problem: trouble };
  const status = setStatus(set);
  const { total, unfinished } = countCases(set);
  return {
    title: set.title,
    detail:
      `${total} ${total === 1 ? 'case' : 'cases'}` +
      `${unfinished > 0 ? `, ${unfinished} not finished` : ''}.`,
    status,
    ready: status === STATUS.ready,
    value: set,
  };
}

// The rows of a CSV file as { rows, unused, unnamed }, or { problem } in words.
export function readRows(text) {
  const table = readTable(text, {
    columns: CSV_COLUMNS.map(({ label }) => label),
    required: REQUIRED,
  });
  if (table.status === 'missing') {
    const names = table.missing.map((name) => `"${name}"`).join(' or ');
    return { problem: `The file has no ${names} column. Nothing was added.` };
  }
  if (table.rows.length === 0) {
    return {
      problem: 'There are no test sets in the file. Nothing was added.',
    };
  }
  const { rows, unused, unnamed } = table;
  return { rows, unused, unnamed };
}

const NUMBER = 'set number';
const SHARED = ['test set', 'rule'];

function setFromRows(rows) {
  const [first] = rows;
  const get = (row, column) => row.values[column] ?? '';
  const cases = [];
  let problem = null;
  for (const row of rows) {
    const other = SHARED.find((name) => get(row, name) !== get(first, name));
    if (other) {
      problem ??= `Rows ${first.number} and ${row.number} have the same set number, but "${other}" is different.`;
    }
    problem ??= rowProblem(row);
    const cells = Object.fromEntries(
      PARTS.map(({ part, column }) => [part, get(row, column)]),
    );
    const kindText = get(row, 'kind').trim();
    const isEmpty = [kindText, ...Object.values(cells)].every(
      (text) => text.trim() === '',
    );
    if (isEmpty) continue; // How a set without cases is saved.
    const kind = kindFrom(kindText);
    if (!kind) {
      problem ??= kindText
        ? `Row ${row.number} has the kind ${quote(kindText)}. It can be "positive", "negative" or "boundary".`
        : `Row ${row.number} has no kind.`;
    }
    cases.push({ kind, ...cells });
  }
  const title = get(first, 'test set').trim();
  return toFound({ title, rule: get(first, 'rule'), cases }, problem);
}

export function setsFromCsv(text) {
  const { rows, unused, unnamed, problem } = readRows(text);
  if (problem) return { problem };
  const groups = groupRows(rows, {
    numberColumn: NUMBER,
    sharedColumns: SHARED,
  });
  return { found: groups.map(setFromRows), unused, unnamed };
}

const RULE_FORM = /^\**Rule:\**\s*(.*)$/i;
const RULE_PROMPT = '(what are you testing?)';
const CASE_FORM = /^\**(Positive|Negative|Boundary)[.:]?\**[.:]?\s+(.*)$/i;
// A label that was typed has a mark before its colon, so it does not match.
const LABEL_FORM = new RegExp(
  `(?:^|\\s)\\**(${PARTS.map(({ label }) => label).join('|')})\\**:\\**`,
  'gi',
);

// "Copy as Markdown" ends each part with a period of its own. A period that
// was typed has a mark, and "..." is never one of ours.
const withoutPeriod = (text) =>
  text.trim().replace(/(?<!\\)((?:\\\\)*\\[\\.])\.$|(?<![\\.])\.$/, '$1');

// Test data is optional, so one that was missed must not end up in the steps.
const MISSED_DATA = /\btest data\**:/i;

// The parts of a case, or null when the labels are not all there, in order.
function partsFrom(text) {
  const labels = [...text.matchAll(LABEL_FORM)];
  if (labels[0]?.index !== 0) return null;
  const names = labels.map(([, label]) => label.toLowerCase());
  const wanted = PARTS.filter(
    ({ part, label }) => part !== 'data' || names.includes(label.toLowerCase()),
  );
  const inOrder =
    names.length === wanted.length &&
    wanted.every(({ label }, index) => label.toLowerCase() === names[index]);
  if (!inOrder) return null;
  const found = { setup: '', steps: '', data: '', expected: '' };
  let missed = false;
  wanted.forEach(({ part }, index) => {
    const start = labels[index].index + labels[index][0].length;
    const words = text.slice(start, labels[index + 1]?.index);
    missed ||= MISSED_DATA.test(words);
    found[part] = toPlainText(withoutPeriod(words));
  });
  return missed ? null : found;
}

function setFromSection({ heading, paragraphs, points }) {
  const title = toPlainText(heading);
  const [, ruleText] = paragraphs[0]?.match(RULE_FORM) ?? [];
  if (ruleText === undefined) {
    return toFound(
      { title, rule: '', cases: [] },
      'It needs a line like "Rule: Members can borrow 1 to 5 books".',
    );
  }
  const isPrompt = ruleText.trim().toLowerCase() === RULE_PROMPT;
  const rule = isPrompt ? '' : toPlainText(ruleText);

  let problem = null;
  if (paragraphs.length > 1) {
    problem = `This is not part of a test set: ${quote(paragraphs[1])}`;
  }
  const cases = [];
  for (const point of points) {
    const [, label = '', rest = ''] = point.match(CASE_FORM) ?? [];
    const parts = partsFrom(rest);
    if (parts) cases.push({ kind: kindFrom(label), ...parts });
    else problem ??= `This is not a case in the right form: ${quote(point)}`;
  }
  return toFound({ title, rule, cases }, problem);
}

export function setsFromText(text) {
  const { sections, leftOut } = readMarkdown(text);
  if (sections.length === 0) {
    return {
      problem:
        'No test sets were found. Each one starts with a heading, such as "## Borrowing limit". Nothing was added.',
    };
  }
  return { found: sections.map(setFromSection), leftOut };
}
