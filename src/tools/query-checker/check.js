// Finds the traps in a query. Rules R8 and R9 in specs/query-checker.md.
import { isFilled } from '../../lib/sheet/work.js';
import { toText } from '../../lib/sql/lines.js';
import { readQuery } from '../../lib/sql/read.js';
import { CLOSED, NOT_SQL, openTrap, orderOf, trapFor } from './traps.js';

const isWord = (piece, ...words) =>
  piece?.kind === 'word' && (words.length === 0 || words.includes(piece.text));
const isSign = (piece, ...signs) =>
  piece?.kind === 'sign' && signs.includes(piece.text);
const isGroup = (piece) => piece?.kind === 'group';
const isQuery = (piece) =>
  isGroup(piece) && isWord(piece.inside[0], 'SELECT', 'WITH');

const VERBS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'MERGE', 'REPLACE'];
// Words that start a part of a query. JOIN and ON belong to FROM.
const CLAUSES = [
  'SELECT',
  'FROM',
  'INTO',
  'WHERE',
  'GROUP',
  'HAVING',
  'ORDER',
  'LIMIT',
  'OFFSET',
  'FETCH',
  'WINDOW',
  'SET',
  'VALUES',
  'RETURNING',
];
const JOINS = ['JOIN', 'LEFT', 'RIGHT', 'FULL', 'INNER', 'CROSS', 'NATURAL'];
// Words that are no name of a column, next to a sign.
const NO_COLUMN =
  /^(?:[@:].*|NULL|TRUE|FALSE|CURRENT_\w+|DATE|TIMESTAMP|INTERVAL|ANY|ALL|SOME|NOT|SELECT)$/;

// LEFT(name, 3) is a function.
const isJoin = (piece, next) =>
  isWord(piece, ...JOINS) && !(isGroup(next) && isWord(piece, 'LEFT', 'RIGHT'));

const splitAt = (pieces, isEnd) =>
  pieces.reduce(
    (lists, piece) => {
      if (isEnd(piece)) lists.push([]);
      else lists.at(-1).push(piece);
      return lists;
    },
    [[]],
  );
const byComma = (pieces) => splitAt(pieces, (piece) => isSign(piece, ','));

// The parts of one query: { [word]: pieces behind it }.
function clausesOf(pieces) {
  const clauses = {};
  let word = '';
  pieces.forEach((piece, index) => {
    // In "IS DISTINCT FROM" it starts nothing.
    const isPlain =
      isWord(piece, 'FROM') &&
      isWord(pieces[index - 1], 'DISTINCT') &&
      !isWord(pieces[index - 2], 'SELECT');
    // A column can be called "offset" or "values".
    const isColumn = isSign(pieces[index - 1], '.');
    if (isWord(piece, ...CLAUSES) && !isPlain && !isColumn) {
      word = piece.text;
      clauses[word] ??= [];
    } else (clauses[word] ??= []).push(piece);
  });
  return clauses;
}

// Every list of pieces inside these, but not in queries of their own.
function listsIn(pieces) {
  return [
    pieces,
    ...pieces
      .filter((piece) => piece.inside && !isQuery(piece))
      .flatMap(({ inside }) => listsIn(inside)),
  ];
}

const isColumn = (piece) =>
  piece?.kind === 'name' ||
  (piece?.kind === 'word' && !NO_COLUMN.test(piece.text)) ||
  (isGroup(piece) && !isQuery(piece) && piece.inside.some(isColumn));

// Which ANDs belong to a BETWEEN.
function betweenAnds(pieces) {
  const ands = new Map();
  let open = null;
  pieces.forEach((piece, index) => {
    if (isWord(piece, 'BETWEEN')) open = index;
    else if (isWord(piece, 'AND') && open !== null) {
      ands.set(index, open);
      open = null;
    }
  });
  return ands;
}

// 7. An OR next to an AND.
function mixedOr(pieces) {
  const ands = betweenAnds(pieces);
  const hasAnd = pieces.some(
    (piece, index) => isWord(piece, 'AND') && !ands.has(index),
  );
  return hasAnd ? pieces.find((piece) => isWord(piece, 'OR')) : undefined;
}

const ONLY_DATE =
  /^\s*(?:\d{4}-\d{1,2}-\d{1,2}|\d{8}|\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{4}\/\d{1,2}\/\d{1,2})\s*$/;
const SETS = ['UNION', 'INTERSECT', 'EXCEPT'];
const ENDS_VALUE = [
  ...SETS,
  'AND',
  'OR',
  'THEN',
  'ELSE',
  'WHEN',
  'AS',
  'ON',
  'IS',
];

const isDateCast = (inside) =>
  isWord(inside.at(-1), 'DATE') || isWord(inside[0], 'DATE');

// 4. Whether the last day of a range has no time.
function isShortRange(pieces, and, between) {
  const behind = pieces.slice(and + 1);
  const end = behind.findIndex(
    (piece) =>
      isWord(piece, ...ENDS_VALUE, ...CLAUSES, ...JOINS) || isSign(piece, ','),
  );
  let value = end === -1 ? behind : behind.slice(0, end);
  if (isWord(value[0], 'DATE')) value = value.slice(1);
  if (isSign(value.at(-2), '::') && isWord(value.at(-1), 'DATE')) {
    value = value.slice(0, -2);
  }
  if (
    isWord(value[0], 'CAST') &&
    isGroup(value[1]) &&
    isDateCast(value[1].inside)
  ) {
    value = value[1].inside.slice(0, -2);
  }
  const [last] = value;
  if (
    value.length !== 1 ||
    last.kind !== 'text' ||
    !ONLY_DATE.test(last.text)
  ) {
    return false;
  }
  const front = isWord(pieces[between - 1], 'NOT') ? between - 2 : between - 1;
  const [name, piece] = [pieces[front - 1], pieces[front]];
  const isDate =
    (isSign(name, '::') && isWord(piece, 'DATE')) ||
    (isGroup(piece) &&
      (isWord(name, 'DATE', 'TO_DATE', 'DATE_TRUNC', 'TRUNC') ||
        (isWord(name, 'CAST', 'TRY_CAST', 'CONVERT', 'TRY_CONVERT') &&
          isDateCast(piece.inside))));
  return !isDate;
}

const isFraction = (piece) =>
  piece.kind === 'number' && !/^\d+$/.test(piece.text);
const WHOLE_TYPES = [
  'INT',
  'INTEGER',
  'BIGINT',
  'SMALLINT',
  'TINYINT',
  'SIGNED',
];

// Whether pieces are one or more whole numbers with + - * / between them.
function isWhole(pieces) {
  if (pieces.length === 0) return false;
  let isValue = false;
  for (let index = 0; index < pieces.length; index += 1) {
    const piece = pieces[index];
    const next = pieces[index + 1];
    if (isSign(piece, '+', '-', '*', '/', '%')) isValue = false;
    else if (isValue) {
      // What can come behind a COUNT.
      if (isWord(piece, 'FILTER', 'OVER') && isGroup(next)) index += 1;
      else if (isSign(piece, '::') && isWord(next, ...WHOLE_TYPES)) index += 1;
      else return false;
    } else {
      if (
        isWord(piece, 'COUNT', 'COUNT_BIG', 'SUM', 'NULLIF') &&
        isGroup(next)
      ) {
        if (isWord(piece, 'SUM') && !isWholeCase(next.inside)) return false;
        if (isWord(piece, 'NULLIF') && !isWhole(byComma(next.inside)[0])) {
          return false;
        }
        index += 1;
      } else if (isGroup(piece)) {
        if (!isWhole(piece.inside)) return false;
      } else if (piece.kind !== 'number' || isFraction(piece)) return false;
      isValue = true;
    }
  }
  return isValue;
}

// CASE WHEN ... THEN 1 ELSE 0 END
function isWholeCase(pieces) {
  if (pieces.length !== 1 || pieces[0].kind !== 'case') return false;
  const values = [];
  let isIn = false;
  for (const piece of pieces[0].inside) {
    if (isWord(piece, 'THEN', 'ELSE')) {
      isIn = true;
      values.push([]);
    } else if (isWord(piece, 'WHEN')) isIn = false;
    else if (isIn) values.at(-1).push(piece);
  }
  return values.every(
    (value) =>
      value.length === 1 &&
      (isWord(value[0], 'NULL') ||
        (value[0].kind === 'number' && !isFraction(value[0]))),
  );
}

const ENDS_SUM = [
  ...ENDS_VALUE,
  ...CLAUSES,
  ...JOINS,
  'BETWEEN',
  'IN',
  'LIKE',
  'NOT',
  'DISTINCT',
  'BY',
  'ASC',
  'DESC',
  'UNION',
  'END',
];
const endsSum = (piece) =>
  isWord(piece, ...ENDS_SUM) ||
  isSign(piece, ',', '=', '<', '>', '<=', '>=', '<>', '!=', '+', '-', '||');

// The pieces around a "/" that are multiplied or divided with each other.
function aroundDivision(pieces, at) {
  let from = at;
  while (from > 0 && !endsSum(pieces[from - 1])) from -= 1;
  const rest = pieces.slice(at + 1);
  const end = rest.findIndex(
    (piece) => endsSum(piece) || isSign(piece, '*', '/', '%'),
  );
  return [pieces.slice(from, at), end === -1 ? rest : rest.slice(0, end)];
}

const holdsNullif = (piece) =>
  isWord(piece, 'NULLIF') || Boolean(piece.inside?.some(holdsNullif));

const isAllNumbers = ({ inside }) =>
  inside.every(
    (piece) =>
      piece.kind === 'number' ||
      piece.kind === 'sign' ||
      (isGroup(piece) && isAllNumbers(piece)),
  );

// 8. What is behind a "/" can be 0.
function canBeZero(behind) {
  const [first, second] = isSign(behind[0], '-', '+')
    ? behind.slice(1)
    : behind;
  if (!first) return false;
  if (first.kind === 'number') return Number(first.text) === 0;
  // Whoever writes a CASE there has thought of it.
  if (first.kind === 'case') return false;
  if (isGroup(first) && isAllNumbers(first)) {
    return first.inside.some((one) => isNone(one));
  }
  if (isGroup(first)) return !holdsNullif(first);
  return !(isWord(first, 'NULLIF') || (isGroup(second) && holdsNullif(second)));
}

const GIVES = /^(?:SET|UPDATE|DECLARE|EXEC|EXECUTE|PROCEDURE|PROC|FUNCTION)$/;
const COMPARES = /^(?:WHERE|AND|OR|ON|HAVING|WHEN|IF|NOT|SELECT)$/;

// 3. Whether the "=" at this place gives a value, as in SET a = NULL. The nearest word
// in front of it says so.
function isGiven(pieces, at, database) {
  const words = pieces.slice(0, at).filter((piece) => isWord(piece));
  const nearest = words.findLast(
    ({ text }) => GIVES.test(text) || COMPARES.test(text),
  );
  if (!nearest) return false;
  return (
    GIVES.test(nearest.text) ||
    // SELECT total = NULL names a column there.
    (nearest.text === 'SELECT' && database === 'sqlserver')
  );
}

const SAFE = ['COALESCE', 'IFNULL', 'ISNULL', 'NVL'];

// The tables in FROM: [{ names, line, isLeft, isMade }], with what each can be called.
// isMade: a function or a LATERAL, which goes by the tables in front of it.
function tablesIn(from) {
  const tables = [];
  let isLeft = false;
  let isNext = true;
  for (let index = 0; index < from.length; index += 1) {
    const piece = from[index];
    if (isJoin(piece, from[index + 1]) && isWord(piece, 'LEFT')) isLeft = true;
    else if (isWord(piece, 'RIGHT', 'FULL', 'INNER', 'CROSS')) isLeft = false;
    if (isWord(piece, 'JOIN')) isNext = true;
    else if (isSign(piece, ',')) {
      isNext = true;
      isLeft = false;
    } else if (isNext && !isWord(piece, ...JOINS, 'OUTER', 'ONLY', 'APPLY')) {
      const isMade =
        isWord(piece, 'LATERAL') ||
        (!isGroup(piece) && isGroup(from[index + 1]));
      let last = piece;
      while (isSign(from[index + 1], '.')) {
        index += 2;
        last = from[index];
      }
      if (isWord(last, 'LATERAL')) index += 1;
      const alias = isWord(from[index + 1], 'AS')
        ? from[index + 2]
        : from[index + 1];
      const hasAlias =
        alias?.kind === 'name' ||
        (alias?.kind === 'word' &&
          !isWord(alias, 'ON', 'USING', 'WITH', ...JOINS));
      tables.push({
        name: (hasAlias ? alias : last)?.text?.toUpperCase(),
        line: piece.line,
        isLeft,
        isMade,
      });
      isNext = false;
      isLeft = false;
    } else if (isWord(piece, 'ON', 'USING')) isLeft = false;
  }
  return tables;
}

// 5. The first use in WHERE of a column of this table that takes out its empty rows,
// or undefined. With an OR, every side has to take them out.
function undoneBy(name, where) {
  const sides = splitAt(where, (piece) => isWord(piece, 'OR')).map((side) => {
    for (const [index, piece] of side.entries()) {
      const isOurs =
        ['word', 'name'].includes(piece.kind) &&
        piece.text.toUpperCase() === name &&
        isSign(side[index + 1], '.') &&
        // In dbo.orders.status it is the one in the middle.
        !isSign(side[index + 3], '.');
      if (isOurs) {
        const [is, empty] = side.slice(index + 3, index + 5);
        if (!(isWord(is, 'IS') && isWord(empty, 'NULL', 'DISTINCT'))) {
          return piece;
        }
      }
      const isSafe = isQuery(piece) || isWord(side[index - 1], ...SAFE);
      const use = piece.inside && !isSafe && undoneBy(name, piece.inside);
      if (use) return use;
    }
    return undefined;
  });
  return sides.every(Boolean) ? sides[0] : undefined;
}

const sameColumns = (where) =>
  listsIn(where).flatMap((list) =>
    list.filter(
      (piece, index) =>
        isSign(piece, '=') &&
        isColumn(list[index - 1]) &&
        isColumn(list[index + 1]),
    ),
  ).length;

// What stands behind SELECT, without DISTINCT and TOP: { items, top, isDistinct }.
function selectOf(select) {
  let at = 0;
  const isDistinct = isWord(select[0], 'DISTINCT') && !isWord(select[1], 'ON');
  if (isWord(select[0], 'DISTINCT', 'ALL')) at += 1;
  let top;
  if (
    isWord(select[at], 'TOP') &&
    select[at + 1] &&
    !isSign(select[at + 1], ',', '.')
  ) {
    [top] = [select[at]];
    top = { line: top.line, number: select[at + 1] };
    at += 2;
    if (isWord(select[at], 'PERCENT')) at += 1;
    if (isWord(select[at], 'WITH')) at += 2;
  }
  return { items: byComma(select.slice(at)), top, isDistinct };
}

const isNone = (piece) => {
  const number = isGroup(piece) ? piece.inside[0] : piece;
  return number?.kind === 'number' && Number(number.text) === 0;
};

// NOT IN, and also NOT o.id IN. The place of the IN, or -1.
function inBehind(pieces, at) {
  let place = at + 1;
  if (!isWord(pieces[place], 'IN')) {
    while (isSign(pieces[place + 1], '.')) place += 2;
    place += 1;
  }
  return isWord(pieces[place], 'IN') ? place : -1;
}

export function trapsIn(text, database) {
  const { statements, open, closed } = readQuery(text, database);
  const found = [];
  const add = (id, piece, verb) => found.push({ id, line: piece.line, verb });

  // Traps in the words themselves, at any place. isCase: somewhere in a CASE.
  function checkPieces(pieces, isCase) {
    const ands = betweenAnds(pieces);
    pieces.forEach((piece, index) => {
      const next = pieces[index + 1];
      const inAt = isWord(piece, 'NOT') ? inBehind(pieces, index) : -1;
      if (inAt !== -1) {
        const list = pieces[inAt + 1];
        const { inside = [] } = list ?? {};
        const isSafe = listsIn(inside).some((all) =>
          all.some(
            (one, at) =>
              isWord(one, 'IS') &&
              isWord(all[at + 1], 'NOT') &&
              isWord(all[at + 2], 'NULL'),
          ),
        );
        if (
          isQuery(list) ? !isSafe : inside.some((one) => isWord(one, 'NULL'))
        ) {
          add('notin', piece);
        }
      }
      if (isSign(piece, '=', '<>', '!=') && isWord(next, 'NULL')) {
        if (!isGiven(pieces, index, database)) add('null', piece);
      }
      if (ands.has(index) && isShortRange(pieces, index, ands.get(index))) {
        add('lastday', pieces[ands.get(index)]);
      }
      if (isSign(piece, '/')) {
        const [left, right] = aroundDivision(pieces, index);
        if (!isCase && canBeZero(pieces.slice(index + 1))) add('zero', piece);
        if (database !== 'mysql' && isWhole(left) && isWhole(right)) {
          add('whole', piece);
        }
      }
      if (piece.kind === 'case') {
        for (const [index_, part] of splitAt(piece.inside, (one) =>
          isWord(one, 'WHEN', 'THEN', 'ELSE'),
        ).entries()) {
          // A condition is between WHEN and THEN. The others hold no OR.
          if (index_ > 0) checkConditions(part);
        }
        checkPieces(piece.inside, true);
      } else if (
        isQuery(piece) ||
        isWord(piece.inside?.[0], 'UPDATE', 'DELETE')
      ) {
        checkQuery(piece.inside, isWord(pieces[index - 1], 'EXISTS'), isCase);
      } else if (piece.inside) {
        // Whoever writes IF(...) there has thought of it too.
        const isIf = isWord(pieces[index - 1], 'IF', 'IIF');
        checkPieces(piece.inside, isCase || isIf);
      }
    });
  }

  function checkConditions(pieces) {
    for (const list of listsIn(pieces.filter(({ kind }) => kind !== 'case'))) {
      const or = mixedOr(list.filter(({ kind }) => kind !== 'case'));
      if (or) add('andor', or);
    }
  }

  // One SELECT, UPDATE or DELETE, without its UNION. hasOrder: around all of them.
  function checkOne(pieces, isExists, hasOrder) {
    const {
      SELECT: select,
      FROM: from = [],
      WHERE: where = [],
      HAVING: having = [],
      LIMIT: limit,
      FETCH: fetch,
    } = clausesOf(pieces);
    checkConditions(where);
    checkConditions(having);
    // ON goes on until the next join.
    let on = null;
    from.forEach((piece, index) => {
      if (isJoin(piece, from[index + 1]) || isSign(piece, ',')) {
        if (on) checkConditions(on);
        on = null;
      } else if (isWord(piece, 'ON')) on = [];
      else on?.push(piece);
    });
    if (on) checkConditions(on);
    const tables = tablesIn(from);
    for (const { name } of tables.filter(({ isLeft }) => isLeft)) {
      const use = name && undoneBy(name, where);
      if (use) add('leftjoin', use);
    }
    if (!select) return;

    const commas = byComma(from).slice(1);
    const loose = commas.filter(
      ([first, second]) =>
        first && !isWord(first, 'LATERAL') && !isGroup(second),
    );
    if (loose.length > sameColumns(where)) add('nolink', loose[0][0]);

    const { items, top, isDistinct } = selectOf(select);
    const first = select[0] ?? pieces[0];
    if (
      isDistinct &&
      (commas.length > 0 || from.some((piece) => isWord(piece, 'JOIN')))
    ) {
      add('distinct', first);
    }
    if (!isExists) {
      const limited = [
        top && { line: top.line, number: top.number },
        limit && { line: lineOf(pieces, 'LIMIT'), number: limit[0] },
        fetch && { line: lineOf(pieces, 'FETCH'), number: fetch[1] },
      ].find(Boolean);
      const isAll = isWord(limited?.number, 'ALL');
      if (limited && !hasOrder && !isAll && !isNone(limited.number)) {
        add('limit', limited);
      }
      const star = items.find(
        (item) =>
          isSign(item.at(-1), '*') &&
          (item.length === 1 || isSign(item.at(-2), '.')),
      );
      const isNamed = from[0]?.text && ctes.has(from[0].text.toUpperCase());
      if (star && !isQuery(from[0]) && !isNamed) add('star', star.at(-1));
    }
  }

  // Names that the query itself makes, with WITH.
  const ctes = new Set();
  const nameQueries = (pieces) =>
    pieces.forEach((piece, index) => {
      if (isQuery(piece) && isWord(pieces[index - 1], 'AS')) {
        ctes.add(pieces[index - 2]?.text?.toUpperCase());
      }
    });

  // A statement, or a query in brackets.
  function checkQuery(pieces, isExists = false, isCase = false) {
    // EXPLAIN ANALYZE does what it explains.
    const isDone =
      isWord(pieces[0], 'EXPLAIN') &&
      listsIn(pieces.slice(0, 2))
        .flat()
        .some((one) => isWord(one, 'ANALYZE'));
    const start =
      isWord(pieces[0], 'WITH') || isDone
        ? pieces.findIndex((piece) => isWord(piece, ...VERBS))
        : 0;
    const verb = pieces[start];
    if (start !== 0) nameQueries(pieces);
    if (
      isWord(verb, 'UPDATE', 'DELETE') &&
      !pieces.some((piece) => isWord(piece, 'WHERE'))
    ) {
      add('nowhere', verb, verb.text);
    }
    const hasOrder = pieces.some(
      (piece, index) =>
        isWord(piece, 'ORDER') && isWord(pieces[index + 1], 'BY'),
    );
    pieces.forEach((piece, index) => {
      if (
        isWord(piece, 'UNION') &&
        !isWord(pieces[index + 1], 'ALL', 'DISTINCT')
      ) {
        add('union', piece);
      }
    });
    checkPieces(pieces, isCase);
    for (const part of splitAt(pieces.slice(Math.max(start, 0)), (piece) =>
      isWord(piece, ...SETS),
    )) {
      checkOne(part, isExists, hasOrder);
    }
  }

  const hasSql = (pieces) =>
    pieces.some(
      (piece) =>
        isWord(
          piece,
          'SELECT',
          'INSERT',
          'UPDATE',
          'DELETE',
          'MERGE',
          'WITH',
        ) ||
        (piece.inside && hasSql(piece.inside)),
    );
  statements.forEach((pieces) => checkQuery(pieces));
  return { found, open, closed, isSql: statements.some(hasSql) };
}

const lineOf = (pieces, word) =>
  pieces.find((piece) => isWord(piece, word)).line;

// A query is never changed, only replaced, so what was found for it stays true.
const known = new WeakMap();

// [{ line, id, name, why, check }], by line, and then in the order of the table in R9.
// what: the thing that stays open.
export function findingsOf(query) {
  if (!known.has(query)) known.set(query, findIn(query));
  return known.get(query);
}

function findIn({ database, lines }) {
  const text = toText(lines);
  const first = lines.findIndex((line) => isFilled(line.text)) + 1;
  if (first === 0) return [];
  const { found, open, closed, isSql } = trapsIn(text, database);
  const all = [
    ...open.map(({ what, line }) => ({ line, what, ...openTrap(what) })),
    ...closed.map((line) => ({ line, ...CLOSED })),
    ...(isSql || open.length > 0 ? [] : [{ line: first, ...NOT_SQL }]),
    ...found
      .map(({ id, line, verb }) => ({
        line,
        ...trapFor(id, verb),
      }))
      .sort((a, b) => orderOf(a.id) - orderOf(b.id)),
  ];
  return all
    .filter(
      ({ line, id }, index) =>
        all.findIndex((one) => one.line === line && one.id === id) === index,
    )
    .sort((a, b) => a.line - b.line);
}

export const openOf = (query) =>
  findingsOf(query).filter(({ line }) => !isFilled(query.lines[line - 1].why));
