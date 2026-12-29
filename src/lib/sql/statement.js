// Reads a statement into its parts, on top of the pieces from read.js. Rule R11 in
// specs/sql-translator.md. What it can't read becomes { kind: 'unread' } with its place
// in the query, and never a guess.
//
// Every part has at and end, its place in the text.
//
// A query: { kind: 'query', withs, body, order, limit, offset }
//   withs: [{ name, columns, query, isLoop }]
//   body: a select, or { kind: 'set', word, isAll, left, right }
//   order: [{ value, isDown, nulls }]   limit: { value, isPercent, isTies }
// A select: { kind: 'select', isDistinct, distinctOn, items, from, where, group, having }
//   items: [{ value, name }], where value can be { kind: 'star', table }
//   from: [{ join, table, on, using }], where join is null for the first one
//   table: { kind: 'table', name, alias }, { kind: 'query', ... , alias } or a call
// A value: column, text, number, word, call, case, sum, compare, and, or, not, in,
//   between, like, empty, exists, query, cast, window
// A change: { kind: 'insert' | 'update' | 'delete', ... }

const isWord = (piece, ...words) =>
  piece?.kind === 'word' && (words.length === 0 || words.includes(piece.text));
const isSign = (piece, ...signs) =>
  piece?.kind === 'sign' && signs.includes(piece.text);

// Words that a name without quotes can't be, because they start or join something.
const RESERVED = new Set(
  `SELECT FROM WHERE GROUP HAVING ORDER LIMIT OFFSET FETCH UNION INTERSECT EXCEPT ON
  USING JOIN INNER LEFT RIGHT FULL CROSS NATURAL AND OR NOT AS WHEN THEN ELSE END IN IS
  LIKE ILIKE BETWEEN EXISTS BY ASC DESC SET VALUES INTO RETURNING WINDOW WITH DISTINCT ALL
  FOR COLLATE CASE NULL TOP PIVOT UNPIVOT TABLESAMPLE QUALIFY LATERAL OUTER OPTION OUTPUT APPLY`
    .trim()
    .split(/\s+/),
);

// Values that are written as a word, without parentheses.
const NOW = {
  CURRENT_DATE: 'today',
  CURRENT_TIMESTAMP: 'now',
  LOCALTIMESTAMP: 'now',
  CURRENT_TIME: 'time',
};
const COMPARISONS = ['=', '<>', '!=', '<', '>', '<=', '>=', '<=>'];
// They add rows with subtotals.
const ROLLS = ['ROLLUP', 'CUBE'];
const SETS = ['UNION', 'INTERSECT', 'EXCEPT'];
const TYPE_BEFORE_TEXT = ['DATE', 'TIMESTAMP', 'TIMESTAMPTZ', 'TIME'];

class Unread extends Error {
  constructor(piece) {
    super('A part that is not read');
    this.piece = piece;
  }
}

// text: of the whole query. database: postgresql, sqlserver or mysql.
export function readStatement(pieces, text, database) {
  const raw = ({ at, end }) => text.slice(at, end ?? text.length);
  const nameOf = (piece) => (piece.kind === 'name' ? piece.text : raw(piece));

  // Reads one list of pieces, such as what is in parentheses. around: the piece they
  // are in, for the place of a part that is empty.
  function reader(list, around) {
    let place = 0;
    const last = list.at(-1);
    const peek = (more = 0) => list[place + more];
    const isDone = () => place >= list.length;
    const next = () => {
      const piece = list[place];
      if (!piece) throw new Unread(last ?? around);
      place += 1;
      return piece;
    };
    const stop = () => {
      throw new Unread(peek() ?? last ?? around);
    };
    const skip = (...words) => {
      if (!isWord(peek(), ...words)) return false;
      place += 1;
      return true;
    };
    const need = (...words) => skip(...words) || stop();
    const skipSign = (...signs) => {
      if (!isSign(peek(), ...signs)) return false;
      place += 1;
      return true;
    };
    // The place of what was read since from.
    const spot = (from) => ({
      at: list[from]?.at ?? around?.at ?? 0,
      end: list[place - 1]?.end ?? text.length,
      line: list[from]?.line ?? around?.line ?? 1,
    });
    const commas = (read) => {
      const all = [read()];
      while (skipSign(',')) all.push(read());
      return all;
    };

    // What it can't read, up to where something it knows can start again.
    function unread(from, isEnd) {
      // The first word can be one that something else ends at, as in OUTER APPLY.
      if (place === from) place += 1;
      while (!isDone() && !isEnd(peek())) place += 1;
      return { kind: 'unread', ...spot(from) };
    }
    // Tries to read a part. When that fails, the part as a whole is unread. addRest: for
    // what is left over behind a part that could be read, when that can stand alone.
    function attempt(read, isEnd, addRest) {
      const from = place;
      try {
        const part = read();
        if (isDone() || isEnd(peek())) return part;
        if (addRest) {
          addRest(unread(place, isEnd));
          return part;
        }
      } catch (problem) {
        if (!(problem instanceof Unread)) throw problem;
      }
      place = from;
      return unread(from, isEnd);
    }

    const isName = (piece) =>
      piece?.kind === 'name' ||
      (piece?.kind === 'word' && !RESERVED.has(piece.text));
    function name() {
      if (!isName(peek())) stop();
      return nameOf(next());
    }
    // "AS total", "total", or in SQL Server and MySQL also 'total'.
    function alias() {
      if (skip('AS')) {
        return peek()?.kind === 'text' ? next().text : name();
      }
      return isName(peek()) ? name() : '';
    }
    // sales.orders.id is ['sales', 'orders', 'id'].
    function names() {
      const all = [name()];
      while (isSign(peek(), '.') && !isSign(peek(1), '*')) {
        place += 1;
        // Behind a point any word is a name.
        const piece = next();
        if (!['word', 'name'].includes(piece.kind)) stop();
        all.push(nameOf(piece));
      }
      return all;
    }

    const inside = () => {
      const group = next();
      if (group.kind !== 'group') {
        place -= 1;
        stop();
      }
      return reader(group.inside, group);
    };
    // Everything in it has to be read.
    const whole = (own, read) => {
      const part = read(own);
      if (!own.isDone()) own.stop();
      return part;
    };

    // Values, from what binds least to what binds most.
    const value = () => either();
    function chain(kind, word, read) {
      const from = place;
      const all = [read()];
      while (skip(word)) all.push(read());
      return all.length === 1 ? all[0] : { kind, all, ...spot(from) };
    }
    const either = () => chain('or', 'OR', both);
    const both = () => chain('and', 'AND', negated);
    function negated() {
      const from = place;
      if (isWord(peek(), 'NOT') && !isWord(peek(1), 'EXISTS')) {
        place += 1;
        return { kind: 'not', value: negated(), ...spot(from) };
      }
      return comparison();
    }

    function comparison() {
      const from = place;
      if (isWord(peek(), 'EXISTS') || isWord(peek(1), 'EXISTS')) {
        const isNot = skip('NOT');
        need('EXISTS');
        const query = whole(inside(), (own) => own.query());
        return { kind: 'exists', isNot, query, ...spot(from) };
      }
      const left = sum();
      if (isSign(peek(), ...COMPARISONS)) {
        const sign = next().text;
        const some = isWord(peek(), 'ANY', 'SOME', 'ALL') ? next().text : '';
        const right = some
          ? whole(inside(), (own) => own.queryOrValue())
          : sum();
        return { kind: 'compare', sign, some, left, right, ...spot(from) };
      }
      if (skip('IS')) {
        const isNot = skip('NOT');
        if (skip('DISTINCT')) {
          need('FROM');
          const right = sum();
          return { kind: 'differs', isNot, left, right, ...spot(from) };
        }
        if (skip('NULL', 'UNKNOWN')) {
          return { kind: 'empty', isNot, value: left, ...spot(from) };
        }
        if (isWord(peek(), 'TRUE', 'FALSE')) {
          const truth = next().text === 'TRUE';
          return { kind: 'is', isNot, truth, value: left, ...spot(from) };
        }
        return stop();
      }
      const isNot = skip('NOT');
      if (skip('IN')) {
        const own = inside();
        if (own.isQuery()) {
          const query = whole(own, () => own.query());
          return { kind: 'in', isNot, value: left, query, ...spot(from) };
        }
        const list = whole(own, () => own.commas(own.value));
        return { kind: 'in', isNot, value: left, list, ...spot(from) };
      }
      if (skip('BETWEEN')) {
        skip('ASYMMETRIC');
        const low = sum();
        need('AND');
        const high = sum();
        return {
          kind: 'between',
          isNot,
          value: left,
          low,
          high,
          ...spot(from),
        };
      }
      if (isWord(peek(), 'LIKE', 'ILIKE', 'RLIKE', 'REGEXP')) {
        const { text: word } = next();
        if (word === 'RLIKE' || word === 'REGEXP') stop();
        const pattern = sum();
        const escape = skip('ESCAPE') ? next().text : '';
        return {
          kind: 'like',
          isNot,
          isAnyCase: word === 'ILIKE',
          value: left,
          pattern,
          escape,
          ...spot(from),
        };
      }
      return isNot ? stop() : left;
    }

    function chainOfSigns(signs, read) {
      const from = place;
      let left = read();
      while (isSign(peek(), ...signs)) {
        const sign = next().text;
        left = { kind: 'sum', sign, left, right: read(), ...spot(from) };
      }
      return left;
    }
    // In MySQL || is OR, unless it was set up in another way. So it can't be known.
    const plus = database === 'mysql' ? ['+', '-'] : ['+', '-', '||'];
    const sum = () => chainOfSigns(plus, product);
    const product = () => chainOfSigns(['*', '/', '%'], signed);
    function signed() {
      const from = place;
      if (skipSign('-')) {
        return { kind: 'minus', value: signed(), ...spot(from) };
      }
      skipSign('+');
      return typed();
    }
    // total::integer
    function typed() {
      const from = place;
      let one = single();
      while (isSign(peek(), '::') || isWord(peek(), 'COLLATE')) {
        const isType = next().kind === 'sign';
        one = isType
          ? { kind: 'cast', value: one, type: type(), ...spot(from) }
          : { kind: 'collate', value: one, rules: name(), ...spot(from) };
      }
      return one;
    }
    function type() {
      const from = place;
      next();
      while (isWord(peek(), 'PRECISION', 'VARYING', 'UNSIGNED', 'SIGNED')) {
        place += 1;
      }
      if (peek()?.kind === 'group') place += 1;
      // timestamp with time zone
      if (isWord(peek(), 'WITH', 'WITHOUT') && isWord(peek(1), 'TIME')) {
        place += 3;
      }
      return raw(spot(from)).toLowerCase().replace(/\s+/g, ' ');
    }

    function single() {
      const from = place;
      const piece = peek();
      if (!piece) stop();
      if (piece.kind === 'number') {
        place += 1;
        return { kind: 'number', text: piece.text, ...spot(from) };
      }
      if (piece.kind === 'text') {
        place += 1;
        return {
          kind: 'text',
          text: piece.text.replaceAll("''", "'"),
          ...spot(from),
        };
      }
      if (piece.kind === 'case') return readCase();
      if (piece.kind === 'group') {
        const own = inside();
        if (own.isQuery()) {
          const query = whole(own, () => own.query());
          return { kind: 'query-value', query, ...spot(from) };
        }
        const all = whole(own, () => own.commas(own.value));
        if (all.length > 1) return { kind: 'row', all, ...spot(from) };
        return { ...all[0], isGrouped: true };
      }
      if (piece.kind === 'sign') stop();
      if (piece.kind === 'word') {
        const special = specialWord(piece, from);
        if (special) return special;
        // LEFT(name, 3) is a call, also when a name can't be that word.
        if (peek(1)?.kind === 'group') return call([raw(next())], from);
      }
      const all = names();
      if (peek()?.kind === 'group') return call(all, from);
      return { kind: 'column', names: all, ...spot(from) };
    }

    function specialWord({ text: word }, from) {
      if (word === 'NULL') {
        place += 1;
        return { kind: 'null', ...spot(from) };
      }
      if (word === 'TRUE' || word === 'FALSE') {
        place += 1;
        return { kind: 'truth', isTrue: word === 'TRUE', ...spot(from) };
      }
      if (NOW[word]) {
        place += 1;
        if (peek()?.kind === 'group' && peek().inside.length === 0) place += 1;
        return { kind: 'now', what: NOW[word], ...spot(from) };
      }
      const second = peek(1);
      if (TYPE_BEFORE_TEXT.includes(word) && second?.kind === 'text') {
        place += 2;
        return { kind: 'text', text: second.text, ...spot(from) };
      }
      if (word === 'INTERVAL' && second && second.kind !== 'sign') {
        place += 1;
        return interval(from);
      }
      if (word === 'CAST' || word === 'TRY_CAST') {
        place += 1;
        const own = inside();
        const cast = whole(own, () => {
          const of = own.value();
          own.need('AS');
          return { value: of, type: own.type() };
        });
        return { kind: 'cast', ...cast, ...spot(from) };
      }
      if (word === 'CONVERT' && database === 'sqlserver') {
        place += 1;
        const own = inside();
        const type = own.type();
        if (!own.skipSign(',')) own.stop();
        const cast = { value: own.value(), type };
        // How a date is written.
        if (own.skipSign(',')) cast.style = raw(own.value());
        if (!own.isDone()) own.stop();
        return { kind: 'cast', ...cast, ...spot(from) };
      }
      // MySQL's CONVERT(name USING utf8mb4)
      if (word === 'CONVERT' && database === 'mysql') {
        place += 1;
        const own = inside();
        const of = own.value();
        const type = own.skip('USING')
          ? `text in ${own.name()}`
          : own.skipSign(',')
            ? own.type()
            : own.stop();
        if (!own.isDone()) own.stop();
        return { kind: 'cast', value: of, type, ...spot(from) };
      }
      if (word === 'EXTRACT') {
        place += 1;
        const own = inside();
        const part = own.next().text;
        own.need('FROM');
        const args = [
          { kind: 'word', text: part },
          whole(own, () => own.value()),
        ];
        return { kind: 'call', name: 'EXTRACT', args, ...spot(from) };
      }
      return null;
    }

    // INTERVAL '30 days', INTERVAL '30' DAY and INTERVAL 30 DAY.
    function interval(from) {
      const amount = peek().kind === 'text' ? next().text : null;
      const [, number, unit] =
        /^\s*(-?\d+(?:\.\d+)?)\s*([a-z]*)\s*$/i.exec(amount ?? '') ?? [];
      if (unit)
        return {
          kind: 'span',
          number,
          unit: SHORT_UNITS[unit.toUpperCase()] ?? unitOf(unit) ?? stop(),
          ...spot(from),
        };
      if (amount !== null && !number) stop();
      const value = number === undefined ? single() : null;
      const own = next();
      if (own.kind !== 'word') stop();
      return {
        kind: 'span',
        number: number ?? value,
        unit: unitOf(own.text) || stop(),
        ...spot(from),
      };
    }

    function readCase() {
      const from = place;
      const piece = next();
      const own = reader(piece.inside, piece);
      const isNextOf = (...words) => isWord(own.peek(), ...words);
      const of = isNextOf('WHEN') ? null : own.value();
      const whens = [];
      while (own.skip('WHEN')) {
        const when = own.value();
        own.need('THEN');
        whens.push({ when, then: own.value() });
      }
      const other = own.skip('ELSE') ? own.value() : null;
      if (whens.length === 0 || !own.isDone()) own.stop();
      return { kind: 'case', of, whens, other, ...spot(from) };
    }

    // A function, with what can come behind it.
    function call(all, from) {
      const own = inside();
      const called = all.join('.');
      const isDistinct = own.skip('DISTINCT');
      let args = [];
      let order = null;
      let separator = null;
      if (isSign(own.peek(), '*')) {
        own.next();
        args = [{ kind: 'star', table: '' }];
      } else if (!own.isDone()) {
        args = own.isQuery() ? [own.queryOrValue()] : own.commas(own.value);
        if (own.skip('ORDER')) {
          own.need('BY');
          order = own.orderList();
        }
        // GROUP_CONCAT(name SEPARATOR ', ')
        if (own.skip('SEPARATOR')) separator = own.value();
      }
      if (!own.isDone()) own.stop();
      if (skip('WITHIN')) {
        need('GROUP');
        const ordered = inside();
        ordered.need('ORDER');
        ordered.need('BY');
        order = whole(ordered, () => ordered.orderList());
      }
      let filter = null;
      if (isWord(peek(), 'FILTER') && peek(1)?.kind === 'group') {
        place += 1;
        const rows = inside();
        rows.need('WHERE');
        filter = whole(rows, () => rows.value());
      }
      const name = called.toUpperCase();
      const one = {
        kind: 'call',
        name,
        called,
        args,
        isDistinct,
        order,
        separator,
        filter,
        ...spot(from),
      };
      if (!skip('OVER')) return one;
      const window =
        peek()?.kind === 'group' ? inside().windowOf() : { name: name_() };
      return { kind: 'window', call: one, window, ...spot(from) };
    }
    const name_ = () => name();

    function windowOf() {
      const window = { by: [], order: [], frame: '' };
      if (
        isName(peek()) &&
        !isWord(peek(), 'PARTITION', 'ROWS', 'RANGE', 'GROUPS')
      ) {
        window.name = name();
      }
      if (skip('PARTITION')) {
        need('BY');
        window.by = commas(value);
      }
      if (skip('ORDER')) {
        need('BY');
        window.order = orderList();
      }
      if (isWord(peek(), 'ROWS', 'RANGE')) {
        const from = place;
        while (!isDone()) place += 1;
        window.frame = raw(spot(from)).toUpperCase().replace(/\s+/g, ' ');
      }
      if (!isDone()) stop();
      return window;
    }

    const orderList = () =>
      commas(() => {
        const from = place;
        const of = value();
        const isDown = isWord(peek(), 'ASC', 'DESC') && next().text === 'DESC';
        const nulls = skip('NULLS')
          ? isWord(peek(), 'FIRST', 'LAST')
            ? next().text
            : stop()
          : '';
        return { value: of, isDown, nulls, ...spot(from) };
      });

    const isQuery = () => isWord(list[0], 'SELECT', 'WITH');
    const queryOrValue = () => (isQuery() ? query() : value());

    // The parts of a SELECT that something it can't read ends at.
    const CLAUSES = [
      ...SETS,
      'FROM',
      'WHERE',
      'GROUP',
      'HAVING',
      'WINDOW',
      'ORDER',
      'LIMIT',
      'OFFSET',
      'FETCH',
      // FOR UPDATE and OPTION (RECOMPILE)
      'FOR',
      'OPTION',
    ];
    const endsClause = (piece) => isWord(piece, ...CLAUSES);
    const startsJoin = (piece) =>
      isSign(piece, ',') ||
      isWord(
        piece,
        'JOIN',
        'INNER',
        'LEFT',
        'RIGHT',
        'FULL',
        'CROSS',
        'NATURAL',
        // OUTER APPLY
        'OUTER',
      );

    function item() {
      const from = place;
      if (skipSign('*'))
        return { value: { kind: 'star', table: '' }, name: '', ...spot(from) };
      if (
        ['word', 'name'].includes(peek()?.kind) &&
        isSign(peek(1), '.') &&
        isSign(peek(2), '*')
      ) {
        const table = nameOf(peek());
        place += 3;
        return { value: { kind: 'star', table }, name: '', ...spot(from) };
      }
      // SQL Server's total = SUM(amount).
      if (database === 'sqlserver' && isName(peek()) && isSign(peek(1), '=')) {
        const own = name();
        place += 1;
        return { value: value(), name: own, ...spot(from) };
      }
      const of = value();
      const own = peek()?.kind === 'text' ? next().text : alias();
      return { value: of, name: own, ...spot(from) };
    }

    function table() {
      const from = place;
      skip('ONLY');
      if (peek()?.kind === 'group') {
        const own = inside();
        if (!own.isQuery()) stop();
        const made = whole(own, () => own.query());
        const called = alias();
        const columns =
          called && peek()?.kind === 'group'
            ? whole(inside(), (all) => all.commas(all.name))
            : [];
        return {
          kind: 'made',
          query: made,
          alias: called,
          columns,
          ...spot(from),
        };
      }
      const all = names();
      if (peek()?.kind === 'group') {
        const made = call(all, from);
        return { kind: 'called', call: made, alias: alias(), ...spot(from) };
      }
      // MATCH_RECOGNIZE (...) and the like aren't another name for the table.
      const isHint =
        isWord(peek(), 'USE', 'FORCE', 'IGNORE') &&
        isWord(peek(1), 'INDEX', 'KEY');
      const isOther = isHint || (isName(peek()) && peek(1)?.kind === 'group');
      const called = isOther ? '' : alias();
      // WITH (NOLOCK). Other hints are left over, so they are named.
      const isHasty =
        isWord(peek(), 'WITH') &&
        peek(1)?.kind === 'group' &&
        /^\(\s*(?:NOLOCK|READUNCOMMITTED)\s*\)$/i.test(raw(peek(1)));
      if (isHasty) place += 2;
      return {
        kind: 'table',
        name: all.at(-1),
        names: all,
        alias: called,
        isHasty,
        ...spot(from),
      };
    }

    function joinWord() {
      if (skipSign(',')) return 'comma';
      const isNatural = skip('NATURAL');
      const kind = isWord(peek(), 'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS')
        ? next().text.toLowerCase()
        : 'inner';
      skip('OUTER');
      need('JOIN');
      return isNatural ? stop() : kind;
    }

    function tables() {
      const isEnd = (piece) =>
        endsClause(piece) ||
        startsJoin(piece) ||
        isWord(piece, 'SET', 'USING', 'RETURNING', 'OUTPUT');
      const all = [];
      // PIVOT (...) behind a table.
      const later = [];
      const addRest = (part) => later.push({ join: 'unread', table: part });
      all.push({ join: null, table: attempt(table, isEnd, addRest) });
      all.push(...later.splice(0));
      while (startsJoin(peek())) {
        const from = place;
        const one = attempt(
          () => {
            const join = joinWord();
            const joined = table();
            const on = skip('ON') ? value() : null;
            const using =
              !on && skip('USING')
                ? whole(inside(), (own) => own.commas(own.name))
                : null;
            // Something that can't be read is between the table and its ON.
            const isCut =
              !on &&
              !using &&
              !['cross', 'comma'].includes(join) &&
              Boolean(peek()) &&
              !isEnd(peek());
            return { join, table: joined, on, using, isCut, ...spot(from) };
          },
          isEnd,
          addRest,
        );
        if (one.kind === 'unread') {
          // From LEFT JOIN on, up to the next join.
          place = from;
          while (startsJoin(peek())) place += 1;
          all.push({ join: 'unread', table: unread(from, isEnd) });
        } else all.push(one);
        all.push(...later.splice(0));
      }
      return all;
    }

    function select() {
      const from = place;
      if (peek()?.kind === 'group') {
        const own = inside();
        if (!own.isQuery()) stop();
        const made = whole(own, () => own.query());
        return { ...made, isGrouped: true };
      }
      need('SELECT');
      const one = { kind: 'select', isDistinct: false, distinctOn: null };
      // These say how MySQL does it, not what.
      while (
        database === 'mysql' &&
        isWord(
          peek(),
          'SQL_CALC_FOUND_ROWS',
          'SQL_NO_CACHE',
          'SQL_SMALL_RESULT',
          'SQL_BIG_RESULT',
          'SQL_BUFFER_RESULT',
          'HIGH_PRIORITY',
          'STRAIGHT_JOIN',
        )
      )
        place += 1;
      if (database === 'mysql' && skip('DISTINCTROW')) one.isDistinct = true;
      else if (skip('DISTINCT')) {
        if (skip('ON'))
          one.distinctOn = whole(inside(), (own) => own.commas(own.value));
        else one.isDistinct = true;
      } else skip('ALL');
      let top = null;
      // A column can be called "top".
      if (
        isWord(peek(), 'TOP') &&
        ['number', 'group'].includes(peek(1)?.kind)
      ) {
        const start = place;
        place += 1;
        const count =
          peek().kind === 'group'
            ? whole(inside(), (own) => own.value())
            : single();
        const isPercent = skip('PERCENT');
        const isTies = isWord(peek(), 'WITH') && isWord(peek(1), 'TIES');
        if (isTies) place += 2;
        top = { value: count, isPercent, isTies, ...spot(start) };
      }
      const endsItem = (piece) =>
        endsClause(piece) || isSign(piece, ',') || isWord(piece, 'INTO');
      one.items = commas(() => {
        // Nothing before the FROM, or behind a comma.
        if (isDone() || endsItem(peek())) {
          const value = { kind: 'unread', ...spot(place - 1) };
          return { value, name: '' };
        }
        const read = attempt(item, endsItem);
        return read.kind === 'unread' ? { value: read, name: '' } : read;
      });
      one.itemsSpot = spot(from);
      one.from = skip('FROM') ? tables() : [];
      const clause = (word, read, isBy) => {
        const start = place;
        if (!skip(word)) return null;
        if (isBy && !skip('BY')) {
          return { part: unread(start, endsClause), ...spot(start) };
        }
        // Nothing behind it.
        if (isDone() || endsClause(peek())) {
          return { part: { kind: 'unread', ...spot(start) }, ...spot(start) };
        }
        // GROUP BY region WITH ROLLUP
        let rest = null;
        const readWhole = () => {
          const part = read();
          if (isBy && isWord(peek(), 'WITH')) {
            rest = unread(place, endsClause);
          }
          return part;
        };
        const part = attempt(readWhole, endsClause);
        const rolled = part.all?.find(({ name }) => ROLLS.includes(name));
        if (rolled) rest = { ...rolled, kind: 'unread' };
        return { part: rest ?? part, ...spot(start) };
      };
      one.where = clause('WHERE', value);
      one.group = clause(
        'GROUP',
        () => ({ kind: 'list', all: commas(value) }),
        true,
      );
      one.having = clause('HAVING', value);
      if (isWord(peek(), 'WINDOW')) {
        const start = place;
        place += 1;
        one.windows = attempt(
          () => ({
            kind: 'list',
            all: commas(() => {
              const own = name();
              need('AS');
              return { name: own, window: inside().windowOf() };
            }),
          }),
          endsClause,
        );
        if (one.windows.kind === 'unread')
          one.windows = { kind: 'unread', ...spot(start) };
      }
      return { ...one, top, ...spot(from) };
    }

    function sets() {
      // INTERSECT goes before the others.
      const from = place;
      const group = (words, read) => {
        let left = read();
        while (isWord(peek(), ...words)) {
          const start = place;
          const word = next().text;
          const isAll = skip('ALL');
          skip('DISTINCT');
          const wordSpot = spot(start);
          left = {
            kind: 'set',
            word,
            isAll,
            wordSpot,
            left,
            right: read(),
            ...spot(from),
          };
        }
        return left;
      };
      return group(['UNION', 'EXCEPT'], () => group(['INTERSECT'], select));
    }

    function query() {
      const from = place;
      const withs = [];
      let isLoop = false;
      if (skip('WITH')) {
        isLoop = skip('RECURSIVE');
        do {
          const start = place;
          const own = name();
          const columns =
            peek()?.kind === 'group'
              ? whole(inside(), (all) => all.commas(all.name))
              : [];
          need('AS');
          if (skip('NOT')) need('MATERIALIZED');
          else skip('MATERIALIZED');
          const inner = inside();
          const made = inner.isQuery()
            ? whole(inner, () => inner.query())
            : { kind: 'unread', ...spot(start) };
          withs.push({ name: own, columns, query: made, ...spot(start) });
        } while (skipSign(','));
      }
      const one = { kind: 'query', withs, isLoop };
      if (withs.length > 0 && isWord(peek(), 'INSERT', 'UPDATE', 'DELETE')) {
        return { ...change(), withs, isLoop };
      }
      one.body = sets();
      Object.assign(one, ending());
      if (one.body.kind === 'select' && one.body.top) one.limit = one.body.top;
      return { ...one, ...spot(from) };
    }

    // ORDER BY, and where it is cut off.
    function ending() {
      const all = { order: null, limit: null, offset: null, rest: [] };
      while (!isDone()) {
        const from = place;
        if (skip('ORDER')) {
          const part = attempt(() => {
            need('BY');
            return { kind: 'list', all: orderList() };
          }, endsClause);
          all.order = { part, ...spot(from) };
        } else if (isWord(peek(), 'LIMIT') && isWord(peek(1), 'ALL')) {
          place += 2;
        } else if (skip('LIMIT')) {
          const first = single();
          // MySQL's LIMIT 20, 10 skips 20.
          if (skipSign(',')) {
            all.offset = { value: first, ...spot(from) };
            all.limit = { value: single(), ...spot(from) };
          } else all.limit = { value: first, ...spot(from) };
        } else if (skip('OFFSET')) {
          const skipped = single();
          skip('ROW', 'ROWS');
          all.offset = { value: skipped, ...spot(from) };
        } else if (skip('FETCH')) {
          need('FIRST', 'NEXT');
          const count = isWord(peek(), 'ROW', 'ROWS')
            ? { kind: 'number', text: '1' }
            : single();
          const isPercent = skip('PERCENT');
          need('ROW', 'ROWS');
          const isTies = skip('WITH');
          need(isTies ? 'TIES' : 'ONLY');
          all.limit = { value: count, isPercent, isTies, ...spot(from) };
        } else {
          all.rest.push(
            unread(from, (piece) =>
              isWord(piece, 'ORDER', 'LIMIT', 'OFFSET', 'FETCH'),
            ),
          );
        }
      }
      return all;
    }

    const given = () => {
      const from = place;
      const all = names();
      if (!skipSign('=')) stop();
      const own = { name: all.at(-1), table: all.at(-2) };
      return { ...own, value: either(), ...spot(from) };
    };

    function change() {
      const from = place;
      const verb = next().text;
      const endsPart = (piece) =>
        isWord(
          piece,
          'SET',
          'FROM',
          'WHERE',
          'RETURNING',
          'OUTPUT',
          'ORDER',
          'LIMIT',
          'ON',
        );
      const one = {
        kind: verb.toLowerCase(),
        withs: [],
        from: [],
        where: null,
        rest: [],
      };
      const clause = (word, read) => {
        const start = place;
        if (!skip(word)) return null;
        const part = attempt(read, endsPart);
        return { part, ...spot(start) };
      };
      // SQL Server has it before the WHERE.
      const output = () => {
        if (isWord(peek(), 'OUTPUT')) one.rest.push(unread(place, endsPart));
      };
      // These say how MySQL does it, not what.
      while (
        (database === 'mysql' &&
          verb !== 'INSERT' &&
          isWord(peek(), 'LOW_PRIORITY', 'IGNORE')) ||
        (database === 'mysql' &&
          verb === 'DELETE' &&
          isWord(peek(), 'QUICK') &&
          isWord(peek(1), 'FROM', 'IGNORE'))
      )
        place += 1;
      if (verb === 'INSERT') {
        need('INTO');
        one.table = { name: names().at(-1) };
        one.columns = [];
        if (
          peek()?.kind === 'group' &&
          !isWord(peek().inside[0], 'SELECT', 'WITH')
        ) {
          one.columns = whole(inside(), (own) =>
            own.commas(() => own.names().at(-1)),
          );
        }
        if (skip('VALUES', 'VALUE')) {
          one.rows = commas(() =>
            whole(inside(), (own) => own.commas(own.value)),
          );
        } else if (isWord(peek(), 'SELECT', 'WITH')) {
          // Everything behind it is of that query, up to what INSERT itself can have.
          const start = place;
          const end = list.findIndex(
            (piece, index) =>
              (index > start &&
                isWord(piece, 'RETURNING', 'ON') &&
                isWord(list[index + 1], 'CONFLICT', 'DUPLICATE')) ||
              (index > start && isWord(piece, 'RETURNING')),
          );
          const own = reader(
            list.slice(start, end === -1 ? undefined : end),
            around,
          );
          one.query = whole(own, () => own.query());
          place = end === -1 ? list.length : end;
        } else if (peek()?.kind === 'group') {
          one.query = whole(inside(), (own) => own.query());
        } else if (skip('DEFAULT')) {
          need('VALUES');
          one.isDefault = true;
          one.rows = [];
        } else stop();
      } else {
        if (verb === 'DELETE') {
          // SQL Server's DELETE o FROM orders o.
          if (!skip('FROM') && isName(peek()) && isWord(peek(1), 'FROM'))
            one.target = name();
          if (one.target) need('FROM');
        }
        one.tables = tables();
        output();
        const [first] = one.tables;
        one.table = first.table;
        if (verb === 'UPDATE') {
          need('SET');
          one.sets = commas(() =>
            attempt(given, (piece) => endsPart(piece) || isSign(piece, ',')),
          );
          output();
          if (skip('FROM')) one.from = tables();
        } else if (skip('USING')) one.from = tables();
        one.where = clause('WHERE', value);
      }
      while (!isDone()) {
        const start = place;
        place += 1;
        one.rest.push(unread(start, endsPart));
      }
      return { ...one, ...spot(from) };
    }

    return {
      change,
      commas,
      isDone,
      isQuery,
      name,
      names,
      need,
      next,
      orderList,
      peek,
      query,
      queryOrValue,
      skip,
      skipSign,
      stop,
      type,
      value,
      windowOf,
    };
  }

  const [first] = pieces;
  const spot = {
    at: first.at,
    end: pieces.at(-1).end ?? text.length,
    line: first.line,
  };
  const own = reader(pieces, null);
  try {
    if (isWord(first, 'SELECT', 'WITH') || first.kind === 'group') {
      const query = own.query();
      if (own.isDone()) return query;
    } else if (isWord(first, 'INSERT', 'UPDATE', 'DELETE')) {
      return own.change();
    }
  } catch (problem) {
    if (!(problem instanceof Unread)) throw problem;
    return { kind: 'unread', ...spot, why: problem.piece };
  }
  return { kind: 'unread', ...spot, why: first };
}

// Those in the text of an INTERVAL. An M is a month everywhere else.
const SHORT_UNITS = {
  M: 'minute',
  MIN: 'minute',
  MINS: 'minute',
  H: 'hour',
  HR: 'hour',
  HRS: 'hour',
  S: 'second',
  SEC: 'second',
  SECS: 'second',
};
const UNITS = {
  D: 'day',
  DD: 'day',
  DAY: 'day',
  DAYS: 'day',
  WEEK: 'week',
  WEEKS: 'week',
  WK: 'week',
  WW: 'week',
  MONTH: 'month',
  MONTHS: 'month',
  MON: 'month',
  MONS: 'month',
  MM: 'month',
  M: 'month',
  QUARTER: 'quarter',
  QUARTERS: 'quarter',
  QQ: 'quarter',
  YEAR: 'year',
  YEARS: 'year',
  YY: 'year',
  YYYY: 'year',
  HOUR: 'hour',
  HOURS: 'hour',
  HH: 'hour',
  MINUTE: 'minute',
  MINUTES: 'minute',
  MI: 'minute',
  N: 'minute',
  SECOND: 'second',
  SECONDS: 'second',
  SS: 'second',
  DOW: 'day of the week',
  WEEKDAY: 'day of the week',
};
export const unitOf = (word) => UNITS[word.toUpperCase()];
