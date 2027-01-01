// What a column becomes. R8, R9 and R10 in specs/column-fixer.md. Nothing is guessed: a
// value in the column proves it, or the visitor says so, or it is left.
import {
  exists,
  fromDays,
  isDays,
  isLeapSlip,
  isSameDay,
  readDate,
  readingsOf,
  written,
} from './dates.js';
import { asDecimal, CURRENCIES, readNumber } from './numbers.js';
import { isEmpty, isHeading, tidy } from './read.js';

export const REASONS = {
  unclear: 'Unclear',
  'not-real': "Doesn't exist",
  old: 'Before 1900',
  id: 'Looks like an ID',
  letters: 'Has letters in it',
  long: 'Too long',
};

const left = (reason) => ({ becomes: '', reason });
const clean = (becomes) => ({ becomes, reason: '' });
const unread = (text) =>
  left(/\p{L}/u.test(text) || /^[=#@]/.test(text) ? 'letters' : 'unclear');

const firstWith = (all, key, value) => {
  const found = all.find((one) => one.proves === value);
  return found ? { line: found.line, value: found.value } : null;
};
// What the column says, or the answer, or nothing: { used, proof, isMixed }.
function decided(all, [one, two], answer) {
  const proofs = [one, two].map((value) => firstWith(all, 'proves', value));
  if (proofs[0] && proofs[1]) return { used: '', proof: null, isMixed: true };
  if (proofs[0]) return { used: one, proof: proofs[0], isMixed: false };
  if (proofs[1]) return { used: two, proof: proofs[1], isMixed: false };
  return { used: answer, proof: null, isMixed: false };
}

// ---- Dates ----

const isShort = ({ year }) => year.length === 2;
function yearOf({ year }, years) {
  if (year.length === 4) return Number(year);
  return Number(year) + (years === '1900' && Number(year) >= 30 ? 1900 : 2000);
}
// The years that it can be, while its century isn't known.
const yearsOf = (date) =>
  isShort(date)
    ? [1900, 2000].map((century) => century + Number(date.year))
    : [Number(date.year)];
// Which order a date with two numbers proves. One that doesn't exist proves nothing.
function orderIn(date) {
  if (date?.way !== 'dm' || date.isWrongTime) return '';
  const { a, b } = date;
  const isDate = (month, day) =>
    yearsOf(date).some((year) => exists(year, month, day));
  if (a > 12 && isDate(b, a)) return 'dmy';
  return b > 12 && isDate(a, b) ? 'mdy' : '';
}
// isSettled: one date in every order that is still possible, such as 12-03-12 next to 27-03-14.
const isEither = ({ way, a, b, isSettled }) =>
  way === 'dm' && !isSettled && a !== b && a <= 12 && b <= 12 && a > 0 && b > 0;

function cleanDate(date, order, years) {
  if (date.isWrongTime) return left('not-real');
  if (isEither(date) && !isShort(date) && Number(date.year) < 1900)
    return left('old');
  const { a, b } = date;
  const isDayFirst = a > 12 || (b <= 12 && (order === 'dmy' || date.isSettled));
  const [day, month] =
    date.way === 'dm' ? (isDayFirst ? [a, b] : [b, a]) : [date.day, date.month];
  if (isShort(date) && years === '') {
    const isDate = [1900, 2000].some((century) =>
      exists(century + Number(date.year), month, day),
    );
    return left(isDate || isEither(date) ? 'unclear' : 'not-real');
  }
  if (isEither(date) && order === '') return left('unclear');
  const year = yearOf(date, years);
  if (!exists(year, month, day)) return left('not-real');
  if (year < 1900) return left('old');
  const text = written(year, month, day);
  // Thursday, March 5, 2027 was a Friday: one of the two is wrong.
  if (
    typeof date.weekday === 'number' &&
    new Date(`${text}T00:00:00Z`).getUTCDay() !== date.weekday
  )
    return left('unclear');
  return clean(text + date.time);
}

const isYearLast = ({ date }) => date?.way === 'dm' && !date.isWrongTime;
// A date that doesn't exist in any order says nothing about the others.
const isReal = ({ date }) =>
  yearsOf(date).some(
    (year) => exists(year, date.b, date.a) || exists(year, date.a, date.b),
  );
const differ = ({ ymd, dmy, mdy }, isMonthFine) =>
  ymd &&
  [dmy, isMonthFine && mdy].some((other) => other && !isSameDay(ymd, other));
// Where the year is in dates such as 27-03-14, which can be read in more than one way:
// { place, proof, unclear, answers }. place: 'front', 'end', or 'open' when nobody can say
// so. unclear: the ones that differ. answers: what somebody can say, when it is asked.
// isKnown: false when no value and no answer says it, also when it makes no difference.
// either: the ones that could start with their year, so they prove no order either.
// weak: the same, when others show that the year is last. says: the values that show it.
function yearIn(all, order) {
  const short = all
    .filter((one) => isYearLast(one) && isShort(one.date))
    .map((one) => ({ ...one, reads: readingsOf(one.text, one.date) }));
  const isLast = ({ reads }) => reads.dmy || reads.mdy;
  const slips = short.filter(
    (one) => isLeapSlip(one.text, one.date) && isLast(one),
  );
  const last = short.find(
    (one) => isLast(one) && !one.reads.ymd && !slips.includes(one),
  );
  const front = short.filter((one) => one.reads.ymd && !isLast(one));
  const either = short.filter(({ reads }) => reads.ymd && isLast({ reads }));
  // A slip can be a mistake, so it takes no answer away from the others.
  const isMonthFine = (either.length > 0 ? either : slips).every(
    ({ reads }) => reads.mdy,
  );
  const unclear = [
    ...either.filter(({ reads }) => differ(reads, isMonthFine)),
    ...slips,
  ];
  const lines = (some) => new Set(some.map(({ line }) => line));
  const none = {
    place: 'end',
    proof: null,
    unclear: new Set(),
    answers: [],
    isKnown: true,
  };
  const unknown = { ...none, isKnown: false, either: lines(either) };
  if (last && front.length > 0)
    return {
      ...unknown,
      place: 'open',
      // The ones with their year last can have the month first.
      unclear: lines([
        ...front,
        ...either.filter(({ reads }) => differ(reads, true)),
        ...slips,
      ]),
      says: { front: front[0].text, last: last.text },
    };
  if (last)
    return {
      ...none,
      weak: lines(either),
      // The month is the order of the others here, also when it doesn't fit all of these.
      weakUnclear: lines(either.filter(({ reads }) => differ(reads, true))),
      says: { last: last.text },
    };
  const inFront = lines([...front, ...either, ...slips]);
  if (front.length > 0) {
    const [{ line, value }] = front;
    return { ...none, place: 'front', proof: { line, value }, inFront };
  }
  if (unclear.length === 0) return either.length > 0 ? unknown : none;
  // Dates such as 14/3/2027 say nothing about the short ones.
  if (all.some((one) => isYearLast(one) && !isShort(one.date) && isReal(one)))
    return { ...unknown, place: 'open', unclear: lines(unclear) };
  const answers = ['ymd', 'dmy', ...(isMonthFine ? ['mdy'] : [])];
  const own = { ...none, answers, inFront };
  if (order === 'ymd') return { ...own, place: 'front' };
  return answers.includes(order)
    ? { ...own, isSaid: true }
    : {
        ...own,
        place: 'asked',
        unclear: lines(unclear),
        either: lines(either),
      };
}

function cleanDates(counted, { order, years, serial }) {
  const read = counted.map((one) => ({ ...one, date: readDate(one.text) }));
  const year = yearIn(read, order);
  const isWaiting = ({ line }) => year.unclear.has(line);
  const all = read.map((own) => {
    const one = {
      ...own,
      // 99-02-29 is no date in any order.
      isSlip: isYearLast(own) && isReal(own) && isLeapSlip(own.text, own.date),
    };
    if (year.place === 'front' && year.inFront.has(one.line)) {
      const date = {
        ...one.date,
        // 27-02-29 doesn't exist that way.
        ...(readingsOf(one.text, one.date).ymd ?? {
          year: one.text.slice(0, 2),
          month: 2,
          day: 29,
        }),
        way: 'yf',
      };
      return { ...one, date, proves: '' };
    }
    if (!isWaiting(one) && year.either?.has(one.line))
      return { ...one, date: { ...one.date, isSettled: true }, proves: '' };
    // An answer is no proof.
    const isProof =
      !one.isSlip &&
      !isWaiting(one) &&
      !(year.isSaid && year.inFront.has(one.line));
    return {
      ...one,
      proves: isProof ? orderIn(one.date) : '',
      isWeak: Boolean(year.weak?.has(one.line)),
    };
  });
  const hasOthers = all.some((one) => isYearLast(one) && isReal(one));
  const answer = order === 'ymd' && hasOthers ? '' : order;
  // 27-03-14 only has its day first because the year is last in another one. So a value that
  // proves an order by itself wins, and then this one is left when it doesn't fit.
  const ORDERS = ['dmy', 'mdy'];
  const sure = decided(
    all.filter(({ isWeak }) => !isWeak),
    ORDERS,
    answer,
  );
  const isSure = sure.proof !== null || sure.isMixed;
  const others = isSure ? sure : decided(all, ORDERS, answer);
  const odd = isSure
    ? all.find(
        ({ isWeak, proves }) => isWeak && proves !== '' && proves !== sure.used,
      )
    : undefined;
  // When one doesn't fit, the others that are written like it can have their year in front too.
  const isOdd = ({ line }) => odd !== undefined && year.weakUnclear.has(line);
  const isFront = year.place === 'front' && !hasOthers;
  const used = isFront ? 'ymd' : year.place === 'asked' ? '' : others.used;
  const isByLast =
    !isSure && all.some((one) => one.isWeak && one.line === others.proof?.line);
  const proof = isFront
    ? year.proof
    : isByLast
      ? { ...others.proof, last: year.says.last }
      : others.proof;
  const { isMixed } = others;
  // 27-02-29 is only a date when the order of the others fits it.
  const isStray = (one) =>
    one.isSlip &&
    one.date.way === 'dm' &&
    !(used && readingsOf(one.text, one.date)[used]);
  const isOrderOpen =
    used === '' &&
    !isMixed &&
    all.some((one) => isStray(one) && !isWaiting(one));
  const dates = all.flatMap((one) =>
    one.date && !one.date.isWrongTime && !isWaiting(one) && !isOdd(one)
      ? [one.date]
      : [],
  );
  const either = dates.filter(
    (date) => isEither(date) && (isShort(date) || Number(date.year) >= 1900),
  );
  const days = all.filter(({ text }) => isDays(text));
  const isOpen = (date) => !(isMixed && isEither(date));
  const isOtherWay = dates.some(({ way }) => way !== 'dm') || days.length > 0;
  return {
    found: all.map((one) => {
      const { date, text } = one;
      if (isDays(text))
        return serial === 'yes'
          ? clean(fromDays(Number(text)))
          : left('unclear');
      // Nobody can say where its year is, so it is no example for another question.
      if (isWaiting(one) || isOdd(one))
        return { ...left('unclear'), isYearUnclear: true };
      if (isStray(one)) return left('unclear');
      const own = date ? cleanDate(date, used, years) : unread(text);
      if (date?.way === 'yf') return { ...own, isYearFirst: true };
      // The formula can't tell 3-14-27 from the others that don't fit.
      return (!year.isKnown || odd) && isYearLast(one) && isShort(date)
        ? { ...own, isYearOpen: true }
        : own;
    }),
    order: used,
    orderProof: proof,
    isMixed,
    yearAnswers: year.answers,
    yearSays: {
      ...year.says,
      ...(year.place === 'front' && !isFront ? { proof: year.proof } : {}),
      odd: odd?.text,
    },
    asks: [
      days.length > 0 && serial === '' && 'serial',
      (year.place === 'asked' ||
        isOrderOpen ||
        (either.length > 0 && used === '' && !isMixed)) &&
        'order',
      years === '' &&
        (year.place === 'asked' ||
          dates.some((date) => isShort(date) && isOpen(date))) &&
        'years',
    ],
    finds: [
      year.place === 'front' && !isFront && 'year-front',
      year.place === 'open' && (year.says ? 'year-both' : 'year-open'),
      // With both orders, the page says that already.
      odd && !isMixed && 'year-odd',
      either.length > 0 && isOtherWay && 'changed',
      days.length > 0 && serial === 'yes' && 'serial-1904',
    ],
  };
}

// ---- Numbers ----

const MAX_DIGITS = 15;
const isId = (whole) => /^0\d/.test(whole) || whole.length > MAX_DIGITS;
// The digits in front and behind, for one sign for decimals.
function digitsFor({ digits }, mark) {
  if (!digits.either) return digits;
  if (mark === '') return null;
  return digits.either === mark
    ? { whole: digits.front, part: digits.behind }
    : { whole: digits.front + digits.behind, part: '' };
}
function cleanNumber(number, mark) {
  if (number.science) {
    const { minus, digits, at } = number.science;
    // As with a long number, the digits after the 15th are gone.
    return at > MAX_DIGITS
      ? left('id')
      : clean(asDecimal(digits, at, minus === '-'));
  }
  const { digits } = number;
  if (isId(digits.either ? digits.front : digits.whole)) return left('id');
  const own = digitsFor(number, mark);
  if (!own) return left('unclear');
  return clean(
    asDecimal(
      own.whole + own.part,
      own.whole.length - (number.isPercent ? 2 : 0),
      number.isMinus,
    ),
  );
}

// With decimals, and more digits than a sheet keeps.
const isTooExact = (text) =>
  !/e/i.test(text) &&
  text.replace(/\D/g, '').replace(/^0+/, '').length > MAX_DIGITS;

function cleanNumbers(counted, { mark }) {
  const all = counted.map((one) => {
    const number = readNumber(one.text);
    const digits = number?.digits;
    const isProof = digits && !digits.either && !isId(digits.whole);
    return { ...one, number, proves: isProof ? digits.mark : '' };
  });
  const { used, proof, isMixed } = decided(all, ['period', 'comma'], mark);
  const found = all.map(({ number, text }) =>
    number ? cleanNumber(number, used) : unread(text),
  );
  const read = all.filter(({ number }, nr) => number && !found[nr].reason);
  const numbers = all.flatMap(({ number }) => (number ? [number] : []));
  const money = new Set(
    numbers.flatMap((one) => (one.money ? [CURRENCIES[one.money]] : [])),
  );
  const isPercent = ({ number }) => Boolean(number.isPercent);
  return {
    found,
    mark: used,
    markProof: proof,
    isMixedMark: isMixed,
    asks: [
      numbers.some(({ digits }) => digits?.either && !isId(digits.front)) &&
        used === '' &&
        !isMixed &&
        'mark',
    ],
    finds: [
      money.size > 1 && 'currencies',
      read.some(isPercent) && !read.every((one) => isPercent(one)) && 'percent',
      numbers.some(({ science }) => science) && 'science',
      read.some(({ text }) => isTooExact(text)) && 'exact',
    ],
  };
}

export function cleanColumn(values, choices) {
  const lines = values.map((value, index) => ({
    line: index + 1,
    value,
    text: tidy(value),
    skip: isEmpty(value) ? 'empty' : isHeading(value, index) ? 'heading' : '',
  }));
  const counted = lines.filter(({ skip }) => !skip);
  const { found, asks, finds, ...rest } = (
    choices.kind === 'date' ? cleanDates : cleanNumbers
  )(counted, choices);
  let at = 0;
  const rows = lines.map(({ line, value, skip }) => ({
    line,
    value,
    ...(skip ? left(skip) : found[at++]),
  }));
  const isClean = found.filter(({ reason }) => reason === '').length;
  return {
    rows,
    order: '',
    orderProof: null,
    isMixed: false,
    mark: '',
    markProof: null,
    isMixedMark: false,
    yearAnswers: [],
    ...rest,
    asks: asks.filter(Boolean),
    finds: finds.filter(Boolean),
    counts: {
      values: found.length,
      clean: isClean,
      left: found.length - isClean,
    },
  };
}
