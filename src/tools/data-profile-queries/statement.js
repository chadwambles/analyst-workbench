// Reads the columns out of a CREATE TABLE statement. Rule R9 in
// specs/data-profile-queries.md.

import { readType } from './types.js';

const TOKENS = [
  ['space', /\s+/y],
  ['comment', /--[^\n]*|\/\*[^]*?\*\/|#(?=\s)[^\n]*/y],
  ['escaped', /E?'(?:[^'\\]|''|\\[^])*'/iy],
  ['text', /[NBX]?'(?:[^']|'')*'/iy],
  ['array', /\[\d*\]/y],
  ['quoted', /"(?:[^"]|"")+"|`(?:[^`]|``)+`|\[(?:[^\]]|\]\])+\]/y],
  ['word', /[\p{L}\p{N}_#@$]+/uy],
  ['mark', /[^]/y],
];

// [{ kind, raw, word, line }]. word is in lowercase, and null for text and for
// a name in quotes.
function tokenize(text, database) {
  const tokens = [];
  let at = 0;
  let line = 1;
  while (at < text.length) {
    for (const [kind, form] of TOKENS) {
      form.lastIndex = at;
      const raw = form.exec(text)?.[0];
      if (!raw) continue;
      // Only MySQL, and E'' elsewhere, give a backslash a meaning.
      if (kind === 'escaped' && database !== 'mysql' && raw[0] === "'")
        continue;
      // int[3] is a type. In other places, [2024] is a name.
      const before = tokens.at(-1);
      const isAfterType = before && !['(', ',', '.'].includes(before.word);
      if (kind === 'array' && !isAfterType) continue;
      if (kind !== 'space' && kind !== 'comment') {
        const isWord = kind === 'word' || kind === 'mark';
        const word = isWord ? raw.toLowerCase() : null;
        tokens.push({ kind, raw, word, line });
      }
      line += raw.split('\n').length - 1;
      at += raw.length;
      break;
    }
  }
  return tokens;
}

const START =
  /^[ \t]*create\s+(?:or\s+replace\s+)?(?:(?:global|local|temporary|temp|unlogged|external|foreign)\s+)*table\b/im;
export const isStatement = (text) => START.test(text);

// How many brackets are open at each token, not counting the token itself.
function withDepth(tokens) {
  let depth = 0;
  return tokens.map((token) => {
    if (token.word === ')') depth -= 1;
    const item = { ...token, depth };
    if (token.word === '(') depth += 1;
    return item;
  });
}

// Splits at the commas that are not inside brackets.
function splitParts(tokens) {
  const parts = [[]];
  for (const token of withDepth(tokens)) {
    if (token.word === ',' && token.depth === 0) parts.push([]);
    else parts.at(-1).push(token);
  }
  return parts.filter((part) => part.length > 0);
}

const isName = ({ kind }) => kind === 'word' || kind === 'quoted';

// These start a line about the table.
const RULES = new Set(
  'constraint primary foreign unique check exclude like'.split(' '),
);
// So do these, but they can also be the name of a column.
const INDEX_WORDS = new Set('key index fulltext spatial'.split(' '));
const INDEX_PARTS = new Set(
  'key index using btree hash unique clustered nonclustered'.split(' '),
);
function isRule(part) {
  const [{ word }, second] = part;
  if (RULES.has(word)) return true;
  if (word === 'period') return second?.word === 'for';
  if (!INDEX_WORDS.has(word)) return false;
  // KEY by_date (placed_at), and not a column: key varchar(20).
  const open = part.findIndex((one) => one.word === '(');
  const inside = part[open + 1];
  const names = part.slice(1, open).filter((one) => !INDEX_PARTS.has(one.word));
  return (
    open !== -1 &&
    names.length <= 1 &&
    isName(inside) &&
    !/^\d/.test(inside.raw)
  );
}

// These end the type of a column.
const AFTER_TYPE = new Set(
  `not null default primary key unique references check constraint collate
  generated identity auto_increment autoincrement comment on as charset sparse
  rowguidcol encrypted storage compression visible invisible masked`.split(
    /\s+/,
  ),
);

const findPair = (tokens, first, second) =>
  tokens.findIndex(
    ({ word, depth }, index) =>
      word === first && depth === 0 && tokens[index + 1]?.word === second,
  );

function readColumn([name, ...rest], database) {
  const flat = withDepth(rest);
  const end = flat.findIndex(
    ({ word, depth }, index) =>
      depth === 0 &&
      (AFTER_TYPE.has(word) ||
        (index > 0 && word === 'character' && flat[index + 1]?.word === 'set')),
  );
  const type = end === -1 ? flat : flat.slice(0, end);
  const others = end === -1 ? [] : flat.slice(end);
  // Only the last part of dbo.int, and without the quotes of [int].
  const dot = type.findLastIndex(({ word, depth }) => !depth && word === '.');
  const typeName = type
    .slice(dot + 1)
    .map(({ kind, raw }) => (kind === 'quoted' ? raw.slice(1, -1) : raw))
    .join(' ')
    .replace(/ ?([(),[\]]) ?/g, '$1');
  const isKey = findPair(others, 'primary', 'key') !== -1;
  const isRequired = findPair(others, 'not', 'null') !== -1;
  const known = (isKey ? 2 : 0) + (isRequired ? 2 : 0);
  const isNull = others.length === 1 && others[0].word === 'null';
  return {
    name: name.raw,
    line: name.line,
    type: readType(typeName, database) ?? 'other',
    typeName,
    needed: isKey ? 'key' : isRequired ? 'required' : 'optional',
    hasMore: others.length > known && !isNull,
  };
}

// The names in PRIMARY KEY (order_id, line), or null for another rule.
function readKey(part) {
  const start = findPair(withDepth(part), 'primary', 'key');
  if (start === -1) return null;
  const rest = part.slice(start);
  const open = rest.findIndex(({ word }) => word === '(');
  if (open === -1) return [];
  const list = withDepth(rest.slice(open));
  const close = list.findIndex(({ word, depth }) => word === ')' && !depth);
  return splitParts(list.slice(1, close)).map(([first]) => first);
}

const bareName = ({ kind, raw }) =>
  (kind === 'quoted' ? raw.slice(1, -1) : raw).toLowerCase();

// The keys that come after the statement, as pg_dump writes them:
// ALTER TABLE ONLY sales.orders ADD CONSTRAINT x PRIMARY KEY (order_id);
function readLaterKeys(tokens, name) {
  const statements = [];
  for (const token of tokens) {
    if (token.word === 'alter') statements.push([]);
    else if (token.word === ';') statements.push(null);
    else statements.at(-1)?.push(token);
  }
  return statements.filter(Boolean).flatMap((statement) => {
    const words = statement.filter(
      ({ word }) => !['table', 'only', 'if', 'exists'].includes(word),
    );
    const named = words.map(({ raw }) => raw).join('');
    const isThis = named.toLowerCase().startsWith(name.toLowerCase());
    const next = named.slice(name.length);
    return isThis && /^(add|with)/i.test(next) ? (readKey(words) ?? []) : [];
  });
}

// Returns { name, columns: [{ name, line, type, typeName, needed }], skipped },
// or { problem } in words. name is the table's, as typed. skipped is true if
// something else was in there, such as a default.
export function readStatement(text, database) {
  const start = text.search(START);
  const before = text.slice(0, start).split('\n').length - 1;
  const tokens = tokenize(text.slice(start), database).map((token) => ({
    ...token,
    line: token.line + before,
  }));
  if ((text.slice(start).match(new RegExp(START, 'gim')) ?? []).length > 1) {
    return { problem: 'Paste one CREATE TABLE statement at a time.' };
  }
  let at = tokens.findIndex(({ word }) => word === 'table') + 1;
  if (tokens[at]?.word === 'if') at += 3; // if not exists
  const open = tokens.findIndex(({ word }, i) => i >= at && word === '(');
  const nameTokens = tokens.slice(at, open === -1 ? undefined : open);
  const isNamed =
    nameTokens.length > 0 &&
    nameTokens.every((token) => isName(token) || token.word === '.') &&
    nameTokens.every((token, i) => (token.word === '.') === (i % 2 === 1));
  if (open === -1 || !isNamed) {
    return { problem: 'The statement has no list of columns.' };
  }
  const body = withDepth(tokens.slice(open));
  const close = body.findIndex(({ word, depth }) => word === ')' && !depth);
  if (close === -1) {
    return { problem: 'The end of the statement is missing.' };
  }
  const name = nameTokens.map(({ raw }) => raw).join('');
  const after = body.slice(close + 1);
  const columns = [];
  const keys = new Set(readLaterKeys(after, name).map(bareName));
  let skipped = after.some(({ word }) => word !== ';');
  for (const part of splitParts(body.slice(1, close))) {
    if (isRule(part)) {
      const names = readKey(part);
      if (names) names.forEach((name) => keys.add(bareName(name)));
      else skipped = true;
    } else if (!isName(part[0])) {
      return { problem: `Line ${part[0].line} can't be read as a column.` };
    } else {
      const { hasMore, ...column } = readColumn(part, database);
      if (hasMore) skipped = true;
      columns.push({ ...column, bare: bareName(part[0]) });
    }
  }
  return {
    name,
    columns: columns.map(({ bare, ...column }) => ({
      ...column,
      needed: keys.has(bare) ? 'key' : column.needed,
    })),
    skipped,
  };
}
