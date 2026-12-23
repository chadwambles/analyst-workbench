// The rules from specs/test-case-generator.md. Nothing here changes the work
// it is given. Functions that edit return a new copy.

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

const cutTitle = (text) => text.trim().slice(0, TITLE_LIMIT).trim();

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
    cases: [],
    updatedAt: now,
  };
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
const hasLimit = ({ limitName, lowest, highest }) =>
  [limitName, lowest, highest].some(isFilled);

const dataFor = ({ limitName }, value) => `${limitName.trim()}: ${value}`;

// R4. What stops a draft, as { field, message }, or null.
export function limitProblem(check) {
  if (!hasLimit(check)) return null;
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
      message: 'The lowest is more than the highest.',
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
// Returns { set, added, skipped, problem }. makeId gives a new id each time.
export function draftCases(set, makeId) {
  const { check, cases } = set;
  const problem = limitProblem(check);
  if (problem) return { set, added: 0, skipped: 0, problem };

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
    set: { ...set, cases: [...cases, ...fresh] },
    added: fresh.length,
    skipped: drafts.length - fresh.length,
    problem: null,
  };
}

// R3. What a draft says when it is done.
export function draftMessage({ added, skipped }) {
  if (added === 0) return 'Nothing was added. These cases are already there.';
  const done = `Added ${added} ${added === 1 ? 'case' : 'cases'}.`;
  if (skipped === 0) return done;
  return `${done} ${skipped} ${skipped === 1 ? 'was' : 'were'} already there.`;
}
