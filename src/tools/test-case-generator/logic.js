// The rules from specs/test-case-generator.md. Nothing here changes the work
// it is given. Functions that edit return a new copy.

import { cutText } from '../../lib/cutText.js';
import { toMarkdownText } from '../../lib/export.js';

export const TITLE_LIMIT = 80;
export const RULE_LIMIT = 240;
export const DATA_LIMIT = 120;
const TITLE_WORDS = 6;
const UNTITLED = 'Untitled test set';

// R1. In order. The first one that fits wins.
export const STATUS = {
  rule: 'Say what you are testing',
  noCases: 'No cases yet',
  noNegative: 'No negative case yet',
  noPositive: 'No positive case yet',
  noBoundary: 'No boundary case yet',
  unfinished: 'Finish the cases',
  ready: 'Ready',
};

// The whole tool's data: { sets, selectedId }.
export const EMPTY = { sets: [], selectedId: null };

// The drafting form of a new set.
export const EMPTY_CHECK = {
  setup: '',
  steps: '',
  expected: '',
  limitName: '',
  lowest: '',
  highest: '',
  step: '1',
};

export const CSV_COLUMNS = [
  'test set',
  'rule',
  'kind',
  'set up',
  'steps',
  'test data',
  'expected result',
  'status',
  'set number',
].map((key) => ({ key, label: key }));

// In the order they are offered. color: which Pill it looks like.
export const KINDS = {
  positive: { words: 'Positive', color: 'allow' },
  negative: { words: 'Negative', color: 'refuse' },
  boundary: { words: 'Boundary', color: 'edge' },
};

// The most characters each field takes.
export const LIMITS = {
  setup: 240,
  steps: 240,
  data: DATA_LIMIT,
  expected: 240,
  limitName: 80,
  lowest: 20,
  highest: 20,
  step: 20,
};

// R3. What an empty cell asks. A positive case asks plainly.
export function casePrompt(kind, part) {
  if (part === 'setup') {
    return kind === 'negative' ? 'what should make it fail?' : 'set up?';
  }
  if (part === 'steps') return 'steps?';
  if (part === 'data') return 'optional';
  return kind === 'positive'
    ? 'what should happen?'
    : 'what should happen instead?';
}

const isFilled = (text) => text.trim() !== '';

// Test data is optional.
export const isCaseComplete = ({ setup, steps, expected }) =>
  [setup, steps, expected].every(isFilled);

// R6. An unfinished case counts toward its kind too.
export function countCases({ cases }) {
  const ofKind = (kind) => cases.filter((item) => item.kind === kind).length;
  return {
    total: cases.length,
    positive: ofKind('positive'),
    negative: ofKind('negative'),
    boundary: ofKind('boundary'),
    unfinished: cases.filter((item) => !isCaseComplete(item)).length,
  };
}

// R1.
export function setStatus(set) {
  if (!isFilled(set.rule)) return STATUS.rule;
  const counts = countCases(set);
  if (counts.total === 0) return STATUS.noCases;
  if (counts.negative === 0) return STATUS.noNegative;
  if (counts.positive === 0) return STATUS.noPositive;
  if (counts.boundary === 0) return STATUS.noBoundary;
  return counts.unfinished > 0 ? STATUS.unfinished : STATUS.ready;
}

// R6. The counts with the words that go after them.
export function countLabels(set) {
  const { total, positive, negative, boundary, unfinished } = countCases(set);
  return [
    { id: 'total', count: total, words: total === 1 ? 'case' : 'cases' },
    { id: 'positive', count: positive, words: 'positive' },
    { id: 'negative', count: negative, words: 'negative' },
    { id: 'boundary', count: boundary, words: 'boundary' },
    { id: 'unfinished', count: unfinished, words: 'to finish' },
  ];
}

// R7. A new case gets the first kind the set does not have yet, unless the
// callout asks for a kind.
const firstMissingKind = ({ cases }) => {
  const kinds = Object.keys(KINDS);
  return (
    kinds.find((kind) => !cases.some((item) => item.kind === kind)) ?? kinds[0]
  );
};

export function addCase(set, id, kind = firstMissingKind(set)) {
  const item = { id, kind, setup: '', steps: '', data: '', expected: '' };
  return { ...set, cases: [...set.cases, item] };
}

// part is kind, setup, steps, data or expected.
export function updateCase(set, id, part, value) {
  const kept = value.slice(0, LIMITS[part]);
  return {
    ...set,
    cases: set.cases.map((item) =>
      item.id === id ? { ...item, [part]: kept } : item,
    ),
  };
}

const CASE_PARTS = ['setup', 'steps', 'data', 'expected'];
export const deleteCase = (set, id) => ({
  ...set,
  cases: set.cases.filter((item) => item.id !== id),
});

const NEEDED = ['setup', 'steps', 'expected'];
const firstEmpty = (item) => NEEDED.find((part) => !isFilled(item[part]));

const MISSING_KIND = {
  [STATUS.noNegative]: {
    kind: 'negative',
    message: 'No case shows what should be refused.',
    action: 'Add a negative case',
  },
  [STATUS.noPositive]: {
    kind: 'positive',
    message: 'No case shows the rule working.',
    action: 'Add a positive case',
  },
  [STATUS.noBoundary]: {
    kind: 'boundary',
    message: 'No case tests where the line sits.',
    action: 'Add a boundary case',
  },
};

// R5. What the callout says, or null when the set is ready. fieldId is where
// to go. Without one, the button adds a case of that kind.
export function nextStep(set) {
  const status = setStatus(set);
  if (status === STATUS.ready) return null;
  if (status === STATUS.rule) {
    return {
      message:
        'Say what you are testing, so it is clear what these cases prove.',
      action: 'Write the rule',
      fieldId: 'rule',
    };
  }
  if (status === STATUS.noCases) {
    const part = firstEmpty(set.check);
    return {
      message:
        'There are no cases yet. Write one check, then draft cases from it.',
      action: 'Go to the check',
      fieldId: part ? `check-${part}` : 'check-draft',
    };
  }
  if (status !== STATUS.unfinished) return MISSING_KIND[status];
  const { unfinished } = countCases(set);
  const item = set.cases.find((one) => !isCaseComplete(one));
  return {
    message:
      unfinished === 1
        ? '1 case still needs finishing.'
        : `${unfinished} cases still need finishing.`,
    action: 'Finish the next case',
    fieldId: `${item.id}-${firstEmpty(item)}`,
  };
}

const cutTitle = (text) => cutText(text.trim(), TITLE_LIMIT).trim();

function titleFrom(rule) {
  const words = rule.trim().split(/\s+/).slice(0, TITLE_WORDS);
  return cutTitle(words.join(' ')) || UNTITLED;
}

// R2. The title follows the rule until the visitor chooses one.
export function setRule(set, text) {
  const rule = text.slice(0, RULE_LIMIT);
  return { ...set, rule, title: set.renamed ? set.title : titleFrom(rule) };
}

// R2. Clearing the title makes it follow the rule again.
export function renameSet(set, text) {
  const title = cutTitle(text);
  return title
    ? { ...set, title, renamed: true }
    : { ...set, title: titleFrom(set.rule), renamed: false };
}

export function createSet(id, now) {
  return {
    id,
    title: UNTITLED,
    renamed: false,
    rule: '',
    check: EMPTY_CHECK,
    drafted: null, // The check as it was at the last draft.
    cases: [],
    updatedAt: now,
  };
}

// R10. A set read from a file, before it is added. An imported title does not
// follow the rule, unless there was no title of its own.
export function importedSet({ title, rule, cases }) {
  const own = title && title !== UNTITLED;
  return {
    ...createSet('', ''),
    title: own ? title : titleFrom(rule),
    renamed: Boolean(own),
    rule,
    cases,
  };
}

// Imported sets go at the end, and the first one is selected.
export function addImported(data, imported, makeId, now) {
  const sets = imported.map((set) => ({
    ...set,
    id: makeId(),
    cases: set.cases.map((item) => ({ ...item, id: makeId() })),
    updatedAt: now,
  }));
  return { sets: [...data.sets, ...sets], selectedId: sets[0].id };
}

// Takes an import back out. before and after are the work around the import.
export function undoImport(data, before, after) {
  const had = new Set(before.sets.map(({ id }) => id));
  const added = new Set(
    after.sets.map(({ id }) => id).filter((id) => !had.has(id)),
  );
  const sets = data.sets.filter(({ id }) => !added.has(id));
  if (!added.has(data.selectedId)) return { ...data, sets };
  const last = sets.find(({ id }) => id === before.selectedId);
  return { sets, selectedId: (last ?? sets[0])?.id ?? null };
}

// R2. New sets go on top and are selected.
export function addSet(data, set) {
  return { sets: [set, ...data.sets], selectedId: set.id };
}

export function selectSet(data, id) {
  return data.sets.some((set) => set.id === id)
    ? { ...data, selectedId: id }
    : data;
}

// R2. makeId gives a new id each time it is called.
export function copySet(set, makeId, now) {
  return {
    ...set,
    id: makeId(),
    title: cutTitle(`Copy of ${set.title}`),
    renamed: true,
    cases: set.cases.map((item) => ({ ...item, id: makeId() })),
    updatedAt: now,
  };
}

// The next set down is selected, or the one above if it was the last.
export function deleteSet(data, id) {
  const index = data.sets.findIndex((set) => set.id === id);
  if (index === -1) return data;
  const sets = data.sets.filter((set) => set.id !== id);
  const neighbor = sets[Math.min(index, sets.length - 1)];
  return { sets, selectedId: neighbor?.id ?? null };
}

const insertAt = (list, index, item) => [
  ...list.slice(0, index),
  item,
  ...list.slice(index),
];

// R8. before is the work just before the set was deleted. New sets go on top,
// so the place is counted from the end.
export function restoreSet(data, before, id) {
  if (data.sets.some((set) => set.id === id)) return data;
  const index = before.sets.findIndex((set) => set.id === id);
  const below = before.sets.length - 1 - index;
  const place = Math.max(0, data.sets.length - below);
  return {
    sets: insertAt(data.sets, place, before.sets[index]),
    selectedId: id,
  };
}

// R8. before is the set just before the case was deleted. New cases go at the
// end, so the place is counted from the start.
export function restoreCase(set, before, caseId) {
  if (set.cases.some(({ id }) => id === caseId)) return set;
  const index = before.cases.findIndex(({ id }) => id === caseId);
  return { ...set, cases: insertAt(set.cases, index, before.cases[index]) };
}

const allText = (item, keys) =>
  keys.every((key) => typeof item?.[key] === 'string');

const isCheck = (check) => allText(check, Object.keys(EMPTY_CHECK));

const isCase = (item) =>
  allText(item, ['id', ...CASE_PARTS]) && Object.hasOwn(KINDS, item.kind);

const hasOwnIds = (items) =>
  new Set(items.map(({ id }) => id)).size === items.length;

const isSet = (set) =>
  allText(set, ['id', 'title', 'rule', 'updatedAt']) &&
  typeof set.renamed === 'boolean' &&
  isCheck(set.check) &&
  (set.drafted === null || isCheck(set.drafted)) &&
  Array.isArray(set.cases) &&
  set.cases.every(isCase) &&
  hasOwnIds(set.cases);

// R9. Whether saved data has the shape in the spec.
export const isSavedWork = (data) =>
  Array.isArray(data?.sets) &&
  data.sets.every(isSet) &&
  hasOwnIds(data.sets) &&
  (data.selectedId === null || typeof data.selectedId === 'string');

// R9. Opening another set is not a change to the work.
export const isSameWork = (a, b) =>
  JSON.stringify(a.sets) === JSON.stringify(b.sets);

// A period that a visitor typed at the end gets a mark that Markdown does not
// show, so import can tell it from the one added here. It may have one already.
const endSentence = (text) =>
  /[.!?]$/.test(text)
    ? text.replace(/(?<!\\)((?:\\\\)*)\.$/, '$1\\.')
    : `${text}.`;

// The labels of a case in Markdown. One that a visitor typed gets a mark that
// Markdown does not show, so import can tell it from the real one.
const LABELS = [
  ['setup', 'Set up'],
  ['steps', 'Steps'],
  ['data', 'Test data'],
  ['expected', 'Expected'],
];
const TYPED_LABEL = new RegExp(
  `(${LABELS.map(([, label]) => label).join('|')}):`,
  'gi',
);
const caseText = (text) =>
  endSentence(toMarkdownText(text).replace(TYPED_LABEL, '$1\\:'));

// One set, for the clipboard. Cases that are not complete are left out.
export function toMarkdown(set) {
  const lines = set.cases.filter(isCaseComplete).map((item) => {
    const parts = LABELS.filter(([part]) => isFilled(item[part])).map(
      ([part, label]) => `${label}: ${caseText(item[part])}`,
    );
    return `- **${KINDS[item.kind].words}.** ${parts.join(' ')}`;
  });
  const rule = toMarkdownText(set.rule) || '(what are you testing?)';
  const blocks = [`## ${toMarkdownText(set.title)}`, `Rule: ${rule}`];
  if (lines.length > 0) blocks.push(lines.join('\n'));
  return `${blocks.join('\n\n')}\n`;
}

export function copiedMessage(set) {
  const { unfinished } = countCases(set);
  if (unfinished === 0) return 'Copied.';
  return unfinished === 1
    ? 'Copied. 1 unfinished case was left out.'
    : `Copied. ${unfinished} unfinished cases were left out.`;
}

// One row per case. A set without cases gets one row of its own. The number
// keeps two sets with the same words apart when they come back.
export function csvRows({ sets }) {
  return sets.flatMap((set, index) => {
    const status = setStatus(set);
    const row = {
      'test set': set.title,
      rule: set.rule,
      status,
      'set number': index + 1,
    };
    if (set.cases.length === 0) return [row];
    return set.cases.map((item) => ({
      ...row,
      kind: KINDS[item.kind].words,
      'set up': item.setup,
      steps: item.steps,
      'test data': item.data,
      'expected result': item.expected,
      status: isCaseComplete(item) ? status : 'incomplete',
    }));
  });
}

export function backupName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `test-sets-backup-${day}.json`;
}

export const toBackup = (data) => JSON.stringify(data, null, 2);

// The work in a backup file, or null if it is not one.
export function readBackup(text) {
  try {
    const data = JSON.parse(text);
    return isSavedWork(data) ? data : null;
  } catch {
    return null;
  }
}

export function restoreQuestion(here, inBackup) {
  const mine = here === 1 ? 'your test set' : `your ${here} test sets`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}

// change takes the set and returns the new one.
export function updateSet(data, id, change, now) {
  return {
    ...data,
    sets: data.sets.map((set) =>
      set.id === id ? { ...change(set), updatedAt: now } : set,
    ),
  };
}

// R4. Numbers are held as whole units with a count of decimal places, because
// 1.1 + 0.1 is not 1.2 in a computer's own numbers.
function readNumber(text) {
  // Some keyboards type a longer minus sign.
  const plain = text.trim().replace(/^\u2212/, '-');
  const match = plain.match(/^(-?)(\d*)(?:\.(\d*))?$/);
  if (!match) return null;
  const [, minus, whole, decimals = ''] = match;
  if (!whole && !decimals) return null;
  const units = BigInt(whole + decimals);
  return { units: minus ? -units : units, places: decimals.length };
}

// The units of two numbers at the same number of places.
function alignUnits(a, b) {
  const places = Math.max(a.places, b.places);
  const at = (number) => number.units * 10n ** BigInt(places - number.places);
  return { a: at(a), b: at(b), places };
}

function addNumbers(first, second) {
  const { a, b, places } = alignUnits(first, second);
  return { units: a + b, places };
}

const negate = ({ units, places }) => ({ units: -units, places });

function isMore(first, second) {
  const { a, b } = alignUnits(first, second);
  return a > b;
}

// With the decimals it needs and nothing more.
function writeNumber({ units, places }) {
  const isMinus = units < 0n;
  const digits = String(isMinus ? -units : units).padStart(places + 1, '0');
  const split = digits.length - places;
  const decimals = digits.slice(split).replace(/0+$/, '');
  return (
    (isMinus ? '-' : '') +
    digits.slice(0, split).replace(/^0+(?=\d)/, '') +
    (decimals && `.${decimals}`)
  );
}

// The smallest step starts as 1, so it doesn't say that there is a limit.
export const hasLimit = ({ limitName, lowest, highest }) =>
  [limitName, lowest, highest].some(isFilled);

const dataFor = ({ limitName }, value) => `${limitName.trim()}: ${value}`;

// R4. What stops a draft, as { field, message }, or null. ticked: the visitor
// said there is a limit, even if nothing is filled in yet.
export function limitProblem(check, ticked = hasLimit(check)) {
  if (!ticked) return null;
  const { limitName, lowest, highest, step } = check;
  if (!isFilled(limitName)) {
    return {
      field: 'limitName',
      message: 'Say what is limited, such as number of books.',
    };
  }
  if (!isFilled(lowest) && !isFilled(highest)) {
    return {
      field: 'lowest',
      message: 'Give the lowest, the highest or both.',
    };
  }
  for (const field of ['lowest', 'highest', 'step']) {
    const text = check[field];
    if (field !== 'step' && !isFilled(text)) continue;
    if (text.includes(',')) {
      return {
        field,
        message: 'Type the number without commas, such as 1000.',
      };
    }
    if (!readNumber(text)) {
      return { field, message: 'This has to be a number, such as 5.' };
    }
  }
  if (readNumber(step).units <= 0n) {
    return {
      field: 'step',
      message: 'The smallest step has to be more than 0.',
    };
  }
  if (
    isFilled(lowest) &&
    isFilled(highest) &&
    isMore(readNumber(lowest), readNumber(highest))
  ) {
    return {
      field: 'lowest',
      message: 'The lowest is higher than the highest.',
    };
  }
  const isLong = ({ value }) => dataFor(check, value).length > DATA_LIMIT;
  return limitValues(check).some(isLong)
    ? { field: 'limitName', message: 'Use a shorter name for the limit.' }
    : null;
}

// R3 and R4. The values at a limit and one step outside it, as
// [{ value, inside }]. The numbers have to be checked first.
export function limitValues(check) {
  // Without a limit, whatever the smallest step says doesn't matter.
  if (!hasLimit(check)) return [];
  const { lowest, highest, step } = check;
  const size = readNumber(step);
  const values = [];
  const addValues = (text, change) => {
    if (!isFilled(text)) return;
    const limit = readNumber(text);
    values.push({ value: writeNumber(limit), inside: true });
    values.push({
      value: writeNumber(addNumbers(limit, change)),
      inside: false,
    });
  };
  addValues(lowest, negate(size));
  addValues(highest, size);
  // The same lowest and highest is one value.
  return values.filter(
    ({ value }, index) =>
      values.findIndex((other) => other.value === value) === index,
  );
}

// R3. The form is ready once these are filled in.
export const canDraft = isCaseComplete;

const isSameCase = (a, b) =>
  ['kind', 'setup', 'steps', 'data'].every(
    (part) => a[part].trim() === b[part].trim(),
  );

// The visitor fills in what makes a refusal fail, so its set up is no guide.
const isSameRefusal = (a, b) =>
  a.kind === 'negative' &&
  b.kind === 'negative' &&
  a.steps.trim() === b.steps.trim();

// R3. Adds the cases that the set's check needs. What should happen when
// something is refused is left for the visitor to say.
// Returns { set, added, skipped, problem, ids }, with the ids of the new cases.
// makeId gives a new id each time.
export function draftCases(set, makeId) {
  const { check, cases } = set;
  const problem = limitProblem(check);
  if (problem) return { set, added: 0, skipped: 0, problem, ids: [] };

  const { setup, steps, expected } = check;
  const written = { kind: 'positive', setup, steps, data: '', expected };
  const refusal = { ...written, kind: 'negative', setup: '', expected: '' };
  const atLimits = limitValues(check).map(({ value, inside }) => ({
    ...written,
    kind: 'boundary',
    data: dataFor(check, value),
    expected: inside ? expected : '',
  }));
  const drafts = [written, refusal, ...atLimits];
  const isThere = (draft) =>
    cases.some(
      (item) =>
        isSameCase(item, draft) ||
        (draft === refusal && isSameRefusal(item, draft)),
    );
  const fresh = drafts
    .filter((draft) => !isThere(draft))
    .map((draft) => ({ id: makeId(), ...draft }));
  return {
    set: { ...set, cases: [...cases, ...fresh], drafted: check },
    added: fresh.length,
    skipped: drafts.length - fresh.length,
    problem: null,
    ids: fresh.map(({ id }) => id),
  };
}

// R3. Takes back a draft and nothing else. before: the set it was made in.
export const undoDraft = (set, ids, before) => ({
  ...set,
  cases: set.cases.filter(({ id }) => !ids.includes(id)),
  drafted: before.drafted,
});

const LIMIT_PARTS = ['limitName', 'lowest', 'highest', 'step'];
export const isLimitPart = (part) => LIMIT_PARTS.includes(part);

// R3. The cases for this check whose expected result may no longer fit,
// because the limit is not the one that was drafted from last.
export function outdatedCases({ check, drafted, cases }) {
  if (!drafted || !hasLimit(check) || limitProblem(check)) return [];
  if (LIMIT_PARTS.every((part) => check[part].trim() === drafted[part].trim()))
    return [];
  const lowest = readNumber(check.lowest);
  const highest = readNumber(check.highest);
  const start = dataFor(check, '');
  // The expected result may have been reworded since the last draft.
  const allowed = [check, drafted].map(({ expected }) => expected.trim());
  return cases.filter((item) => {
    if (item.kind !== 'boundary' || !isFilled(item.expected)) return false;
    if (item.setup.trim() !== check.setup.trim()) return false;
    if (item.steps.trim() !== check.steps.trim()) return false;
    if (!item.data.startsWith(start)) return false;
    const value = readNumber(item.data.slice(start.length));
    if (!value) return false;
    const isInside =
      !(lowest && isMore(lowest, value)) &&
      !(highest && isMore(value, highest));
    return isInside !== allowed.includes(item.expected.trim());
  });
}

// R3. The message stays until a case it names says something else.
export const stillOutdated = (named, { cases }) =>
  named.filter((before) => {
    const item = cases.find(({ id }) => id === before.id);
    return (
      item &&
      ['kind', ...CASE_PARTS].every((part) => item[part] === before[part])
    );
  });

export function outdatedMessage(cases) {
  const names = cases.map(({ data }) => data).join(', ');
  return cases.length === 1
    ? `Check this case. It may not fit the new limit: ${names}.`
    : `Check these cases. They may not fit the new limit: ${names}.`;
}

// Unticking the limit. Returns the check without one.
export const removeLimit = (check) => ({
  ...check,
  limitName: EMPTY_CHECK.limitName,
  lowest: EMPTY_CHECK.lowest,
  highest: EMPTY_CHECK.highest,
  step: EMPTY_CHECK.step,
});

// What removeLimit took away, put back. The rest of the check stays.
export const restoreLimit = (check, before) => ({
  ...check,
  limitName: before.limitName,
  lowest: before.lowest,
  highest: before.highest,
  step: before.step,
});

// R3. What the form still needs, in words, or null.
export function draftNeeds(check) {
  const missing = [
    ['setup', 'the set up'],
    ['steps', 'the steps'],
    ['expected', 'the expected result'],
  ]
    .filter(([part]) => !isFilled(check[part]))
    .map(([, words]) => words);
  if (missing.length === 0) return null;
  const last = missing.pop();
  return missing.length
    ? `Fill in ${missing.join(', ')} and ${last} first.`
    : `Fill in ${last} first.`;
}

// R3. What a draft says when it is done.
export function draftMessage({ added, skipped }) {
  if (added === 0) return 'Nothing was added. These cases are already there.';
  const done = `Added ${added} ${added === 1 ? 'case' : 'cases'}.`;
  if (skipped === 0) return done;
  return `${done} ${skipped} ${skipped === 1 ? 'was' : 'were'} already there.`;
}
