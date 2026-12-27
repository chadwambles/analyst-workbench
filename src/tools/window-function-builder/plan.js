// What a query says, read once for the callout, the SQL, the words and the example.
// Rules R7 to R10 in specs/window-function-builder.md.
import { typedNumber } from '../../lib/typedNumber.js';
import { DATABASES, readName } from '../../lib/sqlNames.js';
import { isFilled } from '../../lib/sheet/work.js';

export const LIMITS = {
  size: [2, 1000],
  back: [1, 1000],
  top: [1, 100_000],
};
const FIELD_OF = { average: 'size', before: 'back', rank: 'top' };
export const MOST_GROUPS = 5;

// The number that goes with what is wanted: { part, number, isWrong }.
export function numberOf(query) {
  const part = FIELD_OF[query.want];
  if (!part || (part === 'top' && !isFilled(query.top)))
    return { number: null };
  const [min, max] = LIMITS[part];
  const number = typedNumber(query[part], { min, max });
  return { part, number, isWrong: number === null };
}

// { name } without quotes and { quoted }, or { problem }. A column has one part.
export function columnIn(text) {
  if (!isFilled(text)) return { problem: 'missing' };
  const { parts, problem } = readName(text, 1);
  return problem ? { problem } : parts[0];
}
export function tableIn({ table, database }) {
  if (!isFilled(table)) return { problem: 'missing' };
  return readName(table, DATABASES[database].parts);
}

export const isSameName = (a, b) =>
  a.name.toLowerCase() === b.name.toLowerCase();
export const onlyOnce = (names) =>
  names.filter(
    (name, index) => names.findIndex((one) => isSameName(one, name)) === index,
  );

// A comma in a name with quotes is part of it.
const BY_COMMA = /(?:"(?:[^"]|"")*"|\[[^\]]*\]|`[^`]*`|[^,])+/g;

// The columns to start again for: { names } or { problem }.
export function groupsIn({ again, restart }) {
  if (again !== 'yes') return { names: [] };
  const texts = (restart.match(BY_COMMA) ?? []).filter(isFilled);
  if (texts.length === 0) return { problem: 'missing' };
  const names = texts.map(columnIn);
  const { problem } = names.find((name) => name.problem) ?? {};
  if (problem) return { problem };
  const once = onlyOnce(names);
  return once.length > MOST_GROUPS
    ? { problem: 'too many', count: once.length }
    : { names: once };
}

export const hasOrder = ({ want }) => want !== 'share';
// Rows that are alike can't both be the row before.
export const canShare = ({ want }) => want === 'total' || want === 'rank';

// Everything the SQL needs, for a query with nothing missing.
export function planOf(query) {
  const { want, ties, short, show, after, database } = query;
  const order = hasOrder(query)
    ? query.order.map(({ name, way }) => ({ ...columnIn(name), way }))
    : [];
  return {
    want,
    database,
    table: tableIn(query).parts,
    value: want === 'rank' ? null : columnIn(query.value),
    groups: groupsIn(query).names,
    order,
    number: numberOf(query).number,
    isAlike: hasOrder(query) && ties !== 'never',
    isShared: ties === 'same' && canShare(query),
    isChance: hasOrder(query) && ties === 'any',
    isShort: short === 'empty',
    isChange: show === 'change',
    isSkipped: after === 'skip',
  };
}

export const RESULTS = {
  total: 'running_total',
  rank: 'place',
  before: 'row_before',
  average: 'moving_average',
  share: 'share',
};

// The columns that the query selects, before the result.
export const selected = ({ groups, order, value }) =>
  onlyOnce([...groups, ...order, ...(value ? [value] : [])]);

// What the result is called. A column of the table can have that name already.
export function resultName(plan) {
  const { want, isChange } = plan;
  let name = want === 'before' && isChange ? 'change' : RESULTS[want];
  while (selected(plan).some((column) => isSameName(column, { name }))) {
    name += '_result';
  }
  return name;
}
