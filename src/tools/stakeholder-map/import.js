import { cutText } from '../../lib/cutText.js';
import {
  groupRows,
  lengthProblem,
  readMarkdown,
  readTable,
  rowProblem,
  toPlainText,
} from '../../lib/import.js';
import { LABELS, NO_PEOPLE, REASON_LABEL } from './exports.js';
import {
  createMap,
  CSV_COLUMNS,
  isNoName,
  LIMITS,
  mapStatus,
  newPerson,
  PART_NAMES,
  PEOPLE_LIMIT,
  REASON_LIMIT,
  STATUS,
  TITLE_LIMIT,
  UNTITLED,
} from './logic.js';
import { CHOICES, isFilled, readChoice } from './values.js';

// R11. Reads maps from a CSV file or pasted text, for ImportPanel. Nothing is
// added here. One with any problem is left out as a whole.

export const REQUIRED = ['map', 'person'];

const quote = (text) =>
  `"${text.length > 60 ? `${cutText(text, 60)}...` : text}"`;
const oneLine = (text) => text.trim().replace(/\s*[\r\n]\s*/g, ' ');

const findTooLong = ({ title, nobodyReason, people }) =>
  lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
    { name: `"${REASON_LABEL}"`, text: nobodyReason, limit: REASON_LIMIT },
    ...people.flatMap((person) =>
      Object.entries(LIMITS).map(([part, limit]) => ({
        name: `${PART_NAMES[part]} of ${person.name ? quote(person.name) : person.place}`,
        text: person[part],
        limit,
      })),
    ),
  ]);

// What ImportPanel shows for one map. people: the parts of each, and place,
// which says where one without a name is.
function toFound({ heading, problem, people, nobodyReason }) {
  const title = oneLine(heading) || UNTITLED;
  const tooMany =
    people.length > PEOPLE_LIMIT
      ? `It has ${people.length} people. The most is ${PEOPLE_LIMIT}.`
      : null;
  const firstProblem =
    problem ?? tooMany ?? findTooLong({ title, nobodyReason, people });
  if (firstProblem) return { title, problem: firstProblem };
  const map = {
    ...createMap('', ''),
    title,
    nobodyReason,
    // addImported gives everything its real id.
    people: people.map((person, index) => {
      const given = { ...person, id: `person-${index}` };
      delete given.place;
      return newPerson(given.id, given);
    }),
  };
  const status = mapStatus(map);
  return {
    title,
    detail: `${people.length} ${people.length === 1 ? 'person' : 'people'}.`,
    status,
    ready: status === STATUS.ready,
    value: map,
  };
}

// The choices about a person from their words, as { choices }, or { problem }.
// where: such as "Row 3".
function readChoices(texts, where) {
  const choices = {};
  for (const part of Object.keys(CHOICES)) {
    const { value, problem } = readChoice(part, texts[part]);
    if (problem) return { problem: `${where}: ${problem}` };
    choices[part] = value;
  }
  return { choices };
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

const NUMBER = 'map number';
const REASON = 'why nobody to keep informed';
const PARTS = Object.keys(LABELS);

function mapFromRows(group) {
  const get = (row, column) => row.values[column] ?? '';
  // A comma without quotes moves the cells after it, so this comes first.
  let problem = group.map(rowProblem).find(Boolean) ?? null;
  // An empty cell means the same as the rows of the map that have it.
  const [heading, nobodyReason] = ['map', REASON].map((column) => {
    const filled = group.filter((row) => isFilled(get(row, column)));
    const [first] = filled;
    const other = filled.find(
      (row) => get(row, column).trim() !== get(first, column).trim(),
    );
    if (other) {
      const link = isFilled(get(other, NUMBER)) ? NUMBER : 'title';
      problem ??= `Rows ${first.number} and ${other.number} have the same ${link}, but "${column}" is different.`;
    }
    return first ? get(first, column) : '';
  });
  const people = [];
  for (const row of group) {
    const name = get(row, 'person');
    const texts = Object.fromEntries(
      PARTS.map((part) => [part, get(row, part)]),
    );
    // How a map without people is saved.
    if (![name, ...Object.values(texts)].some(isFilled)) continue;
    const { choices, problem: badChoice } = readChoices(
      texts,
      `Row ${row.number}`,
    );
    problem ??= badChoice;
    people.push({
      ...texts,
      ...choices,
      name: isNoName(name) ? '' : name,
      place: `row ${row.number}`,
    });
  }
  return toFound({ heading, nobodyReason, people, problem });
}

export function mapsFromCsv(text) {
  const { rows, unused, unnamed, problem } = readRows(text);
  if (problem) return { problem };
  const groups = groupRows(rows, {
    numberColumn: NUMBER,
    sharedColumns: ['map'],
  });
  return { found: groups.map(mapFromRows), unused, unnamed };
}

// "Copy as Markdown" ends a text with a period of its own. A period that was
// typed has a mark, and "..." is never one of ours.
const withoutPeriod = (text) =>
  text.trim().replace(/(?<!\\)((?:\\\\)*\\[\\.])\.$|(?<![\\.])\.$/, '$1');
const plainPart = (text) => toPlainText(withoutPeriod(text));

// "**Patients.** Influence: Low.", also with a colon or without a period.
const PERSON_FORM = /^\*\*(.+?)(?:[.:]\*\*|\*\*[.:]?)(?:\s+(.*))?$/;

const LABEL_FORM = new RegExp(
  `(?:^|\\s)\\**(${Object.values(LABELS).join('|')})\\**:\\**`,
  'gi',
);

// The parts of a line after their labels, as { parts }, with the text before the
// first label as head, or { problem }. A label that was typed has a mark before
// its colon, so it does not match.
function readLabels(line) {
  const matches = [...line.matchAll(LABEL_FORM)].filter(
    ({ index, 1: label }) =>
      // In other letters it only counts at the start of a sentence, because it
      // is more likely to be text.
      Object.values(LABELS).includes(label) ||
      /(^|[.!?])$/.test(line.slice(0, index).trim()),
  );
  const parts = Object.fromEntries(PARTS.map((part) => [part, '']));
  const seen = new Set();
  for (const [index, match] of matches.entries()) {
    const [part, label] = Object.entries(LABELS).find(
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

// One line as { person }, or { problem } in words.
function personFromPoint(point) {
  const match = point.match(PERSON_FORM);
  if (!match) {
    return {
      problem: `This is not a person in the right form: ${quote(point)}`,
    };
  }
  const [, nameText, rest = ''] = match;
  const name = isNoName(nameText.replace(/\.$/, ''))
    ? ''
    : oneLine(plainPart(nameText));
  const where = name ? quote(name) : 'A person without a name';
  const { problem, parts, head } = readLabels(rest);
  if (problem) return { problem };
  if (head) {
    return {
      problem: `${where} has text before "Influence:" or another label: ${quote(rest)}`,
    };
  }
  const texts = Object.fromEntries(
    Object.entries(parts).map(([part, text]) => [part, plainPart(text)]),
  );
  const { choices, problem: badChoice } = readChoices(texts, where);
  if (badChoice) return { problem: badChoice };
  return { person: { ...texts, ...choices, name } };
}

const REASON_START = new RegExp(`^\\**${REASON_LABEL}\\**:\\**\\s*`, 'i');

// A person on the line right after the reason became part of it. Bold text or a
// label that was typed in the reason has a mark, so it does not count.
function hasPerson(reason) {
  const { problem, parts } = readLabels(reason);
  return (
    problem !== undefined ||
    Object.values(parts).some(isFilled) ||
    /(?<!\\)\*\*.+?[.:]\*\*/.test(reason)
  );
}

function mapFromSection({ heading, paragraphs, points }) {
  const isReason = (text) => REASON_START.test(text);
  const [first = '', ...others] = paragraphs.filter(
    (text) => text.toLowerCase() !== NO_PEOPLE.toLowerCase(),
  );
  // Only the first paragraph can be the reason. Any other text, such as a note
  // under the people, is named and never put in a field.
  const stray = isReason(first) ? others[0] : first;
  const reason = isReason(first) ? first.replace(REASON_START, '') : '';
  const isEmpty = paragraphs.length === 0 && points.length === 0;
  const badHead =
    (isEmpty ? 'There is nothing to import under this heading.' : undefined) ??
    (stray ? `This is not part of a map: ${quote(stray)}` : undefined) ??
    (hasPerson(reason)
      ? `Put an empty line after the reason, and a dash before each person: ${quote(reason)}`
      : undefined);
  const found = points.map(personFromPoint);
  return toFound({
    heading: toPlainText(heading),
    nobodyReason: plainPart(reason),
    people: found
      .filter(({ person }) => person)
      .map(({ person }) => ({ ...person, place: 'a person without a name' })),
    problem: badHead ?? found.find((one) => one.problem)?.problem,
  });
}

// The first line of the table of the groups, as this tool copies it. With a
// column of someone's own it is another table.
const GROUPS_HEAD =
  /^\s*\|\s*\**group\**\s*\|\s*\**person\**\s*(\|\s*\**what to do\**\s*)?\|?\s*$/i;

// The groups are worked out from influence and interest, so their table is not
// read. Any other table stands apart, so that it is named and not taken for a
// person.
function withoutGroups(text) {
  let isGroups = false;
  let wasTable = false;
  const lines = [];
  for (const line of text.split(/\r\n?|\n/)) {
    const isTable = /^\s*\|/.test(line);
    if (isTable && !wasTable) {
      isGroups = GROUPS_HEAD.test(line);
      lines.push('');
    }
    if (!isTable || !isGroups) lines.push(line);
    wasTable = isTable;
  }
  return lines.join('\n');
}

export function mapsFromText(text) {
  const { sections, leftOut } = readMarkdown(withoutGroups(text));
  if (sections.length === 0) {
    return {
      problem:
        'No maps were found. Each one starts with a heading, such as "## New booking system". Nothing was added.',
    };
  }
  return { found: sections.map(mapFromSection), leftOut };
}
