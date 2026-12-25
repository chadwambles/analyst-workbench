// The rules about fields, R7 to R11 in specs/field-mapping.md: what is cut, which
// codes have no match, and what moves.
import { toMarkdownText } from '../../lib/export.js';
import { isFilled } from '../../lib/sheet/work.js';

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
export const readCodes = (text) => [
  ...new Set(
    text
      .split(',')
      .map((code) => code.split('=')[0].trim())
      .filter(Boolean),
  ),
];

// Whether the text has the code as a whole word.
function names(text, code) {
  const isPart = /[\p{L}\p{N}_]/u;
  for (
    let at = text.indexOf(code);
    at !== -1;
    at = text.indexOf(code, at + 1)
  ) {
    const before = text.slice(0, at).at(-1) ?? '';
    const after = text.slice(at + code.length).at(0) ?? '';
    if (!isPart.test(before) && !isPart.test(after)) return true;
  }
  return false;
}

export function missingCodes(oldField, newField) {
  const known = readCodes(newField.codes);
  if (known.length === 0) return [];
  return readCodes(oldField.codes).filter(
    (code) => !known.includes(code) && !names(newField.rule, code),
  );
}

// R9.
export function isCut(oldField, newField) {
  const [from, to] = [readLength(oldField.limit), readLength(newField.limit)];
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
      from: readLength(source.limit),
      to: readLength(field.limit),
    };
  }
  const codes = missingCodes(source, field);
  return codes.length > 0 ? { kind: 'codes', codes } : null;
}

const isUsed = ({ news }, { id }) => news.some(({ from }) => from === id);

export const isOpenOld = (mapping, field) =>
  !isUsed(mapping, field) && !isFilled(field.why);

const TO_DECIDE = {
  source: () => 'No source',
  nothing: () => 'Nothing fills it',
  cut: ({ from, to }) => `Cut from ${from} to ${to}`,
  codes: ({ codes }) => `No match for ${codes.join(', ')}`,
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
        what: field.rule.trim() || (source && !open ? 'Copied as it is' : ''),
        todo: open ? TO_DECIDE[open.kind](open) : '',
      };
    });
}

export const stayBehind = (mapping) =>
  mapping.olds
    .filter(
      (field) =>
        isFilled(field.name) && isFilled(field.why) && !isUsed(mapping, field),
    )
    .map(({ name }) => name.trim());

export const HEADINGS = [
  'New field',
  'Comes from',
  'What happens',
  'To decide',
];
const toLine = (cells) => `| ${cells.join(' | ')} |\n`;

// What "Copy table" copies.
export const toTable = (mapping) =>
  [
    toLine(HEADINGS),
    toLine(HEADINGS.map(() => '---')),
    ...whatMoves(mapping).map(({ name, from, what, todo }) =>
      toLine([name, from, what, todo].map(toMarkdownText)),
    ),
  ].join('');
