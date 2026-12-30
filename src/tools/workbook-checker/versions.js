// What was found in a file, put in a workbook. R12 and R13 in specs/workbook-checker.md.
import { newId } from '../../lib/ids.js';
import { cutText } from '../../lib/cutText.js';
import { newRow } from '../../lib/sheet/work.js';
import { LIMITS } from './book.js';
import { readPlace, showSigns } from './cells.js';
import { formulaIn } from './detail.js';
import { keyOf } from './formulas.js';
import { keepValues, sheet as shape } from './logic.js';

const thousands = (count) => count.toLocaleString('en-US');
const sizeOf = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function sayUnread({ partly, sheets, left }) {
  if (!partly) return '';
  const { cells, sheet, isCut } = partly;
  const read =
    cells >= LIMITS.cells
      ? `The first ${thousands(cells)} cells were read.`
      : `The first ${thousands(sheets.length)} sheets were read.`;
  if (!isCut) return `${read} The sheets after ${sheet} weren't.`;
  return left === 0
    ? `${read} The rest of ${sheet} wasn't.`
    : `${read} The rest of ${sheet} and the sheets after it weren't.`;
}

// The day where the visitor is.
function dayOf(now) {
  const date = new Date(now);
  const two = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
// Everything about the file, and nothing about the findings.
const aboutFile = ({ book, found, file, size, now }) => ({
  file: cutText(showSigns(file), shape.fields.file.limit),
  size: sizeOf(size),
  checked: dayOf(now),
  sheetCount: String(book.sheets.length),
  formulaCount: String(book.formulas),
  macros:
    book.hasMacros || book.sheets.some(({ isMacro }) => isMacro) ? 'yes' : 'no',
  partly: book.partly ? 'yes' : '',
  sheets: book.sheets.map(({ name }) => showSigns(name)).join('\n'),
  more: Object.entries(found.more)
    .map(([kind, count]) => `${kind} ${count}`)
    .join(', '),
  unread: cutText(sayUnread(book), shape.fields.unread.limit),
  unsaved: book.unsaved > 0 ? String(book.unsaved) : '',
});
const rowOf = (one, parts) => {
  const { limit } = shape.tables.findings.parts.sheet;
  return newRow(shape, 'findings', newId(), {
    ...one,
    sheet: cutText(one.sheet, limit),
    value: '',
    ...parts,
  });
};
const withValues = (item, found) =>
  item.values === 'yes' ? keepValues(item, true, found) : item;

export const withFile = (item, what) =>
  withValues(
    {
      ...item,
      ...aboutFile(what),
      findings: what.found.findings.map((one) => rowOf(one)),
    },
    what.found,
  );

// ---- A newer version ----

const firstCell = ({ place }) => readPlace(place.split(' ')[0]);
// What a finding is about, wherever its cell is now.
function aboutOf(one) {
  const { kind, place, count, detail } = one;
  const cell = firstCell(one);
  const formula = formulaIn(one);
  if (cell && formula) {
    const own = keyOf(formula, place.split(' ')[0]);
    // Another error in the same formula is another finding.
    return kind === 'error' ? `${detail.split(' ')[0]} ${own}` : own;
  }
  if (cell) return `${cell.column} ${detail}`;
  if (kind === 'rows') return `${place.charAt(0)} ${count} ${detail}`;
  return detail;
}
// The same kind of thing, near it. Then it isn't sure that the old one was fixed.
const nearTo = (one) =>
  firstCell(one)?.column ?? (one.kind === 'rows' ? one.place.charAt(0) : '');

// Pairs of [old, new] in a group with the same kind, sheet and formula.
function pairsIn(olds, news) {
  const samePlace = olds.flatMap((old) => {
    const own = news.find(({ place }) => place === old.place);
    return own ? [[old, own]] : [];
  });
  if (olds.length === news.length) {
    // The cell of one that is now the cell of another: it isn't clear which is which.
    const isMixed = samePlace.some(
      ([old, own]) => olds.indexOf(old) !== news.indexOf(own),
    );
    return isMixed ? [] : olds.map((old, index) => [old, news[index]]);
  }
  return samePlace;
}

const inGroups = (all, groupOf) => {
  const groups = new Map();
  for (const one of all) {
    const group = groupOf(one);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(one);
  }
  return groups;
};
export function withNewer(item, what) {
  const { found, book } = what;
  const groupOf = (one) => JSON.stringify([one.kind, one.sheet, aboutOf(one)]);
  const inPlace = (all) =>
    all.toSorted((one, two) => {
      const [a, b] = [firstCell(one), firstCell(two)];
      return a && b ? a.row - b.row || a.column - b.column : 0;
    });
  const news = inGroups(inPlace(found.findings), groupOf);
  const olds = inGroups(inPlace(item.findings), groupOf);
  const matches = new Map();
  const taken = new Set();
  for (const [group, own] of olds)
    for (const [old, now] of pairsIn(own, news.get(group) ?? [])) {
      matches.set(old, now);
      taken.add(now);
    }

  const added = found.findings.filter((one) => !taken.has(one));
  const sheets = new Set(book.sheets.map(({ name }) => name));
  const isSure = (old) =>
    (!old.sheet || sheets.has(old.sheet)) &&
    !book.partly &&
    !found.more[old.kind] &&
    !added.some(
      (one) =>
        one.kind === old.kind &&
        one.sheet === old.sheet &&
        nearTo(one) === nearTo(old),
    );
  const kept = item.findings.map((old) => {
    const now = matches.get(old);
    if (now) {
      const { place, count, detail } = now;
      return { ...old, place, count, detail, gone: '' };
    }
    const gone = old.gone === 'gone' || isSure(old) ? 'gone' : 'lost';
    return { ...old, gone };
  });
  return withValues(
    {
      ...item,
      ...aboutFile(what),
      findings: [...added.map((one) => rowOf(one, { gone: 'new' })), ...kept],
    },
    found,
  );
}

export function looksLikeAnother(item, book) {
  const names = [
    ...item.sheets.split('\n'),
    ...item.findings.map(({ sheet }) => sheet),
  ].filter(Boolean);
  const now = new Set(book.sheets.map(({ name }) => showSigns(name)));
  return names.length > 0 && !names.some((name) => now.has(name));
}
