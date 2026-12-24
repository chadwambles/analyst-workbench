import { cutText } from '../../lib/cutText.js';
import {
  groupRows,
  lengthProblem,
  readMarkdown,
  readTable,
  rowProblem,
  toPlainText,
} from '../../lib/import.js';
import { readChoice } from './choices.js';
import { FACT_PARTS, NO_FACTS, SHARED, toLabel } from './exports.js';
import {
  createReadout,
  CSV_COLUMNS,
  FACT_LIMIT,
  FACT_LIMITS,
  isNoWords,
  LIMITS,
  newFact,
  PART_NAMES,
  readoutStatus,
  STATUS,
  TITLE_LIMIT,
  UNTITLED,
} from './logic.js';
import { isFilled } from './versions.js';

// R14. Reads readouts from a CSV file or pasted text, for ImportPanel. Nothing is
// added here. One with any problem is left out as a whole.

export const REQUIRED = ['readout', 'fact'];

const quote = (text) =>
  `"${text.length > 60 ? `${cutText(text, 60)}...` : text}"`;
const oneLine = (text) => text.trim().replace(/\s*[\r\n]+\s*/g, ' ');
const mapValues = (object, change) =>
  Object.fromEntries(
    Object.entries(object).map(([key, value]) => [key, change(value, key)]),
  );

const findTooLong = (title, shared, facts) =>
  lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
    ...Object.entries(LIMITS).map(([part, limit]) => ({
      name: `"${toLabel(SHARED[part])}"`,
      text: shared[part],
      limit,
    })),
    ...facts.flatMap((fact) =>
      Object.entries(FACT_LIMITS).map(([part, limit]) => ({
        name: `${fact.place}: ${PART_NAMES[part]}`,
        text: fact[part],
        limit,
      })),
    ),
  ]);

// What ImportPanel shows for one readout. shared: the parts in SHARED, in words.
// facts: { text, kind, goesTo, sponsor, team, place }, in words. place says where
// a fact is, such as "Row 3".
function toFound({ heading, problem, shared, facts }) {
  const title = oneLine(heading) || UNTITLED;
  const sayNo = (words) => ({ title, problem: words });
  if (problem) return sayNo(problem);
  if (facts.length > FACT_LIMIT) {
    return sayNo(`It has ${facts.length} facts. The most is ${FACT_LIMIT}.`);
  }
  const parts = mapValues(shared, oneLine);
  const lines = facts.map((fact) => mapValues(fact, oneLine));
  const tooLong = findTooLong(title, parts, lines);
  if (tooLong) return sayNo(tooLong);

  const need = readChoice('need', parts.need);
  if (need.problem) {
    return sayNo(`"${toLabel(SHARED.need)}": ${need.problem}`);
  }
  const added = [];
  for (const [index, { place, ...fact }] of lines.entries()) {
    const kind = readChoice('kind', fact.kind);
    const goesTo = readChoice('goesTo', fact.goesTo);
    const wrong = kind.problem ?? goesTo.problem;
    if (wrong) return sayNo(`${place}: ${wrong}`);
    added.push(
      // addImported gives everything its real id.
      newFact(`fact-${index}`, {
        ...fact,
        kind: kind.value,
        goesTo: goesTo.value,
      }),
    );
  }
  const readout = {
    ...createReadout('', ''),
    ...parts,
    title,
    need: need.value,
    facts: added,
  };
  const status = readoutStatus(readout);
  return {
    title,
    detail: `${added.length} ${added.length === 1 ? 'fact' : 'facts'}.`,
    status,
    ready: status === STATUS.ready,
    value: readout,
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
    return { problem: 'There are no readouts in the file. Nothing was added.' };
  }
  return table;
}

const NUMBER = 'readout number';
const FACT_COLUMNS = { text: 'fact', ...FACT_PARTS };

function readoutFromRows(group) {
  const get = (row, column) => row.values[column] ?? '';
  // A comma without quotes moves the cells after it, so this comes first.
  let problem = group.map(rowProblem).find(Boolean) ?? null;
  // An empty cell means the same as the rows of the readout that have it.
  const readShared = (column) => {
    const filled = group.filter((row) => isFilled(get(row, column)));
    const [first] = filled;
    const other = filled.find(
      (row) => oneLine(get(row, column)) !== oneLine(get(first, column)),
    );
    if (other) {
      const link = isFilled(get(other, NUMBER)) ? NUMBER : 'title';
      problem ??= `Rows ${first.number} and ${other.number} have the same ${link}, but "${column}" is different.`;
    }
    return first ? get(first, column) : '';
  };
  const heading = readShared('readout');
  const shared = mapValues(SHARED, readShared);
  // A row without any of these is how a readout without facts is saved.
  const facts = group
    .filter((row) =>
      Object.values(FACT_COLUMNS).some((column) => isFilled(get(row, column))),
    )
    .map((row) => {
      const fact = mapValues(FACT_COLUMNS, (column) => get(row, column));
      return {
        ...fact,
        text: isNoWords(fact.text) ? '' : fact.text,
        place: `Row ${row.number}`,
      };
    });
  return toFound({ heading, shared, facts, problem });
}

export function readoutsFromCsv(text) {
  const { rows, unused, unnamed, problem } = readRows(text);
  if (problem) return { problem };
  // A space after a title does not make it another one.
  const trimmed = rows.map((row) => ({
    ...row,
    values: { ...row.values, readout: oneLine(row.values.readout ?? '') },
  }));
  const groups = groupRows(trimmed, {
    numberColumn: NUMBER,
    sharedColumns: ['readout'],
  });
  return { found: groups.map(readoutFromRows), unused, unnamed };
}

// "Copy as Markdown" ends the parts of a fact with a period of its own. A period
// that was typed has a mark, and "..." is never one of ours.
const withoutPeriod = (text) =>
  text.trim().replace(/(?<!\\)((?:\\\\)*\\[\\.])\.$|(?<![\\.])\.$/, '$1');
const plainPart = (text) => toPlainText(withoutPeriod(text));

// "1. **Labels fail.** Kind: Problem.", also with a colon or without a period.
// Two stars that were typed in the fact have marks.
const FACT_START = /^\d+[.)]\s/;
const FACT_FORM =
  /^(\d+)[.)]\s+\*\*((?:\\.|\*(?!\*)|[^\\*])+?)(?:[.:]\*\*|\*\*[.:]?)(?:\s+(.*))?$/;
const POINT = /^\s*((?:\d+[.)]|[-*+])\s.*)$/;

const LABELS = Object.values(FACT_PARTS).map(toLabel);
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
  const parts = mapValues(FACT_PARTS, () => '');
  const seen = new Set();
  for (const [index, match] of matches.entries()) {
    const [part, name] = Object.entries(FACT_PARTS).find(
      ([, words]) => words === match[1].toLowerCase(),
    );
    if (seen.has(part)) {
      return {
        problem: `"${toLabel(name)}:" is there more than once. Put a backslash before the colon of one that is part of the text: ${quote(line)}`,
      };
    }
    seen.add(part);
    const end = matches[index + 1]?.index;
    const text = line.slice(match.index + match[0].length, end);
    // "Kind: Problem, Who gets it: Both."
    parts[part] = end ? text.replace(/\s*[,;]\s*$/, '') : text;
  }
  return { parts, head: line.slice(0, matches[0]?.index).trim() };
}

// One numbered line as { fact }, or { problem } in words. The facts are counted
// from the top, whatever number is in front.
function factFromPoint(point, index) {
  const place = `Fact ${index + 1}`;
  const match = point.match(FACT_FORM);
  if (!match) {
    return { problem: `This is not a fact in the right form: ${quote(point)}` };
  }
  const [, , words, rest = ''] = match;
  const { problem, parts, head } = readLabels(rest);
  if (problem) return { problem: `${place}: ${problem}` };
  if (head) {
    return {
      problem: `${place} has text before "Kind:" or another label: ${quote(rest)}`,
    };
  }
  const text = isNoWords(words.replace(/\.$/, '')) ? '' : plainPart(words);
  return { fact: { ...mapValues(parts, plainPart), text, place } };
}

const SHARED_FORM = new RegExp(
  `^(?:[-*+]\\s+)?\\**(${Object.values(SHARED).join('|')})\\**:\\**\\s*(.*)$`,
  'i',
);

function readoutFromSection({ heading, paragraphs, points }) {
  const shared = mapValues(SHARED, () => '');
  const isEmpty = paragraphs.length === 0 && points.length === 0;
  let problem = isEmpty
    ? 'There is nothing to import under this heading.'
    : undefined;
  const isFact = (point) => FACT_START.test(point);
  const others = [
    ...paragraphs.filter(
      (text) => text.toLowerCase() !== NO_FACTS.toLowerCase(),
    ),
    ...points.filter((point) => !isFact(point)),
  ];
  const seen = new Set();
  for (const line of others) {
    const match = line.match(SHARED_FORM);
    if (!match) {
      problem ??= `This is not part of a readout: ${quote(line)}`;
      continue;
    }
    const [part, name] = Object.entries(SHARED).find(
      ([, words]) => words === match[1].toLowerCase(),
    );
    if (seen.has(part)) {
      problem ??= `"${toLabel(name)}:" is there more than once.`;
    }
    seen.add(part);
    shared[part] = toPlainText(match[2]);
  }
  // "A decision." is one too.
  shared.need = shared.need.replace(/\.$/, '');
  const found = points.filter(isFact).map(factFromPoint);
  problem ??= found.find((one) => one.problem)?.problem;
  const facts = found.map(({ fact }) => fact).filter(Boolean);
  return toFound({ heading: toPlainText(heading), shared, facts, problem });
}

// The lines that only a copied version has.
const VERSION_LINE =
  /^\s*(As of (?!.*:)|Problems\s*$|Going well\s*$|Worth knowing\s*$|Other facts\s*$)/m;

export function readoutsFromText(text) {
  const { sections, leftOut } = readMarkdown(text, {
    pointForm: POINT,
    joinLines: false,
  });
  if (sections.length === 0) {
    return {
      problem: VERSION_LINE.test(text)
        ? 'This looks like one version. Paste the text from Copy as Markdown, which holds both. Nothing was added.'
        : 'No readouts were found. Each one starts with a heading, such as "## Online returns pilot". Nothing was added.',
    };
  }
  return { found: sections.map(readoutFromSection), leftOut };
}
