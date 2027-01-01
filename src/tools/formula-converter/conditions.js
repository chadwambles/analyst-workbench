// The conditions of SUMIFS and its like, such as ">=100" or "N*". R10 in
// specs/formula-converter.md. x: the column, as it is written.
import { refuse, twoKinds, WHY } from './refuse.js';

const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(%?)$/i;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = [
  ...['January', 'February', 'March', 'April', 'May', 'June', 'July'],
  ...['August', 'September', 'October', 'November', 'December'],
];
const isNumeric = (kind) => kind === 'whole' || kind === 'number';
const isDate = (kind) => kind === 'date' || kind === 'datetime';

export function isRealDate(year, month, day) {
  if (![year, month, day].every(Number.isInteger)) return false;
  if (year < 1900 || year > 9999 || month < 1 || month > 12) return false;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day >= 1 && day <= last;
}
export function dateIn(text) {
  const found = DATE.exec(text.trim())?.slice(1).map(Number);
  return found && isRealDate(...found) ? found : null;
}

function numberIn(text, decimalComma) {
  const typed = text.trim();
  // A sheet with a decimal comma can read "1.5" as a day or a text.
  if (decimalComma && typed.includes('.')) return null;
  const plain = decimalComma ? typed.replace(',', '.') : typed;
  const found = NUMBER.exec(plain);
  if (!found) return null;
  return found[1] ? Number(plain.slice(0, -1)) / 100 : Number(plain);
}

// "3/4/2027" can be two days.
function whichDay(text) {
  const [, one, two, year] =
    /^\s*(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})\s*$/.exec(text) ?? [];
  if (!one)
    return 'Which day is this? Write it with DATE, such as DATE(2027,3,4).';
  const [a, b] = [Number(one), Number(two)];
  if (a > 12 || b > 12 || a < 1 || b < 1 || a === b)
    return 'Programs read a day in a text in their own way. Write it with DATE, such as DATE(2027,3,4).';
  return `Is that ${MONTHS[a - 1]} ${b} or ${MONTHS[b - 1]} ${a}? Write DATE(${year},${a},${b}).`;
}

// The pieces of a condition with signs: { text } for what is typed, "*" and "?" as they are.
function piecesOf(text) {
  const pieces = [];
  const add = (sign) => {
    if (typeof pieces.at(-1) === 'object') pieces.at(-1).text += sign;
    else pieces.push({ text: sign });
  };
  for (let at = 0; at < text.length; at += 1) {
    const sign = text[at];
    if (sign === '~' && '*?~'.includes(text[at + 1] ?? ' ')) {
      at += 1;
      add(text[at]);
    } else if (sign === '*' || sign === '?') pieces.push(sign);
    else add(sign);
  }
  return pieces;
}

function likeOf(pieces, to) {
  const special = to === 'sqlserver' ? /[!%_[]/g : /[!%_]/g;
  return pieces
    .map((piece) =>
      typeof piece === 'string'
        ? { '*': '%', '?': '_' }[piece]
        : piece.text.replace(special, '!$&'),
    )
    .join('');
}

// Two or more stars after each other are one.
const oneStar = (pieces) =>
  pieces.filter((piece, at) => piece !== '*' || pieces[at - 1] !== '*');

function daxPattern(x, pieces, isNot, node, write) {
  const say = (words, not = `NOT ${words}`) => (isNot ? not : words);
  const [first, second, third] = pieces;
  const isText = (piece) => typeof piece === 'object';
  const compare = (name, text) =>
    `${name}(${x}, ${text.length}) ${isNot ? '<>' : '='} ${write.text(text)}`;
  if (pieces.length === 1 && first === '*')
    return say(write.isFilled(x), write.isEmpty(x));
  if (pieces.length === 2 && isText(first) && second === '*')
    return compare('LEFT', first.text);
  if (pieces.length === 2 && first === '*' && isText(second))
    return compare('RIGHT', second.text);
  if (
    pieces.length === 3 &&
    first === '*' &&
    isText(second) &&
    third === '*' &&
    // CONTAINSSTRING reads these signs too.
    !/[*?~]/.test(second.text)
  )
    return say(`CONTAINSSTRING(${x}, ${write.text(second.text)})`);
  return refuse(
    node,
    'DAX can only say "starts with", "ends with" and "contains" here. These signs ask for something else.',
  );
}

const FITS_ZERO = {
  '=': (value) => value === 0,
  '<>': (value) => value !== 0,
  '<': (value) => value > 0,
  '<=': (value) => value >= 0,
  '>': (value) => value < 0,
  '>=': (value) => value <= 0,
};

// sign and value: what is compared. value: { text, number } as it is written, and the
// number itself when there is one.
function compare({ x, sign, value, write, isText }) {
  const words = `${x} ${sign} ${value.text}`;
  if (write.isSql)
    return sign === '<>' ? `(${words} OR ${write.isEmpty(x)})` : words;
  // An empty cell is 0, FALSE or an empty text in DAX, and doesn't count in a sheet.
  const own = isText
    ? { '<': 0, '<=': 0 }[sign] === 0
    : FITS_ZERO[sign](value.number);
  if (sign === '<>')
    return own ? words : `${words}${write.or}${write.isEmpty(x)}`;
  return own ? `${words}${write.and}${write.isFilled(x)}` : words;
}

// given: { text } for a typed text, { number }, { yesno }, or { sign, date } with a date
// as it is written and its number. note: what will differ.
export function conditionOf({
  x,
  kind,
  given,
  node,
  to,
  write,
  decimalComma,
  note,
}) {
  if ('yesno' in given) {
    if (kind && kind !== 'yesno') refuse(node, twoKinds('yesno', kind));
    return yesOrNo(x, '=', given.yesno, write);
  }
  if ('date' in given) {
    if (kind && !isDate(kind)) refuse(node, twoKinds('date', kind));
    return compare({
      x,
      sign: given.sign,
      value: { text: given.date, number: 1 },
      write,
    });
  }
  const all = given.text ?? String(given.number);
  const [, sign, rest] = /^(<>|<=|>=|=|<|>)?(.*)$/s.exec(all);
  if (rest === '') {
    if (sign === '=') return write.isEmpty(x);
    if (sign === '<>') return write.isFilled(x);
    if (sign) refuse(node, 'This condition compares with nothing.');
    if (kind !== 'text') return write.isEmpty(x);
    note('spaces');
    return write.isSql
      ? `(${write.isEmpty(x)}${write.or}${x} = ${write.text('')})`
      : `${x} = ${write.text('')}`;
  }
  const how = sign ?? '=';
  const number = given.number ?? numberIn(rest, decimalComma);
  if (kind === 'yesno') {
    if (/^(?:true|false)$/i.test(rest) && !['=', '<>'].includes(how))
      refuse(node, 'A yes or no can only be the same, or not the same.');
    if (!/^(?:true|false)$/i.test(rest))
      refuse(node, twoKinds('yesno', number === null ? 'text' : 'number'));
    return yesOrNo(x, how, /^true$/i.test(rest), write);
  }
  if (isNumeric(kind)) {
    if (number === null) refuse(node, twoKinds('number', 'text'));
    return compare({
      x,
      sign: how,
      value: { text: write.number(number), number },
      write,
    });
  }
  if (isDate(kind)) {
    if (number !== null) refuse(node, twoKinds('number', 'date'));
    const day = dateIn(rest);
    if (!day) refuse(node, whichDay(rest));
    return compare({
      x,
      sign: how,
      value: { text: write.date(...day), number: 1 },
      write,
    });
  }
  // A code such as 100 in a column with texts: a sheet finds the number and the text.
  const isCode = number !== null || numberIn(rest, false) !== null;
  if (kind === 'text' && isCode) refuse(node, WHY.codes);
  note('case');
  note('spaces');
  const isEqual = how === '=' || how === '<>';
  const pieces = isEqual ? oneStar(piecesOf(rest)) : [{ text: rest }];
  if (pieces.length === 1 && typeof pieces[0] === 'object')
    return compare({
      x,
      sign: how,
      value: { text: write.text(pieces[0].text) },
      write,
      isText: true,
    });
  const isNot = how === '<>';
  if (!write.isSql) return daxPattern(x, pieces, isNot, node, write);
  const words = `${x} ${isNot ? 'NOT ' : ''}LIKE ${write.text(likeOf(pieces, to))} ESCAPE '!'`;
  return isNot ? `(${words} OR ${write.isEmpty(x)})` : words;
}

function yesOrNo(x, sign, isYes, write) {
  return compare({
    x,
    sign,
    value: { text: isYes ? write.yes : write.no, number: isYes ? 1 : 0 },
    write,
  });
}
