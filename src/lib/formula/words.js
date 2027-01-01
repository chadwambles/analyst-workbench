// What each function does, in plain words. x: what is known of one use of it. See
// explain.js:
// - x.p(1)      its second part in words, such as "A2" or "the answer of step 3"
// - x.has(1)    whether that part is there, also when it is empty
// - x.is(1)     its value, when it is typed in: a number, a text, true or false. An
//               empty part is 0
// - x.fits(1)   a condition of SUMIF and the like, such as "is more than 5"
// - x.when(1)   a part that is true or not, such as "A1 is more than 50"
// - x.isRow(1)  whether it is one row with more than one column
// - x.isBlock(1) whether it has more than one row and more than one column
// - x.hasRow(1)  whether there is such a row in it
// - x.count     how many parts there are
// - x.inSheets  whether it is for Google Sheets
// - x.pairs(1)  the parts from there on, two by two
// - x.listed(1) the parts from there on that are true or not, in one list, without the
//               texts, which are in x.texts(1)
// - x.typed(1)  the texts that are typed in it, also when they are joined to a cell
// - x.inList(1) how many values it has between braces, or 0
// - x.divides(1) whether there is a division in it
// - x.isYesNo(1) whether it gives TRUE or FALSE
// - x.isMany(1) whether it is a whole range, or a calculation with one
// - x.each(1)   what kind of calculation with a whole range it is, or null
// - x.cellsOf(1) the cells that such a calculation takes as they are
// - x.isUnsure(1) whether it has SUMIFS, FILTER or another one that decides by itself how
//                 many answers there are
// - x.isSingle(1)  the same, also for what isn't about a range that is written out
// - x.isOne(1)  what makes one value of the ranges in it, such as "AND"
// - x.wayOf(1)  whether a list between braces is a row, a column, or both
const and = (all) =>
  all.length < 2
    ? all.join('')
    : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;
const STEP = /^the answer of step (\d+)$/;
// "the answers of steps 1 to 73" for three or more in a row.
function shorten(words) {
  const short = [];
  for (let index = 0; index < words.length; index += 1) {
    const first = Number(words[index].match(STEP)?.[1]);
    let count = 1;
    while (words[index + count] === `the answer of step ${first + count}`)
      count += 1;
    if (count > 2) {
      short.push(`the answers of steps ${first} to ${first + count - 1}`);
      index += count - 1;
    } else short.push(words[index]);
  }
  return short;
}
const all = (x, from = 0) =>
  and(
    shorten(
      Array.from({ length: x.count - from }, (_, index) => x.p(from + index)),
    ),
  );
// What an answer gives that is there but empty: 0 in Excel, and nothing in Google Sheets.
const answer = (x, index) =>
  x.isEmpty(index) ? (x.inSheets ? 'nothing' : '0') : x.p(index);
// Whether a part is there and has something in it.
const given = (x, index) => x.has(index) && !x.isEmpty(index);
// yes when it is TRUE or a number, no when it is FALSE, 0 or left out, and otherwise
// that a cell says so.
const choice = (x, index, yes, no, unknown) => {
  if (!given(x, index)) return no;
  if (x.is(index) === undefined) return unknown;
  return x.is(index) ? yes : no;
};
const many = (count, one, more = `${one}s`) =>
  count === 1 ? `1 ${one}` : `${count} ${more}`;

const SAME_KIND =
  'A number and a text never match, also when they look the same.';
const SKIPS = 'Texts and empty cells in a range are skipped.';
// The same, but in a calculation with whole ranges an empty cell counts, and in a list of
// TRUE and FALSE there is nothing to count.
function skips(x, upTo = x.count) {
  const places = Array.from({ length: upTo }, (_, index) => index);
  const yesNo = places.find((index) => x.each(index) && x.isYesNo(index));
  const own = places
    .filter((index) => x.each(index) === 'sign' && !x.isYesNo(index))
    .flatMap(x.cellsOf);
  const gives = places.map(x.each).find((kind) => /^IF/.test(kind ?? ''));
  return [
    places.some((index) => !x.each(index)) && SKIPS,
    own.length > 0 &&
      `An empty cell of ${and([...new Set(own)])} counts as 0 here, and a text gives #VALUE!.`,
    gives && `An empty cell that ${gives} gives counts as 0.`,
    yesNo !== undefined &&
      `But ${x.p(yesNo)} is TRUE or FALSE for each cell, and those don't count here. Put -- in front of it, so TRUE counts as 1.`,
  ]
    .filter(Boolean)
    .map((line) => ` ${line}`)
    .join('');
}

const decimals = (x, how) => {
  const to = x.has(1) ? x.is(1) : 0;
  if (to === undefined) return `${how} to as many decimals as ${x.p(1)} says`;
  if (to === 0) return `${how} to a whole number`;
  if (to < 0)
    return `${how} to a multiple of ${(10 ** -to).toLocaleString('en-US')}`;
  return `${how} to ${many(to, 'decimal')}`;
};

// The rows that fit all of the conditions from there on.
const conditions = (x, from) =>
  and(
    x
      .pairs(from)
      .map(([range, condition]) => `${x.p(range)} ${x.fits(condition)}`),
  ) + (x.pairs(from).length > 1 ? ', all at once' : '');
const NO_ROWS = 'All these ranges need the same size, or it gives #VALUE!.';

// "column 3", or "the column that A1 says".
const nth = (x, index, kind) =>
  typeof x.is(index) === 'number'
    ? `${kind} ${x.is(index)}`
    : `the ${kind} that ${x.p(index)} says`;

const NEAREST =
  'takes the nearest smaller value when there is no exact match. The list has to go up from small to large for that. It gives #N/A when every value is larger';
// "*" and "?" in a text that is typed in, where they have a meaning.
function signs(x, index) {
  const text = x.typed(index);
  if (text.includes('~')) return '';
  const found = [
    text.includes('*') && 'The * in it stands for any text.',
    text.includes('?') && 'The ? in it stands for any one sign.',
  ].filter(Boolean);
  return found.map((one) => ` ${one}`).join('');
}
const PLAIN_SIGNS = ' The signs * and ? stand for themselves here.';

// A column or a row that the range doesn't have. Tried in Excel on 30 December 2026.
function notThere(x, kind) {
  const asked = x.is(2);
  if (typeof asked !== 'number') return '';
  const error = (name) => (x.inSheets ? 'an error' : name);
  if (asked < 1)
    return ` But there is no ${kind} ${asked}, so it gives ${error('#VALUE!')} when it finds the value.`;
  const has = x.size(1)?.[`${kind}s`];
  return has && Math.floor(asked) > has
    ? ` But ${x.p(1)} only has ${many(has, kind)}, so it gives ${error('#REF!')} when it finds the value.`
    : '';
}
function lookup(x, line, kind) {
  const type = x.is(3);
  const other = kind === 'column' ? 'row' : 'column';
  // With a near match and equal values it is mostly the last of them.
  const isExact = x.has(3) && type !== undefined && !type;
  const start = `looks for the value of ${x.p(0)} in the first ${line} of ${x.p(1)}, and gives what is in ${nth(x, 2, kind)} of the ${isExact ? `first ${other} where it finds it` : `${other} that it finds`}.${notThere(x, kind)}`;
  if (!x.has(3))
    return `${start} Because the last part is left out, it ${NEAREST}. ${SAME_KIND}`;
  if (type === undefined)
    return `${start} ${x.p(3)} says whether it can take the nearest smaller value (TRUE) or only an exact match (FALSE). ${SAME_KIND}`;
  if (type)
    return `${start} Because the last part is ${x.p(3)}, it ${NEAREST}. ${SAME_KIND}`;
  const why = x.isEmpty(3)
    ? 'The last part is there but empty, which counts as FALSE, so only'
    : 'Only';
  return `${start} ${why} an exact match counts.${signs(x, 0)} It gives #N/A when nothing is found. ${SAME_KIND}`;
}

const MODES = {
  0: 'Only an exact match counts.',
  '-1': 'When there is no exact match, it takes the next smaller value.',
  1: 'When there is no exact match, it takes the next larger value.',
  2: 'The signs *, ? and ~ have a meaning in what it looks for: * stands for any text, and ? for any one sign.',
  3: 'What it looks for is a pattern (a regular expression).',
};
const SEARCHES = {
  1: '',
  '-1': ' It starts at the end, so it takes the last one that fits.',
  2: ' It searches in halves, so the list has to go up from small to large.',
  '-2': ' It searches in halves, so the list has to go down from large to small.',
};
function modes(x, match, search) {
  const mode = x.has(match) ? x.is(match) : 0;
  const order = x.has(search) ? x.is(search) : 1;
  return (
    (MODES[mode] ?? `${x.p(match)} says which matches count.`) +
    (!mode && /[*?]/.test(String(x.is(0) ?? '')) ? PLAIN_SIGNS : '') +
    (SEARCHES[order] ??
      (order === 0 ? '' : ` ${x.p(search)} says where it starts.`))
  );
}

const SUBTOTALS = {
  1: 'the average of the numbers',
  2: 'how many cells hold a number',
  3: 'how many cells are filled in',
  4: 'the largest number',
  5: 'the smallest number',
  6: 'the numbers multiplied with each other',
  7: 'the standard deviation of the numbers, as a sample',
  8: 'the standard deviation of the numbers, as all there is',
  9: 'the numbers added up',
  10: 'the variance of the numbers, as a sample',
  11: 'the variance of the numbers, as all there is',
  12: 'the median of the numbers',
  13: 'the number that comes most often',
  14: 'one of the largest numbers',
  15: 'one of the smallest numbers',
  16: 'a percentile of the numbers',
  17: 'a quartile of the numbers',
  18: 'a percentile of the numbers (as PERCENTILE.EXC, which has none for 0 and 1)',
  19: 'a quartile of the numbers (as QUARTILE.EXC, which has none for 0 and 4)',
};
const SKIPPED = {
  0: 'other SUBTOTAL and AGGREGATE formulas',
  1: 'hidden rows, and other SUBTOTAL and AGGREGATE formulas',
  2: 'errors, and other SUBTOTAL and AGGREGATE formulas',
  3: 'hidden rows, errors, and other SUBTOTAL and AGGREGATE formulas',
  4: 'nothing',
  5: 'hidden rows',
  6: 'errors',
  7: 'hidden rows and errors',
};

const WEEKDAYS = {
  1: 'from 1 for Sunday to 7 for Saturday',
  2: 'from 1 for Monday to 7 for Sunday',
  3: 'from 0 for Monday to 6 for Sunday',
  11: 'from 1 for Monday to 7 for Sunday',
  12: 'from 1 for Tuesday to 7 for Monday',
  13: 'from 1 for Wednesday to 7 for Tuesday',
  14: 'from 1 for Thursday to 7 for Wednesday',
  15: 'from 1 for Friday to 7 for Thursday',
  16: 'from 1 for Saturday to 7 for Friday',
  17: 'from 1 for Sunday to 7 for Saturday',
};
const WEEKS = {
  1: 'Sunday',
  2: 'Monday',
  11: 'Monday',
  12: 'Tuesday',
  13: 'Wednesday',
  14: 'Thursday',
  15: 'Friday',
  16: 'Saturday',
  17: 'Sunday',
};
const UNITS = {
  Y: 'whole years',
  M: 'whole months',
  D: 'days',
  MD: 'days, without the months and years',
  YM: 'whole months, without the years',
  YD: 'days, without the years',
};

const months = (x) => {
  const count = x.is(1);
  if (count === undefined) return `as many months later as ${x.p(1)} says`;
  if (count === 0) return 'in the same month';
  return count > 0
    ? `${many(count, 'month')} later`
    : `${many(-count, 'month')} earlier`;
};
const SERIAL =
  'The answer is a number, so the cell needs the layout of a date.';

const largest = (x, word) => {
  const place = x.is(1);
  if (place === 1)
    return `gives the ${word} number of ${x.p(0)}.${skips(x, 1)}`;
  return typeof place === 'number'
    ? `gives number ${place} of ${x.p(0)}, counted from the ${word} one.${skips(x, 1)}`
    : `gives one number of ${x.p(0)}, counted from the ${word} one. ${x.p(1)} says which.${skips(x, 1)}`;
};

const rank = (x) => {
  const order = x.has(2) ? x.is(2) : 0;
  const first =
    order === undefined
      ? `${x.p(2)} says whether the largest number is number 1 (0) or the smallest (any other number).`
      : order
        ? 'The smallest number is number 1.'
        : `${x.has(2) ? 'The' : 'Because the last part is left out, the'} largest number is number 1.`;
  return `gives the place of ${x.p(0)} among the numbers of ${x.p(1)}. ${first} Equal numbers get the same place. It gives #N/A when the number isn't in the list.`;
};

// Behind "each", "every" or "the first": "each answer of step 1".
const one = (x, index) => x.p(index).replace(/^the (?=answers? of)/, '');

const howMany = (x, where) => {
  const count = x.has(1) ? x.is(1) : 1;
  const signs =
    count === undefined
      ? `the ${where} signs of ${x.p(0)}, as many as ${x.p(1)} says`
      : count === 1
        ? `the ${where} sign of ${x.p(0)}`
        : `the ${where} ${count} signs of ${x.p(0)}`;
  return `gives ${signs}.${x.has(1) ? '' : ' Because the last part is left out, it is one.'} The answer is a text, also when it looks like a number.`;
};

const place = (x, cases) => {
  const start = x.has(2) ? ` It starts looking at ${fromSign(x, 2)}.` : '';
  return `gives the place of the first ${one(x, 0)} in ${x.p(1)}, counted from 1, or #VALUE! when it isn't there.${start} ${cases}`;
};

const between = (x, side) => {
  const which = given(x, 2) ? x.is(2) : 1;
  const wanted =
    which === undefined
      ? `the ${one(x, 1)} that ${x.p(2)} says`
      : which === 1
        ? `the first ${one(x, 1)}`
        : which < 0
          ? `number ${-which} of ${x.p(1)}, counted from the end`
          : `number ${which} of ${x.p(1)}`;
  const none = given(x, 5) ? x.p(5) : '#N/A';
  const isFromEnd = which < 0;
  if (which === 0)
    return `gives ${x.inSheets ? 'an error' : '#VALUE!'}, because there is no number 0 of ${x.p(1)}. It starts at 1, or at -1 from the end.`;
  const count = Math.abs(which);
  const isMissing = `It gives ${none} when ${count > 1 ? `there are fewer than ${count} of ${x.p(1)}` : `${x.p(1)} isn't there`}.`;
  // With 1, the end of the text counts as one of them too.
  const end = choice(
    x,
    4,
    isFromEnd
      ? `The start of the text counts as ${x.p(1)} too.`
      : `The end of the text counts as ${x.p(1)} too, so without one it gives ${side === 'before' ? 'the whole text' : 'an empty text'}.`,
    isMissing,
    `${isMissing} ${x.p(4)} says whether the end of the text counts as one too.`,
  );
  return `gives the text of ${x.p(0)} that comes ${side} ${wanted}. ${end}${x.is(3) ? ' Capital letters make no difference.' : ''}`;
};

const answers = (x, from) =>
  x.pairs(from).map(([when, then]) => [x.p(when), answer(x, then)]);

const inOrder = (order) =>
  order === undefined
    ? null
    : order === -1 || order === false || order === 0
      ? 'down, from the largest to the smallest'
      : 'up, from the smallest to the largest';

// SUMPRODUCT(A2:A9="x",C2:C9): it doesn't take TRUE as 1.
const notCounted = (x) => {
  const index = Array.from({ length: x.count }, (_, one) => one).find(
    x.isYesNo,
  );
  if (index === undefined) return '';
  return ` But ${x.p(index)} is TRUE or FALSE, and ${x.inSheets ? 'Excel counts those as 0. Put -- in front of it, so it counts in both' : 'SUMPRODUCT counts those as 0, so the total is always 0. Put -- in front of it'}.`;
};
const loose = (x) => {
  const texts = x.texts();
  if (texts.length === 0) return '';
  return ` ${and(texts)} ${texts.length > 1 ? 'are texts and no conditions, so nothing is compared with them' : 'is a text and no condition, so nothing is compared with it'}.`;
};
const inSheetsOnly = (x) =>
  x.inSheets ? 'With ARRAYFORMULA around the formula it' : 'It';
const forEach = (x, index) =>
  x.inList(index) > 1
    ? ` ${inSheetsOnly(x)} gives ${x.inList(index)} answers, one for each value between the braces.`
    : '';
// Google Sheets takes only the first value of a list in SUMIFS, also in ARRAYFORMULA. It
// was tried for SUMIFS alone.
const onlyFirst = (isTried) =>
  ` In Google Sheets ${isTried ? '' : 'it can be that '}only the first value between the braces counts, also with ARRAYFORMULA.`;
// The same for several conditions, from the second part of each pair on. one: whether
// Google Sheets takes one value of a list: 'yes', 'maybe' or nothing.
function forLists(x, from, one) {
  const lists = x
    .pairs(from)
    .map(([, condition]) => condition)
    .filter((index) => x.inList(index) > 1);
  if (one && x.inSheets)
    return lists.length > 0 ? onlyFirst(one === 'yes') : '';
  // With a whole range as another condition there are more answers than that.
  if (x.pairs(from).some(([, condition]) => x.isMany(condition))) return '';
  if (lists.length < 2) return lists.length === 1 ? forEach(x, lists[0]) : '';
  const ways = new Set(lists.map(x.wayOf));
  const counts = lists.map(x.inList);
  if (ways.has('both') || lists.length > 2) return '';
  if (ways.size === 2)
    return ` ${inSheetsOnly(x)} gives ${counts[0] * counts[1]} answers, one for each combination of the values between the braces.`;
  return counts[0] === counts[1]
    ? ` ${inSheetsOnly(x)} gives ${counts[0]} answers. The values between the braces go in pairs: the first with the first, and the second with the second. Other combinations aren't counted.`
    : '';
}
// AND and OR give one answer, also for whole ranges.
const oneForAll = (x) =>
  Array.from({ length: x.count }, (_, index) => index).some(x.isMany)
    ? ' It gives one answer for the whole range, and not one for each row.'
    : '';
const onlyTexts = (x, name) =>
  x.texts().length === x.count &&
  !x.texts().some((text) => /^"(?:true|false)"$/i.test(text))
    ? `gives ${x.inSheets ? 'an error' : '#VALUE!'}, because there is no condition in it, only ${x.count > 1 ? 'texts' : 'a text'}. ${name} takes comparisons, such as A2=${x.p(0)}.`
    : null;
// IF("abc",1,0). An empty text is FALSE in Google Sheets.
const noCondition = (x) => {
  const text = x.is(0);
  if (typeof text !== 'string' || /^(?:true|false)$/i.test(text)) return null;
  if (x.inSheets && text === '') return null;
  return `gives ${x.inSheets ? 'an error' : '#VALUE!'}, because ${x.p(0)} is a text and no condition.`;
};
// CEILING(4,-5) and FLOOR(4,-5).
const belowZero = (x) =>
  x.is(1) < 0 && !(x.is(0) <= 0)
    ? ` It gives ${x.inSheets ? 'an error' : '#NUM!'} when ${x.p(0)} is above zero.`
    : '';
// "from sign 2", or "from the sign that step 1 gives".
const fromSign = (x, index) =>
  typeof x.is(index) === 'number'
    ? `sign ${x.p(index)}`
    : `the sign that ${x.p(index)} says`;
// A kind that isn't there, for WEEKDAY and WEEKNUM.
const noKind = (x, kinds) =>
  typeof x.is(1) === 'number' && !kinds.includes(x.is(1))
    ? `gives #NUM!, because there is no kind ${x.p(1)}. It can be ${kinds.slice(0, -1).join(', ')} or ${kinds.at(-1)}.`
    : null;
const WEEKDAY_KINDS = [1, 2, 3, 11, 12, 13, 14, 15, 16, 17];

export const WORDS = {
  SUM: (x) => `adds up ${all(x)}.${skips(x)}`,
  SUMIF: (x) =>
    x.has(2)
      ? `adds up the numbers of ${x.p(2)}, only for the rows where ${x.p(0)} ${x.fits(1)}. When the two ranges have another size, it takes as many cells as the first one has, from the first cell of the second one.${forEach(x, 1)}`
      : `adds up the numbers of ${x.p(0)} that fit: where it ${x.fits(1)}.${forEach(x, 1)}`,
  SUMIFS: (x) =>
    `adds up the numbers of ${x.p(0)}, only for the rows where ${conditions(x, 1)}. ${NO_ROWS}${forLists(x, 1, 'yes')}`,
  SUMPRODUCT: (x) =>
    x.count === 1
      ? `adds up ${x.p(0)}. It works out each row by itself first.${notCounted(x)}`
      : `multiplies ${all(x)} row by row, and adds up those answers. A text counts as 0.${notCounted(x)}`,
  SUBTOTAL: (x) => {
    const number = x.is(0);
    if (
      number !== undefined &&
      !(
        number % 100 <= 11 &&
        [0, 1].includes(Math.floor(number / 100)) &&
        number % 100 >= 1
      )
    )
      return `gives #VALUE!, because SUBTOTAL has no number ${x.p(0)}. It takes 1 to 11, and 101 to 111 to leave out rows that are hidden by hand.`;
    const what = SUBTOTALS[number % 100];
    if (number === undefined)
      return `works out one number for ${all(x, 1)}. ${x.p(0)} says which, such as 9 for adding up. Rows that a filter hides are left out.`;
    return `gives ${what}, of ${all(x, 1)}. The ${number} stands for that. Rows that a filter hides are left out. ${number > 100 ? 'Rows that are hidden by hand are left out too.' : 'Rows that are hidden by hand still count.'} Other SUBTOTAL formulas in the range are skipped.`;
  },
  AGGREGATE: (x) => {
    const number = x.is(0);
    const what =
      SUBTOTALS[number] ?? `what ${x.p(0)} says, such as 9 for adding up`;
    const isWorkedOut = x.has(2) && x.each(2);
    if (isWorkedOut && number <= 13)
      return `gives #VALUE!, because kind ${x.p(0)} of AGGREGATE only takes ranges, and no calculation. Kinds 14 to 19 do take one.`;
    const isShown =
      x.is(1) % 2 === 0
        ? ' Hidden rows count too.'
        : isWorkedOut
          ? ' Hidden rows count too, because this is a calculation. Only in a range of cells they can be skipped.'
          : '';
    const left = isWorkedOut
      ? { 1: SKIPPED[0], 3: SKIPPED[2], 5: 'nothing', 7: 'errors' }[x.is(1)]
      : undefined;
    const skips = `It skips ${left ?? SKIPPED[x.is(1)] ?? `what ${x.p(1)} says`}.${isShown}`;
    // From 14 on, the last part says which one.
    return number >= 14 && x.has(3)
      ? `gives ${what} of ${x.p(2)}, and ${x.p(3)} says which. ${skips}`
      : `gives ${what}, of ${all(x, 2)}. ${skips}`;
  },
  PRODUCT: (x) => `multiplies ${all(x)} with each other.${skips(x)}`,
  ROUND: (x) =>
    `${decimals(x, `rounds ${x.p(0)}`)}. A half goes away from zero.`,
  ROUNDUP: (x) => `${decimals(x, `rounds ${x.p(0)}`)}, always away from zero.`,
  ROUNDDOWN: (x) => `${decimals(x, `rounds ${x.p(0)}`)}, always toward zero.`,
  MROUND: (x) =>
    `rounds ${x.p(0)} to the nearest multiple of ${x.p(1)}. It gives #NUM! when one is above zero and the other below.`,
  INT: (x) =>
    `rounds ${x.p(0)} down to a whole number. Below zero that is away from zero: -2.5 becomes -3.`,
  TRUNC: (x) =>
    x.is(1) < 0
      ? `cuts ${x.p(0)} off to a multiple of ${(10 ** -x.is(1)).toLocaleString('en-US')}, toward zero.`
      : `cuts off the decimals of ${x.p(0)}${x.has(1) && x.is(1) !== 0 ? `, and keeps ${x.is(1) === undefined ? `as many as ${x.p(1)} says` : many(x.is(1), 'decimal')}` : ''}. Below zero too: -2.5 becomes -2.`,
  MOD: (x) =>
    `gives what is left when ${x.p(0)} is divided by ${x.p(1)}. The answer has the sign of ${x.p(1)}. When that is 0, it gives #DIV/0!.`,
  ABS: (x) => `gives ${x.p(0)} without its minus sign.`,
  CEILING: (x) =>
    `rounds ${x.p(0)} ${x.is(1) < 0 ? 'away from zero' : 'up'} to a multiple of ${x.has(1) ? x.p(1) : '1, because the last part is left out'}.${belowZero(x)}`,
  FLOOR: (x) =>
    `rounds ${x.p(0)} ${x.is(1) < 0 ? 'toward zero' : 'down'} to a multiple of ${x.has(1) ? x.p(1) : '1, because the last part is left out'}.${belowZero(x)}`,
  SQRT: (x) =>
    `gives the square root of ${x.p(0)}, or #NUM! when that is below 0.`,
  POWER: (x) => `raises ${x.p(0)} to the power ${x.p(1)}.`,
  RAND: () =>
    'gives a random number from 0 up to 1. It is another one each time the sheet is calculated.',
  RANDBETWEEN: (x) =>
    `gives a random whole number from ${x.p(0)} to ${x.p(1)}. It is another one each time the sheet is calculated.`,

  COUNT: (x) =>
    `counts how many cells of ${all(x)} hold a number. A date counts too. A text doesn't, also when it looks like a number.`,
  COUNTA: (x) =>
    `counts how many cells of ${all(x)} are filled in. A formula that shows nothing ("") counts too.`,
  COUNTBLANK: (x) =>
    `counts how many cells of ${all(x)} are empty. A formula that shows nothing ("") counts as empty.`,
  COUNTIF: (x) =>
    `counts the cells of ${x.p(0)} where the value ${x.fits(1)}.${forEach(x, 1)}`,
  COUNTIFS: (x) =>
    `counts the rows where ${conditions(x, 0)}.${x.count > 2 ? ` ${NO_ROWS}` : ''}${forLists(x, 0)}`,
  AVERAGE: (x) =>
    `gives the average of the numbers in ${all(x)}.${skips(x)} It gives #DIV/0! when there is no number.`,
  AVERAGEIF: (x) =>
    `gives the average of the numbers of ${x.has(2) ? x.p(2) : x.p(0)}, only ${x.has(2) ? `for the rows where ${x.p(0)}` : 'of the cells where the value'} ${x.fits(1)}. It gives #DIV/0! when nothing fits.`,
  AVERAGEIFS: (x) =>
    `gives the average of the numbers of ${x.p(0)}, only for the rows where ${conditions(x, 1)}. It gives #DIV/0! when nothing fits. ${NO_ROWS}${forLists(x, 1, 'maybe')}`,
  MIN: (x) =>
    `gives the smallest number of ${all(x)}, or 0 when there is none.${skips(x)}`,
  MAX: (x) =>
    `gives the largest number of ${all(x)}, or 0 when there is none.${skips(x)}`,
  MINIFS: (x) =>
    `gives the smallest number of ${x.p(0)}, only for the rows where ${conditions(x, 1)}. It gives 0 when nothing fits. ${NO_ROWS}${x.inSheets ? forLists(x, 1, 'maybe') : ''}`,
  MAXIFS: (x) =>
    `gives the largest number of ${x.p(0)}, only for the rows where ${conditions(x, 1)}. It gives 0 when nothing fits. ${NO_ROWS}${x.inSheets ? forLists(x, 1, 'maybe') : ''}`,
  MEDIAN: (x) =>
    `gives the middle number of ${all(x)}: half of the numbers are smaller and half are larger. With an even count, it is the average of the two in the middle.${skips(x)}`,
  LARGE: (x) => largest(x, 'largest'),
  SMALL: (x) => largest(x, 'smallest'),
  RANK: rank,
  'RANK.EQ': rank,
  'STDEV.S': (x) =>
    `gives the standard deviation of ${all(x)}: how far the numbers are from their average, on the whole. It takes them as a sample of a larger group.${skips(x)}`,
  'PERCENTILE.INC': (x) =>
    `gives the number of ${x.p(0)} that a share of ${x.p(1)} of the numbers are at or below. With 0.5 it is the middle one. It can be a number between two of the list.`,
  COUNTUNIQUE: (x) =>
    `counts how many different values there are in ${all(x)}. Empty cells don't count.`,

  IF: (x) => {
    const wrong = noCondition(x);
    if (wrong) return wrong;
    const otherwise = x.has(2)
      ? x.isEmpty(2)
        ? `Otherwise it gives ${answer(x, 2)}, because the last part is empty.`
        : `Otherwise it gives ${x.p(2)}.`
      : 'Otherwise it gives FALSE, because the last part is left out.';
    return `when ${x.when(0)}, gives ${answer(x, 1)}. ${otherwise}`;
  },
  IFS: (x) => {
    const pairs = x.pairs(0);
    const last = pairs.at(-1);
    const isTrue = x.is(last[0]) === true;
    const lines = (isTrue ? pairs.slice(0, -1) : pairs).map(
      ([when, then], index) =>
        `${index === 0 ? 'when' : 'When'} ${x.when(when)}, ${index === 0 ? 'gives' : 'it gives'} ${answer(x, then)}.`,
    );
    const end = isTrue
      ? `${lines.length ? 'In' : 'in'} every other case ${lines.length ? 'it gives' : 'gives'} ${answer(x, last[1])}, because TRUE always fits.`
      : 'When none of them fits, it gives #N/A.';
    return (
      [...lines, end].join(' ') +
      (pairs.length > 1 ? ' The first one that fits counts.' : '')
    );
  },
  SWITCH: (x) => {
    const rest = x.count - 1;
    const pairs = answers(x, 1);
    const lines = pairs.map(
      ([value, then]) => `when it is ${value}, it gives ${then}`,
    );
    const end =
      rest % 2 === 1
        ? `In every other case it gives ${answer(x, x.count - 1)}.`
        : 'When it is none of these, it gives #N/A.';
    return `compares ${x.p(0)} with each value: ${lines.join('; ')}. ${end}`;
  },
  AND: (x) =>
    onlyTexts(x, 'AND') ??
    `gives TRUE when all of these are true, and otherwise FALSE: ${x.listed() || 'nothing'}.${loose(x)}${oneForAll(x)}`,
  OR: (x) =>
    onlyTexts(x, 'OR') ??
    `gives TRUE when at least one of these is true, and otherwise FALSE: ${x.listed() || 'nothing'}.${loose(x)}${oneForAll(x)}`,
  NOT: (x) =>
    noCondition(x) ??
    `turns it around: gives FALSE when ${x.when(0)}, and otherwise TRUE.`,
  XOR: (x) =>
    onlyTexts(x, 'XOR') ??
    `gives TRUE when an odd number of these are true, such as only one of two, and otherwise FALSE: ${x.listed() || 'nothing'}.${loose(x)}${oneForAll(x)}`,
  IFERROR: (x) =>
    `gives ${x.has(1) ? answer(x, 1) : 'nothing'} when ${x.p(0)} is an error, whatever the error is. Otherwise it gives ${x.p(0)}.`,
  IFNA: (x) =>
    `gives ${answer(x, 1)} when ${x.p(0)} is #N/A, which means that nothing was found. Any other error still shows. Otherwise it gives ${x.p(0)}.`,
  LET: (x) => {
    const names = x
      .pairs(0, x.count - 1)
      .map(([name, value]) => `calls ${x.p(value)} "${x.p(name)}"`);
    return `${and(names)}. Then it gives ${x.p(x.count - 1)}.`;
  },
  LAMBDA: (x) =>
    x.count === 1
      ? `is a function of this formula itself. It gives ${x.p(0)}.`
      : `is a function of this formula itself. It takes ${and(Array.from({ length: x.count - 1 }, (_, index) => x.p(index)))}, and gives ${x.p(x.count - 1)}.`,
  CHOOSE: (x) =>
    typeof x.is(0) === 'number'
      ? `gives number ${x.is(0)} of these: ${all(x, 1)}.`
      : `gives one of these, and ${x.p(0)} says which, counted from 1: ${all(x, 1)}. It gives #VALUE! for any other number.`,

  VLOOKUP: (x) => lookup(x, 'column', 'column'),
  HLOOKUP: (x) => lookup(x, 'row', 'row'),
  XLOOKUP: (x) =>
    `looks for ${x.p(0)} in ${x.p(1)}, and gives what is in the same place in ${x.p(2)}, from ${Math.abs(x.is(5)) === 2 ? 'a' : x.is(5) === -1 ? 'the last' : 'the first'} ${x.isRow(1) ? 'column' : 'row'} where it finds it. ${modes(x, 4, 5)}${Math.abs(x.is(5)) === 2 ? ' When the value is there more than once, it can be any of those.' : ''} It gives ${x.has(3) && !x.isEmpty(3) ? x.p(3) : '#N/A'} when nothing is found. ${SAME_KIND}`,
  LOOKUP: (x) =>
    `looks for ${x.p(0)} in ${x.has(2) ? x.p(1) : `the first column or row of ${x.p(1)}`}, and gives what is in the same place in ${x.has(2) ? x.p(2) : 'its last column or row'}. ${x.divides(1) ? `Errors in ${x.p(1)} are skipped, so with a number that is larger than all of them it gives the last one that isn't an error.` : `It ${NEAREST}.`}`,
  INDEX: (x) => {
    const row = x.has(1) ? x.is(1) : 0;
    const column = x.has(2) ? x.is(2) : undefined;
    const ofRow =
      row === 0
        ? 'all rows'
        : row
          ? `row ${row}`
          : `the row that ${x.p(1)} says`;
    const area = x.has(3)
      ? `. There is more than one range, and ${x.p(3)} says which`
      : '';
    if (!x.has(2) && x.isBlock(0)) {
      if (x.inSheets) return `gives ${ofRow} of ${x.p(0)}.`;
      if (row !== 0)
        return `gives #REF!, because ${x.p(0)} has more than one row and more than one column. Then it needs a column number too.`;
    }
    if (!x.has(2))
      return `gives ${row === 0 ? 'all' : row ? `the value in place ${row}` : `the value in the place that ${x.p(1)} says,`} of ${x.p(0)}, counted from its first cell. When that isn't in it, it gives #REF!.`;
    return `gives what is in ${ofRow} and ${column === 0 ? 'all columns' : column ? `column ${column}` : `the column that ${x.p(2)} says`} of ${x.p(0)}, counted from its first cell${area}. When that isn't in it, it gives #REF!.`;
  },
  MATCH: (x) => {
    const type = x.has(2) ? x.is(2) : 1;
    const start = `gives the place of ${x.p(0)} in ${x.p(1)}, counted from the first cell of that range.`;
    const why = x.has(2) ? 'It' : 'Because the third part is left out, it';
    if (type === undefined)
      return `${start} ${x.p(2)} says which matches count. It gives #N/A when nothing is found.`;
    if (type === 0 || type === false)
      return `${start} Only an exact match counts, and it takes the first one.${signs(x, 0)} It gives #N/A when nothing is found. ${SAME_KIND}`;
    if (type < 0)
      return `${start} ${why} takes the nearest larger value when there is no exact match. The list has to go down from large to small for that. It gives #N/A when every value is smaller. ${SAME_KIND}`;
    return `${start} ${why} ${NEAREST}. ${SAME_KIND}`;
  },
  XMATCH: (x) =>
    `gives the place of ${x.p(0)} in ${x.p(1)}, counted from the first cell of that range. ${modes(x, 2, 3)} It gives #N/A when nothing is found. ${SAME_KIND}`,
  OFFSET: (x) => {
    const size = (index, kind, way) =>
      x.has(index) && !x.isEmpty(index)
        ? typeof x.is(index) === 'number'
          ? `${many(x.is(index), kind)} ${way}`
          : `as many ${kind}s ${way} as ${x.p(index)} says`
        : null;
    const [high, wide] = [size(3, 'row', 'high'), size(4, 'column', 'wide')];
    const move = (index, one) =>
      x.is(index) === 0
        ? null
        : `${typeof x.is(index) === 'number' ? many(x.is(index), one) : `as many ${one}s as ${x.p(index)} says`}`;
    const moves = [
      move(1, 'row') && `${move(1, 'row')} down`,
      move(2, 'column') && `${move(2, 'column')} to the right`,
    ].filter(Boolean);
    return `takes a block of cells that starts ${moves.length ? `${and(moves)} from` : 'at'} ${x.p(0)}. ${high || wide ? `It is ${[high, wide].filter(Boolean).join(' and ')}.` : `It is as large as ${x.p(0)}.`}`;
  },
  INDIRECT: (x) =>
    `uses ${x.p(0)} as the address of a cell or a range, and takes what is there. It gives #REF! when that is no address.${x.has(1) ? choice(x, 1, '', ' The address is written as R1C1.', ` ${x.p(1)} says whether the address is written as A1 or as R1C1.`) : ''}`,
  ROW: (x) =>
    x.count
      ? `gives the row number of ${x.p(0)}.`
      : 'gives the row number of the cell that this formula is in.',
  ROWS: (x) => `counts how many rows ${x.p(0)} has, filled in or not.`,
  COLUMN: (x) =>
    x.count
      ? `gives the column number of ${x.p(0)}. A is 1.`
      : 'gives the column number of the cell that this formula is in. A is 1.',
  COLUMNS: (x) => `counts how many columns ${x.p(0)} has, filled in or not.`,
  FILTER: (x) => {
    const line = x.hasRow(1) ? 'column' : 'row';
    const none = x.has(2)
      ? `It gives ${answer(x, 2)} when no ${line} fits.`
      : `It gives #CALC! when no ${line} fits, because the last part is left out.`;
    const byOne = and([
      ...new Set(
        Array.from({ length: x.inSheets ? x.count - 1 : 1 }, (_, index) =>
          x.isOne(index + 1),
        ).filter((name) => /^(?:AND|OR|XOR)$/.test(name ?? '')),
      ),
    ]);
    if (x.inSheets && x.texts(1).length > 0)
      return `gives an error, because ${and(x.texts(1))} isn't a condition. In Google Sheets, FILTER has only conditions behind its range. Put IFNA around it to show something when no ${line} fits.`;
    if (x.inSheets && byOne)
      return `can't choose ${line}s, because ${byOne} gives one answer for the whole range. Give each condition a part of its own.`;
    if (x.inSheets)
      return `gives the ${line}s of ${x.p(0)} where ${x.listed(1)}${x.count > 2 ? ', all at once' : ''}. It gives #N/A when no ${line} fits. It fills as many cells as it needs.`;
    if (byOne && !x.inSheets)
      return `gives all of ${x.p(0)} or no ${line} at all, because ${byOne} gives one answer for the whole range. ${none} With more than one column it gives #VALUE!. To choose ${line}s, put * between the conditions, or + for at least one of them.`;
    return `gives the ${line}s of ${x.p(0)} where ${x.when(1)}. ${none} It fills as many cells as it needs.`;
  },
  SORT: (x) => {
    if (x.inSheets) {
      const pairs = x.pairs(1).filter(([, up]) => x.has(up));
      if (pairs.length === 0)
        return `gives the rows of ${x.p(0)} in order${x.has(1) ? ` of ${nth(x, 1, 'column')}` : ' of the first column'}, going up, from the smallest to the largest.`;
      return `gives the rows of ${x.p(0)} in order of ${and(
        pairs.map(
          ([column, up]) =>
            `${typeof x.is(column) === 'number' ? `column ${x.is(column)}` : x.p(column)} (${x.is(up) === -1 ? 'going up, because Google Sheets takes -1 as TRUE, and FALSE goes down' : typeof x.is(up) === 'number' && ![0, 1].includes(x.is(up)) ? `${x.p(up)}, where Google Sheets asks for TRUE to go up or FALSE to go down` : (inOrder(x.is(up)) ?? `${x.p(up)} says up or down`)})`,
        ),
      )}.`;
    }
    if (given(x, 2) && ![1, -1, true, undefined].includes(x.is(2)))
      return `gives #VALUE!, because the order is ${x.p(2)}. In Excel it has to be 1 (up) or -1 (down).`;
    const by = x.is(3) ? 'row' : 'column';
    const order =
      x.has(2) && !x.isEmpty(2)
        ? inOrder(x.is(2))
        : 'up, from the smallest to the largest';
    return `gives ${x.p(0)} in order of ${x.has(1) && !x.isEmpty(1) ? nth(x, 1, by) : `the first ${by}, because that part is left out`}, going ${order ?? `up (1) or down (-1), as ${x.p(2)} says`}. It fills as many cells as it needs.`;
  },
  SORTBY: (x) =>
    `gives ${x.p(0)} in the order of ${and(
      x
        .pairs(1, x.count, true)
        .map(
          ([by, order]) =>
            `${x.p(by)} (${x.has(order) ? (inOrder(x.is(order)) ?? `${x.p(order)} says up or down`) : 'up, from the smallest to the largest'})`,
        ),
    )}. It fills as many cells as it needs.`,
  UNIQUE: (x) => {
    const line = x.is(1) ? 'column' : 'row';
    const each = `each different ${line} of ${x.p(0)} once`;
    return `gives ${choice(x, 2, `only the ${line}s of ${x.p(0)} that are there once`, each, `${each}, or only those that are there once, as ${x.p(2)} says`)}. It fills as many cells as it needs.`;
  },
  SEQUENCE: (x) => {
    const step = x.has(3) && !x.isEmpty(3) ? x.p(3) : '1';
    const lines = (index, one) => {
      const count = given(x, index) ? x.is(index) : 1;
      return typeof count === 'number'
        ? many(count, one)
        : `${x.p(index)} ${one}s`;
    };
    return `makes a list of numbers: ${lines(0, 'row')} and ${lines(1, 'column')}, from ${x.has(2) && !x.isEmpty(2) ? x.p(2) : '1'}, with ${step} more each time.`;
  },
  TRANSPOSE: (x) =>
    `turns ${x.p(0)}: its rows become columns, and its columns become rows.`,

  LEFT: (x) => howMany(x, 'first'),
  RIGHT: (x) => howMany(x, 'last'),
  MID: (x) =>
    `gives ${typeof x.is(2) === 'number' ? many(x.is(2), 'sign') : `as many signs as ${x.p(2)} says`} of ${x.p(0)}, from ${fromSign(x, 1)}. The first sign is 1. The answer is a text, also when it looks like a number.`,
  LEN: (x) => `counts the signs of ${x.p(0)}, spaces too.`,
  TRIM: (x) =>
    `takes the extra spaces out of ${x.p(0)}: those in front, those behind and all but one between two words. A hard space, which often comes from a web page, ${x.inSheets ? 'can stay' : 'stays'}.`,
  CLEAN: (x) =>
    `takes signs that can't be printed, such as line breaks, out of ${x.p(0)}.`,
  UPPER: (x) => `gives ${x.p(0)} in capitals.`,
  LOWER: (x) => `gives ${x.p(0)} in small letters.`,
  PROPER: (x) =>
    `gives ${x.p(0)} with a capital at the start of each word, and small letters after it. "McDonald" becomes "Mcdonald".`,
  FIND: (x) =>
    place(
      x,
      'Capital letters make a difference, and signs such as * have no meaning of their own.',
    ),
  SEARCH: (x) =>
    place(
      x,
      x.inSheets
        ? 'Capital letters make no difference.'
        : 'Capital letters make no difference. A ? stands for any one sign, and a * for any text.',
    ),
  SUBSTITUTE: (x) =>
    `puts ${x.p(2)} in the place of ${x.has(3) ? `number ${x.p(3)} of ` : 'every '}${x.has(3) ? x.p(1) : one(x, 1)} in ${x.p(0)}. Capital letters make a difference.`,
  REPLACE: (x) =>
    `puts ${x.p(3)} in the place of ${typeof x.is(2) === 'number' ? many(x.is(2), 'sign') : `as many signs as ${x.p(2)} says`} of ${x.p(0)}, from ${fromSign(x, 1)}.`,
  CONCATENATE: (x) => `joins ${all(x)} into one text.`,
  CONCAT: (x) => `joins ${all(x)} into one text, with nothing between them.`,
  TEXTJOIN: (x) =>
    `joins ${all(x, 2)} into one text, with ${x.p(0)} between them. ${x.is(1) === undefined ? `${x.p(1)} says whether empty cells are left out.` : x.is(1) ? 'Empty cells are left out.' : 'Empty cells count too, so two of them can come after each other.'}`,
  TEXT: (x) =>
    `writes ${x.p(0)} in the layout ${x.p(1)}. The answer is a text, so SUM skips it in a cell.`,
  VALUE: (x) =>
    `makes a number of the text ${x.p(0)}. It gives #VALUE! when that doesn't look like a number. Which sign is the decimal one depends on the settings of the ${x.inSheets ? 'file' : 'computer'}.`,
  NUMBERVALUE: (x) =>
    `makes a number of the text ${x.p(0)}${x.has(1) ? `, with ${x.p(1)} as the decimal sign${x.has(2) ? ` and ${x.p(2)} between the thousands` : ''}` : ', with the signs of the computer'}. It gives #VALUE! when that doesn't work.`,
  REPT: (x) =>
    `repeats ${x.p(0)}, ${typeof x.is(1) === 'number' ? many(x.is(1), 'time') : `as many times as ${x.p(1)} says`}.`,
  EXACT: (x) =>
    `gives TRUE when ${x.p(0)} and ${x.p(1)} are exactly the same, also in capital letters, and otherwise FALSE.`,
  CHAR: (x) =>
    x.is(0) === 10
      ? 'gives a line break, which is sign number 10.'
      : `gives the sign with number ${x.p(0)}.`,
  TEXTBEFORE: (x) => between(x, 'before'),
  TEXTAFTER: (x) => between(x, 'after'),
  TEXTSPLIT: (x) =>
    `cuts ${x.p(0)} into parts${x.isEmpty(1) ? '' : ` at each ${one(x, 1)}, and puts them next to each other`}${x.has(2) && !x.isEmpty(2) ? `${x.isEmpty(1) ? '' : ', and'} at each ${one(x, 2)} for a new row` : ''}. ${choice(x, 3, 'Empty parts are left out.', 'Empty parts stay.', `${x.p(3)} says whether empty parts are left out.`)} Each part is a text, also when it looks like a number.`,
  SPLIT: (x) =>
    `cuts ${x.p(0)} into parts, and puts them next to each other. It cuts at ${x.has(2) ? choice(x, 2, `each sign that is in ${x.p(1)}`, `the whole text ${x.p(1)}`, `each sign that is in ${x.p(1)}, or at the whole text, as ${x.p(2)} says`) : `each sign that is in ${x.p(1)}`}. ${x.has(3) ? choice(x, 3, 'Empty parts are left out.', 'Empty parts stay.', `${x.p(3)} says whether empty parts are left out.`) : 'Empty parts are left out.'}`,
  REGEXMATCH: (x) =>
    `gives TRUE when a part of ${x.p(0)} fits the pattern ${x.p(1)}, and otherwise FALSE.`,
  REGEXEXTRACT: (x) =>
    x.inSheets
      ? `gives the first part of ${x.p(0)} that fits the pattern ${x.p(1)}, or only what is in parentheses when the pattern has those. It gives #N/A when nothing fits.`
      : `gives ${x.is(2) === 1 ? 'every part' : x.is(2) === 2 ? 'what is in the parentheses of the pattern, for the first part' : 'the first part'} of ${x.p(0)} that fits the pattern ${x.p(1)}. It gives #N/A when nothing fits.${x.is(3) === 1 ? ' Capital letters make no difference.' : ''}`,
  REGEXREPLACE: (x) =>
    `puts ${x.p(2)} in the place of ${!x.inSheets && x.has(3) && x.is(3) !== 0 ? `number ${x.p(3)} of the parts` : 'every part'} of ${x.p(0)} that fits the pattern ${x.p(1)}.${!x.inSheets && x.is(4) === 1 ? ' Capital letters make no difference.' : ''}`,

  TODAY: () =>
    'gives the date of today. It is worked out again each time the sheet is calculated, so it changes by itself.',
  NOW: () =>
    'gives the date and time of now. It is worked out again each time the sheet is calculated, so it changes by itself.',
  DATE: (x) =>
    `makes a date of year ${x.p(0)}, month ${x.p(1)} and day ${x.p(2)}. A month or day that doesn't exist goes on counting: month 13 is January of the next year, and day 0 is the last day of the month before.`,
  DATEVALUE: (x) =>
    `makes a date of the text ${x.p(0)}. Whether 3/4 is March or April depends on the settings of the ${x.inSheets ? 'file' : 'computer'}. It gives #VALUE! when it can't read it. ${SERIAL}`,
  TIME: (x) =>
    `makes a time of ${x.p(0)} hours, ${x.p(1)} minutes and ${x.p(2)} seconds. From 24 hours on, it starts again at 0.`,
  YEAR: (x) => `gives the year of ${x.p(0)}, as a number.`,
  MONTH: (x) =>
    `gives the month of ${x.p(0)}, from 1 to 12. An empty cell gives ${x.inSheets ? '12' : '1'}.`,
  DAY: (x) => `gives the day of the month of ${x.p(0)}, from 1 to 31.`,
  HOUR: (x) => `gives the hour of ${x.p(0)}, from 0 to 23.`,
  MINUTE: (x) => `gives the minutes of ${x.p(0)}, from 0 to 59.`,
  WEEKDAY: (x) => {
    if (x.isEmpty(1) && !x.inSheets)
      return `gives #NUM!, because the last part is there but empty, which counts as 0. Write 1 there for a week that starts on Sunday, or 2 for Monday.`;
    const wrong = !x.inSheets && x.has(1) && noKind(x, WEEKDAY_KINDS);
    if (wrong) return wrong;
    const type = x.has(1) ? x.is(1) : 1;
    return `gives the day of the week of ${x.p(0)} as a number, ${(x.inSheets && type > 3 ? null : WEEKDAYS[type]) ?? `and ${x.p(1)} says which day is the first`}.${x.has(1) ? '' : ' That is because the last part is left out.'}`;
  },
  WEEKNUM: (x) => {
    const wrong =
      given(x, 1) && noKind(x, [1, 2, 11, 12, 13, 14, 15, 16, 17, 21]);
    if (wrong) return wrong;
    const type = given(x, 1) ? x.is(1) : 1;
    if (type === 21)
      return `gives the week number of ${x.p(0)} as in Europe (ISO): weeks start on Monday, and week 1 has the first Thursday of the year.`;
    return `gives the week number of ${x.p(0)}. Week 1 is the week with January 1, and weeks start on ${WEEKS[type] ?? `the day that ${x.p(1)} says`}${x.has(1) ? '' : ', because the last part is left out'}. The week numbers of Europe (ISO) can be different.`;
  },
  ISOWEEKNUM: (x) =>
    `gives the week number of ${x.p(0)} as in Europe (ISO): weeks start on Monday, and week 1 has the first Thursday of the year.`,
  EDATE: (x) =>
    `gives the same day as ${x.p(0)}, ${months(x)}. When that month has no such day, it takes its last day. ${SERIAL}`,
  EOMONTH: (x) =>
    x.is(1) === 0
      ? `gives the last day of the month of ${x.p(0)}. ${SERIAL}`
      : `gives the last day of a month: that of ${x.p(0)}, ${months(x)}. ${SERIAL}`,
  DATEDIF: (x) => {
    const unit = String(x.is(2) ?? '').toUpperCase();
    if (typeof x.is(2) === 'string' && !UNITS[unit])
      return `gives ${x.inSheets ? 'an error' : '#NUM!'}, because there is no unit ${x.p(2)}. It can be "Y", "M", "D", "MD", "YM" or "YD".`;
    return `counts the ${UNITS[unit] ?? `time, in the unit that ${x.p(2)} says,`} from ${x.p(0)} to ${x.p(1)}. It gives #NUM! when the start is after the end.${unit === 'MD' ? ' Microsoft warns that "MD" can give a wrong number.' : ''}`;
  },
  DAYS: (x) =>
    `counts the days from ${x.p(1)} to ${x.p(0)}. The end comes first in this function.`,
  NETWORKDAYS: (x) =>
    `counts the working days from ${x.p(0)} to ${x.p(1)}, both of them too. Saturdays and Sundays don't count${x.has(2) ? `, and neither do the dates in ${x.p(2)}` : '. Holidays do, because the last part is left out'}.`,
  WORKDAY: (x) =>
    `gives the date that is ${typeof x.is(1) === 'number' ? `${many(Math.abs(x.is(1)), 'working day')} ${x.is(1) < 0 ? 'before' : 'after'}` : `as many working days after`} ${x.p(0)}${typeof x.is(1) === 'number' ? '' : ` as ${x.p(1)} says`}. That day itself doesn't count. It skips Saturdays and Sundays${x.has(2) ? `, and the dates in ${x.p(2)}` : ". It doesn't skip holidays, because the last part is left out"}. ${SERIAL}`,

  ISBLANK: (x) =>
    `gives TRUE when ${x.p(0)} is empty, and otherwise FALSE. A cell with a formula that shows nothing ("") isn't empty.`,
  ISNUMBER: (x) =>
    `gives TRUE when ${x.p(0)} is a number or a date, and otherwise FALSE. A text that looks like a number isn't one. An error gives FALSE too.`,
  ISTEXT: (x) => `gives TRUE when ${x.p(0)} is a text, and otherwise FALSE.`,
  ISERROR: (x) =>
    `gives TRUE when ${x.p(0)} is an error, whatever the error is, and otherwise FALSE.`,
  ISNA: (x) =>
    `gives TRUE when ${x.p(0)} is #N/A, which means that nothing was found, and otherwise FALSE. Another error gives FALSE.`,
  N: (x) => `makes a number of ${x.p(0)}: TRUE is 1, and a text is 0.`,
  NA: () => 'gives the error #N/A, for "not available".',

  ARRAYFORMULA: (x) =>
    x.isSingle(0)
      ? `works out ${x.p(0)} for whole ranges. The answer is one value, and not one for each row, because of ${x.isSingle(0)}.`
      : !x.isUnsure(0)
        ? `works out ${x.p(0)} for each row, and fills a cell for each answer.`
        : `works out ${x.p(0)} for whole ranges. When that gives more than one answer, it fills a cell for each.`,
  QUERY: (x) =>
    `runs a question on ${x.p(0)}, in Google's own query language. The question is: ${x.p(1)}. ${x.has(2) && x.is(2) !== -1 ? (typeof x.is(2) === 'number' ? (x.is(2) === 0 ? 'The 0 says that there is no row with headings.' : `The ${x.is(2)} says that the first ${x.is(2) === 1 ? 'row holds' : `${x.is(2)} rows hold`} headings.`) : `${x.p(2)} says how many rows hold headings.`) : `Google Sheets guesses which rows hold headings, because the last part is ${x.has(2) ? '-1' : 'left out'}.`}`,
  IMPORTRANGE: (x) =>
    `brings over ${x.p(1)} from another file, at ${x.p(0)}. Someone has to allow that once, or it gives #REF!.`,
};
