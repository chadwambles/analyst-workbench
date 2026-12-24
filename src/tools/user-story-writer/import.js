import { cutText } from '../../lib/cutText.js';
import { KINDS } from './kinds.js';
import {
  groupRows,
  lengthProblem,
  readMarkdown,
  readTable,
  rowProblem,
  toPlainText,
} from '../../lib/import.js';
import {
  CHECK_LIMIT,
  countChecks,
  CSV_COLUMNS,
  importedStory,
  PARTS,
  STATUS,
  storyStatus,
  TITLE_LIMIT,
} from './logic.js';

// R9. Reads stories from a CSV file or pasted text, for ImportPanel. Nothing
// is added here. A story with any problem is left out as a whole.

const CELLS = ['given', 'when', 'then'];
const SENTENCE = Object.keys(PARTS);

const kindFrom = (text) => {
  const wanted = text.trim().replace(/[.:]$/, '').toLowerCase();
  return Object.keys(KINDS).find(
    (kind) => kind === wanted || KINDS[kind].toLowerCase() === wanted,
  );
};

const quote = (text) =>
  `"${text.length > 60 ? `${cutText(text, 60)}...` : text}"`;

const capital = (text) => text[0].toUpperCase() + text.slice(1);

function findTooLong({ title, checks, ...story }) {
  return lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
    ...SENTENCE.map((part) => ({
      name: `"${capital(part)}"`,
      text: story[part],
      limit: PARTS[part].limit,
    })),
    ...checks.flatMap((check, index) =>
      CELLS.map((cell) => ({
        name: `"${capital(cell)}" in check ${index + 1}`,
        text: check[cell],
        limit: CHECK_LIMIT,
      })),
    ),
  ]);
}

// What ImportPanel shows for one story.
function toFound(parts, problem) {
  const story = importedStory(parts);
  const trouble = problem ?? findTooLong(parts);
  if (trouble) return { title: story.title, problem: trouble };
  const status = storyStatus(story);
  const total = story.checks.length;
  const complete = countChecks(story).total;
  const unfinished = total - complete;
  return {
    title: story.title,
    detail:
      `${total} ${total === 1 ? 'check' : 'checks'}` +
      `${unfinished > 0 ? `, ${unfinished} not finished` : ''}.`,
    status,
    ready: status === STATUS.ready,
    value: story,
  };
}

const NUMBER = 'story number';
const SHARED = ['story', ...SENTENCE];

function storyFromRows(rows) {
  const [first] = rows;
  const get = (row, column) => row.values[column] ?? '';
  const parts = { title: get(first, 'story').trim(), checks: [] };
  for (const part of SENTENCE) parts[part] = get(first, part);

  let problem = null;
  for (const row of rows) {
    const other = SHARED.find((name) => get(row, name) !== get(first, name));
    if (other) {
      problem ??= `Rows ${first.number} and ${row.number} have the same story number, but "${other}" is different.`;
    }
    problem ??= rowProblem(row);
    const cells = Object.fromEntries(
      CELLS.map((name) => [name, get(row, name)]),
    );
    const kindText = get(row, 'kind');
    const isEmpty = [kindText, ...Object.values(cells)].every(
      (text) => text.trim() === '',
    );
    if (isEmpty) continue; // How a story without checks is saved.
    const kind = kindFrom(kindText);
    if (!kind) {
      problem ??= kindText.trim()
        ? `Row ${row.number} has the kind ${quote(kindText.trim())}. It can be "allow", "refuse" or "edge".`
        : `Row ${row.number} has no kind.`;
    }
    parts.checks.push({ kind, ...cells });
  }
  return toFound(parts, problem);
}

export function storiesFromCsv(text) {
  const table = readTable(text, {
    columns: CSV_COLUMNS.map(({ label }) => label),
    required: ['story', 'kind'],
  });
  if (table.status === 'missing') {
    const names = table.missing.map((name) => `"${name}"`).join(' or ');
    return {
      problem: `The file has no ${names} column. Nothing was added.`,
    };
  }
  if (table.rows.length === 0) {
    return { problem: 'There are no stories in the file. Nothing was added.' };
  }
  const groups = groupRows(table.rows, {
    numberColumn: NUMBER,
    sharedColumns: SHARED,
  });
  const { unused, unnamed } = table;
  return { found: groups.map(storyFromRows), unused, unnamed };
}

// The parts of a sentence, or null. A typed ", then" has a mark in front, so a
// comma with a mark is not the end of a part. Text from somewhere else can have a
// backslash there without meaning that, so the second form takes any comma.
const splitBy = (start, middle, end) => {
  const forms = [String.raw`(.*?(?<!\\)(?:\\\\)*)`, '(.*?)'].map(
    (part) =>
      new RegExp(`^${start} ${part}, ${middle} ${part}, ${end} (.*)$`, 'i'),
  );
  return (text) => {
    const [, ...parts] = text.match(forms[0]) ?? text.match(forms[1]) ?? [];
    return parts.length > 0 ? parts : null;
  };
};
const sentenceParts = splitBy('As an?', 'I want', 'so that');
const checkParts = splitBy('Given', 'when', 'then');
const CHECK_FORM = /^\**(It allows|It refuses|Edge case)[.:]?\**[.:]?\s+(.*)$/i;

// "Copy as Markdown" ends each line with a period of its own. The one after a
// number, such as "1\.", has a mark, which goes with it.
const withoutPeriod = (text) =>
  text.replace(/(?<!\\)((?:\\\\)*)\\\.$|(?<=[^.])\.$/, '$1');

function partFrom(text, part) {
  const isPrompt = text.toLowerCase() === `(${PARTS[part].prompt})`;
  return isPrompt ? '' : toPlainText(text);
}

function storyFromSection({ heading, paragraphs, points }) {
  const parts = { title: toPlainText(heading), checks: [] };
  for (const part of SENTENCE) parts[part] = '';

  const sentence = sentenceParts(withoutPeriod(paragraphs[0] ?? ''));
  if (!sentence) {
    return toFound(
      parts,
      'It needs a sentence like "As a ..., I want ..., so that ..."',
    );
  }
  SENTENCE.forEach((part, index) => {
    parts[part] = partFrom(sentence[index], part);
  });

  let problem = null;
  if (paragraphs.length > 1) {
    problem = `This is not part of a story: ${quote(paragraphs[1])}`;
  }
  for (const point of points) {
    const [, label = '', rest = ''] = point.match(CHECK_FORM) ?? [];
    const cells = checkParts(withoutPeriod(rest));
    if (!cells) {
      problem ??= `This is not a check in the right form: ${quote(point)}`;
      continue;
    }
    const [given, when, then] = cells.map(toPlainText);
    parts.checks.push({ kind: kindFrom(label), given, when, then });
  }
  return toFound(parts, problem);
}

export function storiesFromText(text) {
  const { sections, leftOut } = readMarkdown(text);
  if (sections.length === 0) {
    return {
      problem:
        'No stories were found. Each one starts with a heading, such as "## Renew a library book". Nothing was added.',
    };
  }
  return { found: sections.map(storyFromSection), leftOut };
}
