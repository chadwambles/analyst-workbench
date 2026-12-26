// The rules from specs/category-cleaner.md. spellings.js reads a column, suggest.js
// finds spellings that look alike, groups.js holds the groups, and sql.js writes the
// SQL. src/lib/sheet/ holds, saves, exports and imports the cleanups.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { alikeNames, groupsOf, withoutGroup } from './groups.js';
import { shape } from './sheet.js';
import { hasGroup } from './spellings.js';
import { columnProblem, tableProblem } from './sql.js';
import { suggestionsOf } from './suggest.js';

export const STATUS = {
  none: 'Add a column',
  noSpelling: 'Fill in every spelling',
  double: 'Remove a double spelling',
  suggested: 'Look at a suggestion',
  noGroup: 'Put every spelling in a group',
  alike: 'Look at two group names',
  badName: 'Check the names for the SQL',
  ready: 'Ready',
};
export const OPEN = 'Open a CSV file';

const isSame = (a, b) => a.spelling.trim() === b.spelling.trim();
const firstLike = (rows, row) => rows.findIndex((one) => isSame(one, row));

function suggestedWords(cleanup) {
  const [{ group, isNew, ids }] = suggestionsOf(cleanup);
  const words = cleanup.spellings
    .filter(({ id }) => ids.includes(id))
    .map(({ spelling }) => inQuotes(spelling));
  const others = isNew ? words.filter((one) => one !== inQuotes(group)) : words;
  const rest =
    others.length === 1 ? others[0] : `${others.length} other spellings`;
  return `${inQuotes(group)} and ${rest} look like the same thing. Are they?`;
}

const nameGap = (part, label, kind, problemOf) => ({
  status: STATUS.badName,
  when: (cleanup) => problemOf(cleanup) !== null,
  ask: (cleanup) =>
    `${inQuotes(cleanup[part])} can't be the name of a ${kind}: ${problemOf(cleanup)} Fix it, or leave it empty.`,
  action: `Go to "${label}"`,
  goTo: { part },
});

// R1 and R3.
const GAPS = [
  {
    status: STATUS.none,
    when: ({ spellings }) => spellings.length === 0,
    ask: 'Which column has many spellings of the same thing? Open a CSV file, or paste the column below. It stays on this device.',
    action: OPEN,
    goTo: { press: OPEN },
  },
  {
    status: STATUS.noSpelling,
    table: 'spellings',
    when: ({ spelling }) => !isFilled(spelling),
    ask: (row, number) =>
      `Spelling ${number} is empty. Fill it in, or delete it.`,
    part: 'spelling',
  },
  {
    status: STATUS.double,
    table: 'spellings',
    when: (row, index, rows) => firstLike(rows, row) < index,
    ask: (row, number, { spellings }) =>
      `Spelling ${number}, ${inQuotes(row.spelling)}, is the same as spelling ${firstLike(spellings, row) + 1}. Delete one of them.`,
    part: 'spelling',
  },
  {
    status: STATUS.suggested,
    when: (cleanup) => suggestionsOf(cleanup).length > 0,
    ask: suggestedWords,
    action: 'Go to the suggestions',
    goTo: { part: 'suggestions' },
  },
  {
    status: STATUS.noGroup,
    table: 'spellings',
    when: (row) => !hasGroup(row),
    ask: ({ spelling }, number, cleanup) => {
      const { length } = withoutGroup(cleanup);
      const first =
        length === 1
          ? '1 spelling is in no group:'
          : `${length} spellings are in no group. The first is`;
      return `${first} ${inQuotes(spelling)}. Which group does it belong to?`;
    },
    part: 'group',
  },
  {
    status: STATUS.alike,
    table: 'spellings',
    when: (row, index, rows, cleanup) =>
      !isFilled(cleanup.twins) && alikeNames(cleanup)?.row === row,
    ask: (row, number, cleanup) => {
      const { name, other } = alikeNames(cleanup);
      return `Two groups have almost the same name: ${inQuotes(other)} and ${inQuotes(name)}. Give them one name. If they are two things, say why under "Why both names can stay".`;
    },
    part: 'group',
  },
  nameGap('table', 'Table', 'table', tableProblem),
  nameGap('column', 'Column', 'column', columnProblem),
];

const rules = fromGaps(GAPS, {
  rowNames: { spellings: 'spelling' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (cleanup) => [
  countOf('spellings', cleanup.spellings.length, 'spelling'),
  countOf('groups', groupsOf(cleanup).length, 'group'),
  countOf(
    'noGroup',
    cleanup.spellings.filter((row) => !hasGroup(row)).length,
    'in no group',
    'in no group',
  ),
];

export const sheet = { ...shape, ready: STATUS.ready, status: rules.status };
