// Cuts a query into words, names, numbers, signs and texts, without comments, and
// puts what is in brackets, and in a CASE, inside one piece. Rule R8 in
// specs/query-checker.md, and R11 in specs/sql-translator.md.
//
// A piece: { kind, text, line, at, end }. at and end: its place in the query. kind: 'word' (text is in capitals), 'name' (it had
// quotes), 'number', 'text', 'sign', or 'group' and 'case', which have inside: [piece].
// One that never closes has no end.

const WORD = /[\p{L}_@#][\p{L}\p{M}\p{N}_@#$]*/uy;
const NUMBER = /(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/iy;
const SIGN = /::|<=>|<>|!=|<=|>=|=>|->>|->|\|\||[^\s]/uy;
const TAG = /\$(?:[\p{L}_][\p{L}\p{N}_]*)?\$/uy;
// Letters that belong to the text behind them, as in N'text'.
const PREFIX = /[NEBX](?=')/iy;

const matchAt = (pattern, text, at) => {
  pattern.lastIndex = at;
  return pattern.exec(text)?.[0];
};

// The place behind the closing quote, or -1. Two in a row are one inside the text.
function endOfQuote(text, from, close, hasBackslash) {
  for (let at = from; at < text.length; at += 1) {
    if (hasBackslash && text[at] === '\\') at += 1;
    else if (text[at] === close) {
      if (text[at + 1] !== close) return at + 1;
      at += 1;
    }
  }
  return -1;
}

function endOfComment(text, from, canNest) {
  let depth = 1;
  for (let at = from; at < text.length; at += 1) {
    if (text.startsWith('*/', at)) {
      depth -= 1;
      at += 1;
      if (depth === 0) return at + 1;
    } else if (canNest && text.startsWith('/*', at)) {
      depth += 1;
      at += 1;
    }
  }
  return -1;
}

const endOfLine = (text, from) => {
  const end = text.indexOf('\n', from);
  return end === -1 ? text.length : end;
};

// MySQL and E'...' have a sign in front of a quote that belongs to the text.
const withoutSigns = (words) => words.replace(/\\(['"\\])/g, '$1');

// The kind of thing in quotes that starts here: { kind, what, end, from }.
function quotedAt(text, at, database, keepsRun) {
  const isMySql = database === 'mysql';
  const char = text[at];
  const quoted = (kind, close, backslash = false) => ({
    kind,
    what: 'quote',
    from: at + 1,
    end: endOfQuote(text, at + 1, close, backslash),
  });
  if (text.startsWith('/*', at)) {
    // MySQL runs what is in this one, so it is a part that nothing here can read.
    const isRun = keepsRun && isMySql && text[at + 2] === '!';
    return {
      ...(isRun && { kind: 'sign', from: at }),
      what: 'comment',
      end: endOfComment(text, at + 2, !isMySql),
    };
  }
  if (char === "'") return quoted('text', "'", isMySql);
  if (char === '"') return quoted(isMySql ? 'text' : 'name', '"', isMySql);
  if (char === '`') return quoted('name', '`');
  if (char === '[' && database === 'sqlserver') return quoted('name', ']');
  if (char === '$' && database === 'postgresql') {
    const tag = matchAt(TAG, text, at);
    if (!tag) return null;
    const close = text.indexOf(tag, at + tag.length);
    return {
      kind: 'text',
      what: 'quote',
      from: at + tag.length,
      close: tag.length,
      end: close === -1 ? -1 : close + tag.length,
    };
  }
  return null;
}

// { pieces, open }. open: { what, line } for a quote or a comment that never closes.
function cut(text, database, keepsRun) {
  const pieces = [];
  let line = 1;
  let at = 0;
  // Goes on to end, and counts the lines on the way.
  const goTo = (end) => {
    for (; at < end; at += 1) if (text[at] === '\n') line += 1;
  };
  const add = (kind, words) => {
    const end = at + words.length;
    pieces.push({ kind, text: words, line, at, end });
    goTo(end);
  };
  while (at < text.length) {
    if (/\s/.test(text[at])) {
      goTo(at + 1);
      continue;
    }
    if (
      (database === 'mysql'
        ? /^--(?:[\s\p{Cc}]|$)/u.test(text.slice(at, at + 3))
        : text.startsWith('--', at)) ||
      (database === 'mysql' && text[at] === '#')
    ) {
      goTo(endOfLine(text, at));
      continue;
    }
    const start = at;
    const prefix = matchAt(PREFIX, text, at);
    if (prefix) at += 1;
    const quoted = quotedAt(text, at, database, keepsRun);
    if (quoted) {
      const { kind, what, from, close = 1, end: closed } = quoted;
      const isE = prefix?.toUpperCase() === 'E' && database === 'postgresql';
      const end = isE ? endOfQuote(text, from, "'", true) : closed;
      if (end === -1) return { pieces, open: { what, line } };
      if (kind) {
        const inside = text.slice(from, kind === 'sign' ? end : end - close);
        const hasSigns = kind === 'text' && (isE || database === 'mysql');
        const words = hasSigns ? withoutSigns(inside) : inside;
        pieces.push({ kind, text: words, line, at: start, end });
      }
      goTo(end);
      continue;
    }
    const number = matchAt(NUMBER, text, at);
    const word = matchAt(WORD, text, at);
    if (word) {
      const end = at + word.length;
      pieces.push({ kind: 'word', text: word.toUpperCase(), line, at, end });
      goTo(end);
    } else if (number) add('number', number);
    else add('sign', matchAt(SIGN, text, at));
  }
  return { pieces };
}

// Brackets inside brackets that are read one by one. Nobody writes more by hand.
const MOST_DEEP = 200;

const VERBS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'];
// A verb behind one of these goes on with the same statement.
const GOES_ON =
  /^(?:UNION|ALL|EXCEPT|INTERSECT|DISTINCT|THEN|FOR|ON|DO|KEY|AS|OF|OR|BEFORE|AFTER|EXPLAIN|ANALYZE|GRANT)$/;
// These are complete without a verb.
const STARTS =
  /^(?:SET|USE|GO|DECLARE|BEGIN|END|COMMIT|EXEC|EXECUTE|PRINT|IF|ELSE|WHILE|TRUNCATE|DROP|CREATE|ALTER)$/;
const HOLDS_STEPS = /^(?:PROC|PROCEDURE|FUNCTION|TRIGGER)$/;

// Whether a procedure starts here. The steps in it come behind AS.
const isProcedure = (pieces) =>
  pieces
    .slice(0, 5)
    .some(({ kind, text }) => kind === 'word' && HOLDS_STEPS.test(text));

// In SQL Server many people leave out the ";". So a verb at the start of a line starts
// a new statement, when the one before it had all it needs.
function apart(pieces) {
  // Its UPDATE and DELETE are for the rows that match.
  if (pieces[0]?.text === 'MERGE') return [pieces];
  const hasSteps = isProcedure(pieces);
  const lists = [[]];
  let isWhole = STARTS.test(pieces[0]?.text);
  pieces.forEach((piece, index) => {
    const before = pieces[index - 1];
    const isVerb = piece.kind === 'word' && VERBS.includes(piece.text);
    const [{ text: first } = {}] = lists.at(-1);
    const goesOn =
      !before ||
      // IF @x = 1 DELETE ... is on one line.
      (before.line === piece.line && !STARTS.test(first)) ||
      // SET NOCOUNT ON ends there.
      (before.kind === 'word' &&
        GOES_ON.test(before.text) &&
        !(before.text === 'ON' && first === 'SET') &&
        !(before.text === 'AS' && hasSteps)) ||
      before.kind === 'sign';
    if (isVerb && isWhole && !goesOn) {
      lists.push([]);
      isWhole = false;
    }
    // INSERT goes on with its values, or with a SELECT.
    if (isVerb && piece.text !== 'INSERT') isWhole = true;
    if (piece.text === 'VALUES') isWhole = true;
    lists.at(-1).push(piece);
  });
  return lists;
}

// The statements, each a list of pieces: { statements, open: [{ what, line }],
// closed: [line] }.
// keepsRun: what is in MySQL's /*! ... */ is a part too.
export function readQuery(text, database, { keepsRun = false } = {}) {
  const { pieces, open } = cut(text, database, keepsRun);
  const statements = [[]];
  const closed = [];
  const opened = [];
  // What is being filled: [{ kind, inside, line }], the statement first.
  let path = [{ inside: statements[0] }];
  let deeper = 0;
  const endCases = () => {
    while (path.at(-1).kind === 'case') path.pop();
  };
  for (const piece of pieces) {
    const { kind, text: words, line } = piece;
    const isSign = (sign) => kind === 'sign' && words === sign;
    const isWord = (word) => kind === 'word' && words === word;
    if (isSign(';')) {
      // Nothing in brackets has one, so whatever is open stays open.
      opened.push(...path.filter((one) => one.kind === 'group'));
      statements.push([]);
      path = [{ inside: statements.at(-1) }];
      deeper = 0;
    } else if (isSign(')') && deeper > 0) {
      deeper -= 1;
    } else if (isSign('(') && path.length > MOST_DEEP) {
      deeper += 1;
    } else if (isSign(')')) {
      endCases();
      if (path.length > 1) path.pop().end = piece.end;
      else closed.push(line);
    } else if (isWord('END') && path.at(-1).kind === 'case') {
      path.pop().end = piece.end;
    } else if (isSign('(') || isWord('CASE')) {
      const group = {
        kind: isWord('CASE') ? 'case' : 'group',
        inside: [],
        line,
        at: piece.at,
      };
      path.at(-1).inside.push(group);
      path.push(group);
    } else path.at(-1).inside.push(piece);
  }
  opened.push(...path.filter((one) => one.kind === 'group'));
  return {
    statements: statements.filter((list) => list.length > 0).flatMap(apart),
    closed,
    // After an open quote it can't be known which brackets close.
    open: open
      ? [open]
      : opened.map(({ line }) => ({ what: 'parenthesis', line })),
  };
}
