// R11 and R12 in specs/category-cleaner.md: grouping by hand, and what the groups
// are.
import { cutText } from '../../lib/cutText.js';
import { toCsv } from '../../lib/export.js';
import { isFilled } from '../../lib/sheet/work.js';
import { byCount, countOf, hasGroup, nameOf } from './spellings.js';
import { lettersOf, ownName, suggestionsOf, withGroups } from './suggest.js';

export const withoutGroup = ({ spellings }) =>
  spellings.filter((row) => !hasGroup(row) && isFilled(row.spelling));

export function groupChosen(cleanup, ids, name) {
  const [first] = byCount(
    cleanup.spellings.filter(({ id }) => ids.includes(id)),
  );
  const group = cutText(name.trim(), 200).trim() || ownName(first);
  return withGroups(cleanup, ids, () => group);
}
// Those in a suggestion still need an answer. Without any others, it gives the
// same cleanup back.
export function keepRest(cleanup) {
  const asked = new Set(suggestionsOf(cleanup).flatMap(({ ids }) => ids));
  const rest = withoutGroup(cleanup).filter(({ id }) => !asked.has(id));
  if (rest.length === 0) return cleanup;
  return withGroups(
    cleanup,
    rest.map(({ id }) => id),
    ownName,
  );
}

const inLookup = ({ spellings }) =>
  spellings.filter((row) => hasGroup(row) && isFilled(row.spelling));

// [{ name, spellings, count }], with null for a count that nobody knows.
export function groupsOf(cleanup) {
  const groups = Map.groupBy(inLookup(cleanup), nameOf);
  return [...groups]
    .map(([name, rows]) => {
      const counts = rows.map(countOf).filter((count) => count !== null);
      return {
        name,
        spellings: rows.map(({ spelling }) => spelling.trim()),
        count:
          counts.length === 0 ? null : counts.reduce((all, one) => all + one),
      };
    })
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0));
}

// Each spelling once: [{ spelling, group }]
export function lookupOf(cleanup) {
  const seen = new Map();
  for (const row of inLookup(cleanup)) {
    const spelling = row.spelling.trim();
    if (!seen.has(spelling)) seen.set(spelling, nameOf(row));
  }
  return [...seen].map(([spelling, group]) => ({ spelling, group }));
}

export const lookupCsv = (cleanup) =>
  toCsv(
    ['spelling', 'group'].map((key) => ({ key, label: key })),
    lookupOf(cleanup),
  );

// The first row whose group has almost the same name as an earlier one:
// { row, name, other }, or null. Two that only hold the spelling they are named
// after were kept apart by the visitor.
export function alikeNames({ spellings }) {
  const names = new Map();
  const grouped = spellings.filter(hasGroup);
  const shared = new Set(
    grouped.filter((row) => ownName(row) !== nameOf(row)).map(nameOf),
  );
  for (const row of grouped) {
    const name = nameOf(row);
    const letters = lettersOf(name);
    if (!names.has(letters)) names.set(letters, name);
    const other = names.get(letters);
    if (other !== name && (shared.has(name) || shared.has(other))) {
      return { row, name, other };
    }
  }
  return null;
}
