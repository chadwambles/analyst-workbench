// Reads what a visitor types in a name, "Allowed values" or "Found in". Rules
// R3 to R6 in specs/data-profile-queries.md. What can't be read comes back as
// { problem }, in words that fit after "total: ".

// R3. quotes: what goes around a name in SQL. parts: how many a table's name
// can have, such as shop.sales.orders.
export const DATABASES = {
  postgresql: { words: 'PostgreSQL', quotes: ['"', '"'], parts: 3 },
  sqlserver: { words: 'SQL Server', quotes: ['[', ']'], parts: 3 },
  mysql: { words: 'MySQL', quotes: ['`', '`'], parts: 2 },
};

// R4.
export const TYPES = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  datetime: 'Date and time',
  yesno: 'Yes or no',
  other: 'Other',
};
export const NEEDED = {
  key: 'Key',
  required: 'Required',
  optional: 'Optional',
};

export const isFilled = (text) => text.trim() !== '';

const CLOSING = { '"': '"', '[': ']', '`': '`' };

// R3. The parts of a name, as { parts: [{ name, quoted }] }. Quotes of any
// database are read, and a period inside them does not start a new part.
export function readName(text, most) {
  const all = text.trim();
  const parts = [];
  let at = 0;
  for (;;) {
    while (/\s/.test(all[at] ?? '')) at += 1;
    const close = CLOSING[all[at]];
    let name = '';
    if (close) {
      at += 1;
      for (;;) {
        if (at >= all.length) return { problem: 'the name has an open quote.' };
        if (all[at] === close && all[at + 1] === close) at += 1;
        else if (all[at] === close) break;
        name += all[at];
        at += 1;
      }
      at += 1;
      while (/\s/.test(all[at] ?? '')) at += 1;
      if (at < all.length && all[at] !== '.') {
        return { problem: 'the name has text right after a quote.' };
      }
    } else {
      const end = all.indexOf('.', at);
      const stop = end === -1 ? all.length : end;
      name = all.slice(at, stop).trim();
      at = stop;
    }
    if (!isFilled(name)) return { problem: 'the name has an empty part.' };
    parts.push({ name, quoted: Boolean(close) });
    if (at >= all.length) break;
    at += 1;
  }
  if (parts.length > most) {
    return {
      problem:
        most === 1
          ? 'a column name with a period in it needs quotes around it.'
          : `the name has ${parts.length} parts. The limit is ${most}.`,
    };
  }
  return { parts };
}

const NUMBER = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const isToday = (text) => text.toLowerCase() === 'today';

// Whether the day is in the calendar.
function isDate(text) {
  const [, year, month, day] = text.match(DATE)?.map(Number) ?? [];
  if (!year) return false;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// The same number always gets the same text: "+5" and "05.0" are "5".
function plainNumber(text) {
  const [, sign, whole, part = ''] = text.match(/^([+-]?)(\d*)\.?(\d*)$/);
  const digits = whole.replace(/^0+(?=\d)/, '') || '0';
  const decimals = part.replace(/0+$/, '');
  const size = decimals ? `${digits}.${decimals}` : digits;
  return sign === '-' && size !== '0' ? `-${size}` : size;
}

function readNumber(text) {
  return NUMBER.test(text)
    ? { value: plainNumber(text) }
    : { problem: `"${text}" is not a number.` };
}

function readDate(text) {
  if (isToday(text)) return { value: 'today' };
  return isDate(text)
    ? { value: text }
    : { problem: `${text} is not a date. Write it like 2026-01-31.` };
}

const RANGE = [
  [/^(?:from\s+)?(.+?)\s+to\s+(.+)$/i, ([, low, high]) => ({ low, high })],
  [/^from\s+(.+)$/i, ([, low]) => ({ low })],
];
const LIMIT = /^up\s+to\s+(.+)$/i;

// "0 to 100", "from 0 to 100", "from 0" or "up to 100" as { low, high }, or null.
function splitRange(text) {
  const limit = text.match(LIMIT);
  if (limit) return { high: limit[1] };
  for (const [form, take] of RANGE) {
    const match = text.match(form);
    if (match) return take(match);
  }
  return null;
}

function readRange(range, readOne, isAbove) {
  const ends = {};
  for (const end of ['low', 'high']) {
    if (range[end] === undefined) continue;
    const { value, problem } = readOne(range[end].trim());
    if (problem) return { problem };
    ends[end] = value;
  }
  if (ends.low && ends.high && isAbove(ends.low, ends.high)) {
    return { problem: 'the lowest is above the highest.' };
  }
  return ends;
}

// Digit by digit, because JavaScript rounds a number of 17 digits.
function isAboveNumber(low, high) {
  const decimals = (text) => text.split('.')[1]?.length ?? 0;
  const most = Math.max(decimals(low), decimals(high));
  const whole = (text) =>
    BigInt(text.replace('.', '') + '0'.repeat(most - decimals(text)));
  return whole(low) > whole(high);
}
// Dates in this form sort as text. "today" changes, so it is not compared.
const isAboveDate = (low, high) =>
  low !== 'today' && high !== 'today' && low > high;

// The values of a list. One with a comma in it has double quotes around it.
function splitList(text) {
  const values = [];
  const form =
    /\s*(?:"((?:[^"]|"")*)"\s*(?=[,\r\n]|$)|([^,\r\n]*))(?:[,\r\n]|$)/y;
  while (form.lastIndex < text.length) {
    const [, quoted, bare] = form.exec(text);
    if (quoted !== undefined) {
      // Only spaces is empty (R7), so it can't be a value.
      if (!isFilled(quoted)) continue;
      values.push({ value: quoted.replaceAll('""', '"'), quoted: true });
    } else if (bare.startsWith('"')) {
      return { problem: 'a value has an open quote.' };
    } else if (isFilled(bare)) values.push({ value: bare.trim() });
  }
  return { values };
}

const isOneOf = (list) => ({ values: [...new Set(list)] });

function readNumbers(text) {
  // Before anything else, so that 1,000 is never read as 1 and 0.
  if (/\d,\d{3}(?!\d)/.test(text)) {
    return {
      problem: 'type numbers without commas inside them, such as 1000.',
    };
  }
  const range = splitRange(text);
  if (range) return readRange(range, readNumber, isAboveNumber);
  const values = [];
  for (const one of text.split(/[,\r\n]/).filter(isFilled)) {
    const { value, problem } = readNumber(one.trim());
    if (problem) return { problem };
    values.push(value);
  }
  return values.length > 0
    ? isOneOf(values)
    : { problem: `"${text}" is not a number.` };
}

function readDates(text) {
  const range = splitRange(text);
  if (range) return readRange(range, readDate, isAboveDate);
  const { value, problem } = readDate(text);
  return {
    problem: problem ?? `write "from ${value}" or "up to ${value}".`,
  };
}

const isNumberOrDate = (text) =>
  NUMBER.test(text) || DATE.test(text) || isToday(text);

function readTexts(text) {
  const { values, problem } = splitList(text);
  if (problem) return { problem };
  if (values.length === 0) return { problem: 'there is no value in the list.' };
  const [first] = values;
  const range = values.length === 1 && !first.quoted && splitRange(first.value);
  if (range) {
    const ends = [range.low, range.high].filter((end) => end !== undefined);
    if (ends.every((end) => isNumberOrDate(end.trim()))) {
      return { problem: 'looks like a number or a date', isWrongType: true };
    }
  }
  return isOneOf(values.map(({ value }) => value));
}

const READERS = {
  text: readTexts,
  number: readNumbers,
  date: readDates,
  datetime: readDates,
};

// R5. What a column allows: { values }, or { low, high } with one or both of
// them, as text. null when nothing was typed. "today" stays a word.
export function readAllowed({ type, allowed }) {
  if (!isFilled(allowed)) return null;
  if (!READERS[type]) {
    const words =
      type === 'yesno' ? 'a yes or no' : 'a column of the type Other';
    return { problem: `${words} can't have allowed values.` };
  }
  return READERS[type](allowed.trim());
}

// R6. Where the values have to exist: { table: parts, column: part }, or null.
export function readFoundIn({ type, foundIn }, database) {
  if (!isFilled(foundIn)) return null;
  if (type === 'other') {
    return { problem: `a column of the type Other can't have a "Found in".` };
  }
  const most = DATABASES[database].parts;
  const { parts, problem } = readName(foundIn, most + 1);
  if (problem) {
    return { problem: problem.replace('the name', 'the name in "Found in"') };
  }
  if (parts.length < 2) {
    return {
      problem: '"Found in" needs a table and a column, such as customers.id.',
    };
  }
  return { table: parts.slice(0, -1), column: parts.at(-1) };
}
