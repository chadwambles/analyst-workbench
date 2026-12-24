import { cutText } from '../../lib/cutText.js';
import {
  lengthProblem,
  readMarkdown,
  readTable,
  rowProblem,
  toPlainText,
} from '../../lib/import.js';
import { CHANGE_LABEL, DIVIDED_BY, LABELS } from './exports.js';
import {
  cardStatus,
  createCard,
  CSV_COLUMNS,
  LIMITS,
  PART_COLUMNS,
  PARTS,
  STATUS,
  TITLE_LIMIT,
  UNTITLED,
} from './logic.js';
import { CHOICES, choiceWords, readChoice, withoutPercent } from './values.js';

// R11. Reads cards from a CSV file or pasted text, for ImportPanel. Nothing is
// added here. One with any problem is left out as a whole.

export const REQUIRED = ['measure'];

const quote = (text) =>
  `"${text.length > 60 ? `${cutText(text, 60)}...` : text}"`;
const oneLine = (text) => text.trim().replace(/\s*[\r\n]+\s*/g, ' ');

const NAMED = {
  kind: 'a kind of measure',
  every: 'something to have one number for each of',
  better: 'a way to be better',
};

// Which words a choice can be, for a message.
function choiceList(part) {
  const words = Object.values(CHOICES[part]).map((one) => `"${one.words}"`);
  return `It can be ${words.slice(0, -1).join(', ')} or ${words.at(-1)}.`;
}

// What ImportPanel shows for one card. texts: { [part]: text }. where: such as
// "Row 3: ", in front of a problem.
function toFound({ heading, texts, problem, where = '' }) {
  const title = oneLine(heading) || UNTITLED;
  const parts = {};
  let firstProblem = problem;
  for (const part of PARTS) {
    const text = oneLine(texts[part] ?? '');
    parts[part] = part in CHOICES ? readChoice(part, text) : text;
    if (parts[part] === null) {
      firstProblem ??= `${where}${quote(text)} is not ${NAMED[part]}. ${choiceList(part)}`;
    }
  }
  for (const part of ['baseline', 'target']) {
    parts[part] = withoutPercent(parts.kind, parts[part]);
  }
  firstProblem ??= lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
    ...Object.entries(LIMITS).map(([part, limit]) => ({
      name: `"${LABELS[part]}"`,
      text: parts[part],
      limit,
    })),
  ]);
  if (firstProblem) return { title, problem: firstProblem };

  // addImported gives it its real id.
  const card = { ...createCard('', ''), title, ...parts };
  const status = cardStatus(card);
  return {
    title,
    detail: card.kind ? `${choiceWords('kind', card.kind)}.` : 'No kind yet.',
    status,
    ready: status === STATUS.ready,
    value: card,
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
    return { problem: 'There are no cards in the file. Nothing was added.' };
  }
  return table;
}

export function cardsFromCsv(text) {
  const { rows, unused, unnamed, problem } = readRows(text);
  if (problem) return { problem };
  const found = rows.map((row) =>
    toFound({
      heading: row.values.measure,
      texts: Object.fromEntries(
        PARTS.map((part) => [part, row.values[PART_COLUMNS[part]]]),
      ),
      problem: rowProblem(row),
      where: `Row ${row.number}: `,
    }),
  );
  return { found, unused, unnamed };
}

// Each label, with the part it is for. The change is worked out, so it is not
// read.
const PART_OF = new Map([
  ...PARTS.map((part) => [LABELS[part].toLowerCase(), part]),
  [DIVIDED_BY.toLowerCase(), 'outOf'],
  [CHANGE_LABEL.toLowerCase(), 'change'],
]);
// "**Owner:** Shop manager", also with the colon outside or without stars.
const LINE = new RegExp(
  `^\\*{0,2}(${[...PART_OF.keys()].join('|')})\\*{0,2}:\\*{0,2}(?:\\s+(.*))?$`,
  'i',
);

function cardFromSection({ heading, paragraphs, points }) {
  const texts = {};
  let problem = null;
  for (const line of [...points, ...paragraphs]) {
    const match = line.match(LINE);
    if (!match) {
      problem ??= `This is not part of a card: ${quote(line)}`;
      continue;
    }
    const [, label, text = ''] = match;
    const part = PART_OF.get(label.toLowerCase());
    if (part in texts) {
      problem ??=
        part === 'outOf'
          ? `"${LABELS.outOf}" and "${DIVIDED_BY}" are the same part, and it is there more than once.`
          : `"${LABELS[part] ?? CHANGE_LABEL}" is there more than once.`;
    }
    texts[part] = toPlainText(text);
  }
  return toFound({ heading: toPlainText(heading), texts, problem });
}

export function cardsFromText(text) {
  // Each line stands alone, so a note is never added to the part above it.
  const { sections, leftOut } = readMarkdown(text, { joinLines: false });
  if (sections.length === 0) {
    return {
      problem:
        'No cards were found. Each one starts with a heading, such as "## On-time delivery". Nothing was added.',
    };
  }
  return { found: sections.map(cardFromSection), leftOut };
}
