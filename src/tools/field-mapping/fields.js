// The rules about fields, R7 to R11 in specs/field-mapping.md: what is cut, which
// codes have no match, and what moves.
import { toMarkdownTable } from '../../lib/sheet/out.js';
import { isFilled, plain } from '../../lib/sheet/work.js';

const LONGEST = 1000000;

// As a number, or null when it is empty or no length.
export function readLength(text) {
  const digits = text.trim();
  const number = /^\d+$/.test(digits) ? Number(digits) : 0;
  return number >= 1 && number <= LONGEST ? number : null;
}

export const isBadLength = ({ limit }) =>
  isFilled(limit) && readLength(limit) === null;

// R10. "A = Active, X" are the codes A and X.
const readMeanings = (text) =>
  text
    .normalize('NFC')
    .split(',')
    .map((part) => {
      const [code, ...meaning] = part.split('=');
      return { code: code.trim(), meaning: meaning.join('=').trim() };
    })
    .filter(({ code }) => code !== '');

export const readCodes = (text) => [
  ...new Set(readMeanings(text).map(({ code }) => code)),
];

// Whether the text has the words as whole words.
function names(text, words) {
  const isPart = /[\p{L}\p{N}_]/u;
  for (
    let at = text.indexOf(words);
    at !== -1;
    at = text.indexOf(words, at + 1)
  ) {
    const before = text.slice(0, at).at(-1) ?? '';
    const after = text.slice(at + words.length).at(0) ?? '';
    if (!isPart.test(before) && !isPart.test(after)) return true;
  }
  return false;
}

// Whether the rule says what becomes of the code. "A+ becomes 10" says nothing
// about A when the old field has both.
function isInCodeRule(codes, { rule }, code) {
  const without = codes
    .filter((other) => other !== code && other.includes(code))
    .sort((a, b) => b.length - a.length)
    .reduce((text, longer) => text.replaceAll(longer, ' '), rule);
  return names(without, code);
}

export function missingCodes(oldField, newField) {
  const known = readCodes(newField.codes);
  if (known.length === 0) return [];
  const codes = readCodes(oldField.codes);
  const field = { rule: newField.rule.normalize('NFC') };
  return codes.filter(
    (code) => !known.includes(code) && !isInCodeRule(codes, field, code),
  );
}

// The first code that both fields have with another meaning, such as 1 = Active
// and 1 = Closed: { code, was, is }, or null.
export function changedCode(oldField, newField) {
  const known = readMeanings(newField.codes);
  const codes = readCodes(oldField.codes);
  const field = { rule: newField.rule.normalize('NFC') };
  for (const { code, meaning: was } of readMeanings(oldField.codes)) {
    const is = known.find((other) => other.code === code)?.meaning;
    if (was && is && plain(was) !== plain(is)) {
      if (!isInCodeRule(codes, field, code)) return { code, was, is };
    }
  }
  return null;
}

// How long a value of the old field can be, or null. With codes it is the longest
// of those that stay as they are.
function longestOf(oldField, newField) {
  const codes = readCodes(oldField.codes);
  if (codes.length === 0) return readLength(oldField.limit);
  const known = readCodes(newField.codes);
  return codes
    .filter((code) => known.length === 0 || known.includes(code))
    .reduce((most, code) => Math.max(most, code.length), 0);
}

// R9.
export function isCut(oldField, newField) {
  const [from, to] = [
    longestOf(oldField, newField),
    readLength(newField.limit),
  ];
  return from !== null && to !== null && to < from && !isFilled(newField.rule);
}

export const sourceOf = ({ olds }, { from }) =>
  olds.find(({ id }) => id === from);

// What is still to decide about a new field: { kind, ... }, or null.
export function openPoint(mapping, field) {
  const source = sourceOf(mapping, field);
  if (!source) {
    if (isFilled(field.rule)) return null;
    return { kind: field.required === 'yes' ? 'source' : 'nothing' };
  }
  if (isCut(source, field)) {
    return {
      kind: 'cut',
      from: longestOf(source, field),
      to: readLength(field.limit),
    };
  }
  const codes = missingCodes(source, field);
  if (codes.length > 0) return { kind: 'codes', codes };
  const changed = changedCode(source, field);
  return changed && { kind: 'meaning', ...changed };
}

const isUsed = ({ news }, { id }) => news.some(({ from }) => from === id);

export const isOpenOld = (mapping, field) =>
  !isUsed(mapping, field) && !isFilled(field.why);

const TO_DECIDE = {
  source: () => 'No source',
  nothing: () => 'Nothing fills it',
  cut: ({ from, to }) => `Cut from ${from} to ${to}`,
  codes: ({ codes }) => `No match for ${codes.join(', ')}`,
  meaning: ({ code }) => `${code} means something else`,
};

// R11. A row for each new field with a name.
export function whatMoves(mapping) {
  return mapping.news
    .filter(({ name }) => isFilled(name))
    .map((field) => {
      const source = sourceOf(mapping, field);
      const open = openPoint(mapping, field);
      return {
        id: field.id,
        name: `${field.name.trim()}${field.required === 'yes' ? ', required' : ''}`,
        from: source ? source.name.trim() || 'No name yet' : 'Nothing',
        what:
          field.rule.trim() ||
          (source && !open && !isBadLength(source) && !isBadLength(field)
            ? 'Copied as is'
            : ''),
        todo: open ? TO_DECIDE[open.kind](open) : '',
      };
    });
}

// A second source is named in the rule, and that one moves too.
export function stayBehind(mapping) {
  const rules = mapping.news.map(({ rule }) => plain(rule));
  const isInRule = (name) => rules.some((rule) => names(rule, plain(name)));
  return mapping.olds
    .filter(
      (field) =>
        isFilled(field.name) &&
        isFilled(field.why) &&
        !isUsed(mapping, field) &&
        !isInRule(field.name),
    )
    .map(({ name }) => name.trim());
}

export const HEADINGS = [
  'New field',
  'Comes from',
  'What happens',
  'Still to decide',
];

// What "Copy table" copies.
export const toTable = (mapping) =>
  toMarkdownTable(
    HEADINGS,
    whatMoves(mapping).map(({ name, from, what, todo }) => [
      name,
      from,
      what,
      todo,
    ]),
  );
