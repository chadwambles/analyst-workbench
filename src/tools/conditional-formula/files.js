// How a rule set looks in a CSV and in Markdown: each condition in words, such as "between
// 100 and 500". Exports and Import in specs/conditional-formula.md.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { digitsOf, isNumber, OPS, valuesOf } from './conditions.js';
import { conditionAt, isTotal, PLACES, readAnswer } from './parts.js';

const COUNTS = 'counts';
const isQuoted = (text) => /^".*"$/.test(text);
const inQuotes = (text) => `"${text}"`;
const withoutQuotes = (text) => (isQuoted(text) ? text.slice(1, -1) : text);

// An answer in a file. A text that would be read as a number or a cell is in quotes.
export const answerWords = (answer, kind) =>
  // 007 as a number is 7, and import would read 007 as a text.
  kind === 'number' && isNumber(answer) && readAnswer(answer) === 'text'
    ? digitsOf(Number(answer))
    : textWords(answer, kind);
const textWords = (answer, kind) =>
  kind === 'text' &&
  isFilled(answer) &&
  (readAnswer(answer) !== 'text' ||
    isQuoted(answer.trim()) ||
    answer !== answer.trim())
    ? inQuotes(answer)
    : answer;
export const readAnswerWords = (words) => {
  const own = words.trim();
  return isQuoted(own) && own.length > 1
    ? { answer: withoutQuotes(own), answerKind: 'text' }
    : { answer: own, answerKind: readAnswer(own) };
};

// "is North" is a condition, and "is empty" another one.
const LIKE_WORDS = /^(empty|filled in|not(\s.*)?)$/i;
const valueWords = (value, isText) =>
  isText &&
  isFilled(value) &&
  (value !== value.trim() || isQuoted(value) || LIKE_WORDS.test(value))
    ? inQuotes(value)
    : value;
export function conditionWords({ op, a, b }, kind) {
  const words = OPS[op][kind] ?? OPS[op].number;
  const count = valuesOf(op);
  if (count === 0) return op === 'any' ? '' : words;
  const first = valueWords(a, count === 1);
  return (count === 2 ? `${words} ${first} and ${b}` : `${words} ${first}`)
    .replace(/ {2}(?=and\b)/, ' ')
    .trimEnd();
}

// The longest words come first, so "is not" isn't "is".
const STARTS = Object.entries(OPS)
  .filter(([op]) => valuesOf(op) === 1)
  .flatMap(([op, words]) =>
    [...new Set(Object.values(words))].map((own) => [own, op]),
  )
  .toSorted(([one], [two]) => two.length - one.length);
const PLAIN = Object.fromEntries(
  ['any', 'blank', 'filled'].map((op) => [OPS[op].text, op]),
);
// { op, a, b }, or null.
export function readCondition(text) {
  const own = text.trim();
  if (own === '') return { op: 'any', a: '', b: '' };
  const lower = own.toLowerCase();
  if (Object.hasOwn(PLAIN, lower)) return { op: PLAIN[lower], a: '', b: '' };
  if (/^between(\s|$)/.test(lower)) {
    const rest = own.slice('between'.length);
    const [, a, b] = /^(.*?)\sand(?:\s(.*))?$/i.exec(rest) ?? [null, rest, ''];
    return { op: 'between', a: a.trim(), b: (b ?? '').trim() };
  }
  const found = STARTS.find(
    ([words]) => lower === words || lower.startsWith(`${words} `),
  );
  if (!found) return null;
  const [words, op] = found;
  return { op, a: withoutQuotes(own.slice(words.length).trim()), b: '' };
}

const short = (text) => (text.length > 40 ? `${text.slice(0, 40)}...` : text);
// The rules of an item from what a file says: { rules } or { problem }.
function readRules(item, columns) {
  const isSum = isTotal(item);
  const rules = [];
  for (const [index, row] of item.rules.entries()) {
    const where = `Rule ${index + 1}: `;
    const parts = {};
    for (const [at, nr] of PLACES.entries()) {
      const words = row[`c${nr}`];
      const read = readCondition(words);
      if (!read)
        return {
          problem: `${where}"${short(words.trim())}" isn't a condition. Write it as "under 100", "between 100 and 500", "is North" or "is empty".`,
        };
      const long = [read.a, read.b].find((text) => text.length > 80);
      if (long)
        return {
          problem: `${where}"${short(long)}" is too long. The limit is 80 characters.`,
        };
      if (read.op !== 'any' && at >= shown({ columns }))
        return {
          problem: `${where}It has a condition for column ${nr}, and there is no such column.`,
        };
      Object.assign(parts, {
        [`op${nr}`]: read.op,
        [`a${nr}`]: read.a,
        [`b${nr}`]: read.b,
      });
    }
    const words = isSum && isSameText(row.answer, COUNTS) ? '' : row.answer;
    const read = readAnswerWords(words);
    if (read.answer.length > 120)
      return {
        problem: `${where}The answer is too long. The limit is 120 characters.`,
      };
    rules.push({ id: row.id, ...read, ...parts });
  }
  return { rules };
}

// The first column is there before it has a name.
const shown = ({ columns }) => Math.max(1, columns.length);
// "anything" is there in words, so a rule without conditions still looks like one.
const rulesOut = (set) =>
  set.rules.map((rule) => ({
    id: rule.id,
    ...Object.fromEntries(
      PLACES.map((nr, at) => [
        `c${nr}`,
        conditionWords(
          conditionAt(rule, at),
          set.columns[at]?.kind ?? 'number',
        ) || (at < shown(set) ? OPS.any.text : ''),
      ]),
    ),
    answer:
      isTotal(set) && !isFilled(rule.answer)
        ? COUNTS
        : answerWords(rule.answer, rule.answerKind),
  }));
const fieldsOut = (set) => ({
  ...set,
  // For a label nobody chose a total.
  total: isTotal(set) || set.total !== 'sum' ? set.total : '',
  otherwise: answerWords(set.otherwise, set.otherwiseKind),
});
// Quotes come on top of the limits.
const QUOTES = 2;
const conditionPart = (nr) => ({
  name: `condition ${nr}`,
  limit: 2 * 80 + 40,
});

// What both formats have: the fields without what goes elsewhere.
export function formatsFor({ fields, tables }) {
  const { otherwise, ...others } = fields;
  delete others.otherwiseKind;
  const own = {
    ...others,
    otherwise: { ...otherwise, limit: otherwise.limit + QUOTES },
  };
  const { answer } = tables.rules.parts;
  const rules = {
    ...tables.rules,
    parts: {
      c1: conditionPart(1),
      c2: conditionPart(2),
      c3: conditionPart(3),
      answer: { ...answer, limit: answer.limit + QUOTES },
    },
  };
  const { name, kind, cell } = tables.columns.parts;
  const last = (part) => ({ ...own[part], isLast: true });
  const { program, kind: what, total, add } = own;

  function settle(item, columns) {
    const read = readRules(item, columns);
    if (read.problem) return read;
    const { answer: words, answerKind } = readAnswerWords(item.otherwise);
    if (words.length > otherwise.limit)
      return {
        problem: `"Otherwise" is too long. The limit is ${otherwise.limit} characters.`,
      };
    return {
      ...item,
      columns,
      rules: read.rules,
      otherwise: words,
      otherwiseKind: isFilled(words) ? answerKind : 'empty',
    };
  }

  const csv = {
    fields: {
      program,
      kind: what,
      total,
      add,
      ...Object.fromEntries(
        PLACES.flatMap((nr) => [
          [`name${nr}`, { ...name, name: `column ${nr}` }],
          [`kind${nr}`, { ...kind, name: `kind ${nr}`, start: '' }],
          [`cell${nr}`, { ...cell, name: `cell ${nr}` }],
        ]),
      ),
      otherwise: last('otherwise'),
      keep: last('keep'),
      copies: last('copies'),
      sameCell: last('sameCell'),
      semicolon: last('semicolon'),
    },
    tables: { rules },
    forFiles: (set) => ({
      ...fieldsOut(set),
      ...Object.fromEntries(
        PLACES.flatMap((nr, at) =>
          ['name', 'kind', 'cell'].map((part) => [
            `${part}${nr}`,
            set.columns[at]?.[part] ?? '',
          ]),
        ),
      ),
      rules: rulesOut(set),
    }),
    settle(item) {
      const rest = { ...item };
      const columns = [];
      for (const nr of PLACES) {
        const row = {
          name: item[`name${nr}`],
          kind: item[`kind${nr}`],
          cell: item[`cell${nr}`],
        };
        for (const part of ['name', 'kind', 'cell'])
          delete rest[`${part}${nr}`];
        if (!Object.values(row).some(isFilled)) continue;
        if (columns.length < nr - 1)
          return {
            problem: `There is a column ${nr} without a column ${nr - 1}.`,
          };
        columns.push({
          id: `columns-${nr}`,
          ...row,
          kind: row.kind || 'number',
        });
      }
      return settle(rest, columns);
    },
  };

  const text = {
    fields: own,
    tables: {
      columns: tables.columns,
      rules: {
        ...rules,
        parts: {
          ...Object.fromEntries(
            PLACES.map((nr, at) => [
              `c${nr}`,
              {
                ...conditionPart(nr),
                isIn: (set) => at < shown(set),
                heading: ({ columns }) =>
                  columns[at]?.name.trim() || `Column ${nr}`,
              },
            ]),
          ),
          answer: rules.parts.answer,
        },
      },
    },
    forFiles: (set) => ({
      ...fieldsOut(set),
      rules: rulesOut(set),
    }),
    // The rules have the names of the columns on top, and "Answer" at the end.
    header(cells, { columns = [] }) {
      if (cells.length < 2 || !isSameText(cells.at(-1), 'answer'))
        return undefined;
      const names = columns.map(({ texts }) => texts.name ?? '');
      if (names.length === 0) names.push('');
      const free = names.map((own, at) => ({
        words: [isFilled(own) ? own : `Column ${at + 1}`, `Column ${at + 1}`],
        at,
      }));
      const places = [];
      for (const heading of cells.slice(0, -1)) {
        const found = [0, 1]
          .map((which) =>
            free.findIndex(({ words }) => isSameText(words[which], heading)),
          )
          .find((index) => index !== -1);
        if (found === undefined)
          return {
            problem: `"${short(heading)}" is above the rules, and isn't the name of a column.`,
          };
        const [{ at }] = free.splice(found, 1);
        places.push(`c${at + 1}`);
      }
      return { table: 'rules', places: [...places, 'answer'] };
    },
    settle: (item) => settle(item, item.columns),
  };
  return { csv, text };
}

// Q1 and TAX2027 are cells too, so the preview says how each was read.
export function aboutAnswers(set) {
  const all = [
    ...set.rules,
    { answer: set.otherwise, answerKind: set.otherwiseKind },
  ];
  const cells = all
    .filter(({ answerKind }) => answerKind === 'cell')
    .map(({ answer }) => answer.trim());
  const names = [...new Set(cells)];
  return names.length > 0
    ? names.map((one) => `${one}, a cell`).join('. ') + '.'
    : null;
}
