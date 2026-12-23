import {
  groupRows,
  lengthProblem,
  readMarkdown,
  readTable,
  toPlainText,
} from '../../lib/import.js';
import {
  countLabels,
  CSV_COLUMNS,
  importedMatrix,
  KINDS,
  LABELS,
  LIMITS,
  matrixStatus,
  NO_TEXT,
  STATUS,
  readLinks,
  TITLE_LIMIT,
  UNTITLED,
} from './logic.js';

// R12. Reads matrices from a CSV file or pasted text, for ImportPanel. Nothing
// is added here. One with any problem is left out as a whole.

export const REQUIRED = ['matrix', 'kind', 'text'];

const kindFrom = (text) => {
  const wanted = text.trim().toLowerCase();
  return Object.keys(KINDS).find((kind) => kind === wanted);
};

const quote = (text) =>
  `"${text.length > 60 ? `${text.slice(0, 60)}...` : text}"`;

const oneLine = (text) => text.trim().replace(/\s+/g, ' ');

const findTooLong = (title, rows) =>
  lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
    ...rows.flatMap(({ kind, reference, text, extra, place }) => {
      const where = reference ? `of ${reference}` : place;
      const part = KINDS[kind].extra;
      return [
        {
          name: `The reference ${quote(reference)}`,
          text: reference,
          limit: LIMITS.reference,
        },
        { name: `The text ${where}`, text, limit: LIMITS.text },
        {
          name: `The ${part === 'links' ? 'list of links' : '"left out because" text'} ${where}`,
          text: extra,
          limit: LIMITS[part],
        },
      ];
    }),
  ]);

function findBadReference(rows) {
  const used = new Set();
  for (const { reference } of rows) {
    if (/[,;]/.test(reference)) {
      return `The reference ${quote(reference)} has a comma or semicolon in it.`;
    }
    const key = reference.toLowerCase();
    if (key && used.has(key)) return `${reference} is used twice.`;
    used.add(key);
  }
  return null;
}

// What ImportPanel shows for one matrix. rows: [{ kind, reference, text,
// extra, place }]. extra is its links or the reason it is left out. place says
// where a row without a reference is.
function toFound(heading, rows, problem) {
  const title = oneLine(heading) || UNTITLED;
  const firstProblem =
    problem ?? findBadReference(rows) ?? findTooLong(title, rows);
  if (firstProblem) return { title, problem: firstProblem };
  const matrix = importedMatrix(title, rows);
  const status = matrixStatus(matrix);
  const counts = countLabels(matrix)
    .slice(0, 3)
    .map(({ count, words }) => `${count} ${words}`);
  return {
    title: matrix.title,
    detail: `${counts.join(', ')}.`,
    status,
    ready: status === STATUS.ready,
    value: matrix,
  };
}

// The rows of a CSV file as { rows, unused }, or { problem } in words.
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
    return { problem: 'There are no matrices in the file. Nothing was added.' };
  }
  return { rows: table.rows, unused: table.unused };
}

const NUMBER = 'matrix number';

function matrixFromRows(group) {
  const [first] = group;
  const get = (row, column) => row.values[column] ?? '';
  const rows = [];
  let problem = null;
  for (const row of group) {
    if (get(row, 'matrix') !== get(first, 'matrix')) {
      problem ??= `Rows ${first.number} and ${row.number} have the same matrix number, but "matrix" is different.`;
    }
    if (row.isTooLong) {
      problem ??= `Row ${row.number} has text after its last column. Put quotes around a text with a comma in it.`;
    }
    const kindText = get(row, 'kind').trim();
    const [reference, text, links, leftOut] = [
      'reference',
      'text',
      'links to',
      'left out because',
    ].map((column) => get(row, column));
    const isEmpty = [kindText, reference, text, links, leftOut].every(
      (cell) => cell.trim() === '',
    );
    if (isEmpty) continue; // How a matrix without rows is saved.
    const kind = kindFrom(kindText);
    if (!kind) {
      problem ??= kindText
        ? `Row ${row.number} has the kind ${quote(kindText)}. It can be "requirement", "story" or "test".`
        : `Row ${row.number} has no kind.`;
      continue;
    }
    const isRequirement = kind === 'requirement';
    if (isRequirement && links.trim() !== '') {
      problem ??= `Row ${row.number} is a requirement with links. Only stories and tests have them.`;
    }
    if (!isRequirement && leftOut.trim() !== '') {
      problem ??= `Row ${row.number} is a ${kind} with a reason in "left out because". Only requirements have one.`;
    }
    rows.push({
      kind,
      // Other spaces stay as they are, because links have them too.
      reference: reference.trim().replace(/\s*\n\s*/g, ' '),
      text,
      extra: isRequirement ? leftOut : links,
      place: `in row ${row.number}`,
    });
  }
  return toFound(get(first, 'matrix'), rows, problem);
}

export function matricesFromCsv(text) {
  const { rows, unused, problem } = readRows(text);
  if (problem) return { problem };
  const groups = groupRows(rows, {
    numberColumn: NUMBER,
    sharedColumns: ['matrix'],
  });
  return { found: groups.map(matrixFromRows), unused };
}

// "**Story S1.** text", and the ways an agent may write it.
const BOLD_FORM =
  /^\*\*(Requirement|Story|Test)(?:\s+(.+?))?(?:[.:]\*\*|\*\*[.:]?)\s*(.*)$/i;
const PLAIN_FORM = /^(Requirement|Story|Test)\s+(\S+?)[.:](?:\s+(.*))?$/i;

// A label that was typed has a mark before its colon, so it does not match.
const LABEL_FORM = new RegExp(
  `(?:^|\\s)\\**(${Object.values(LABELS).join('|')})\\**:\\**`,
  'gi',
);

// "Copy as Markdown" ends a text with a period of its own. A period that was
// typed has a mark, and "..." is never one of ours.
const withoutPeriod = (text) =>
  text.trim().replace(/(?<!\\)((?:\\\\)*\\[\\.])\.$|(?<![\\.])\.$/, '$1');

const partFrom = (text) => toPlainText(withoutPeriod(text));

const notInForm = (point) => ({
  problem: `This is not a requirement, story or test in the right form: ${quote(point)}`,
});

// Links are copied with a space after each comma, which can make a long list
// too long.
const shorten = (links) =>
  links.length > LIMITS.links ? readLinks(links).join(',') : links;

// One line as { row }, or { problem } in words.
function rowFromPoint(point) {
  const match = point.match(BOLD_FORM) ?? point.match(PLAIN_FORM);
  if (!match) return notInForm(point);
  const [, kindText, reference = '', rest = ''] = match;
  const kind = kindFrom(kindText);
  const own = LABELS[kind];
  const found = [...rest.matchAll(LABEL_FORM)];
  // In other letters it only counts at the start of a sentence, because
  // "search for: a book" is more likely to be text.
  const labels = found.filter(
    ({ index, 1: label }) =>
      label === own ||
      (label.toLowerCase() === own.toLowerCase() &&
        /(^|[.!?])$/.test(rest.slice(0, index).trim())),
  );
  const other = found.find(
    ([, label]) => label !== own && Object.values(LABELS).includes(label),
  );
  if (labels.length > 1) {
    return {
      problem: `"${own}:" is there more than once. Put a backslash before the colon of one that is part of the text: ${quote(point)}`,
    };
  }
  if (other) {
    return {
      problem: `"${other[1]}:" can't be used for a ${kind}: ${quote(point)}`,
    };
  }
  const [last] = labels;
  const text = rest.slice(0, last?.index).trim();
  const extra = last ? rest.slice(last.index + last[0].length) : '';
  // A name and text that are bold together have no clear end.
  if (text === '' && /[.:]\s/.test(reference)) return notInForm(point);
  const isNoText = text.replace(/\.$/, '').toLowerCase() === NO_TEXT;
  return {
    row: {
      kind,
      reference: oneLine(toPlainText(reference)),
      text: isNoText ? '' : partFrom(text),
      extra:
        kind === 'requirement' ? partFrom(extra) : shorten(partFrom(extra)),
      place: `of a ${kind} without a reference`,
    },
  };
}

function matrixFromSection({ heading, paragraphs, points }) {
  const found = points.map(rowFromPoint);
  const problem = found.find((one) => one.problem)?.problem;
  const stray = paragraphs[0]
    ? `This is not part of a matrix: ${quote(paragraphs[0])}`
    : undefined;
  return toFound(
    toPlainText(heading),
    found.flatMap(({ row }) => row ?? []),
    problem ?? stray,
  );
}

export function matricesFromText(text) {
  // The table is worked out from the rows, so it is not read.
  const lines = text.split(/\r\n?|\n/).filter((line) => !/^\s*\|/.test(line));
  const { sections, leftOut } = readMarkdown(lines.join('\n'));
  if (sections.length === 0) {
    return {
      problem:
        'No matrices were found. Each one starts with a heading, such as "## Gym booking app". Nothing was added.',
    };
  }
  return { found: sections.map(matrixFromSection), leftOut };
}
