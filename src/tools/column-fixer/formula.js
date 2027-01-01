// The formula that does in a sheet what the page does. R12 in specs/column-fixer.md.
// It says "check" for everything that it can't prove, so every part is built up again from
// what was found and compared with what was written.
import {
  isDays,
  MONTH_NAMES,
  MONTHS,
  readDate,
  WEEKDAY_NAMES,
  WEEKDAYS,
} from './dates.js';
import { CURRENCIES, readNumber } from './numbers.js';
import { tidy } from './read.js';

// Excel takes 8,192 characters, also of the longer names that it saves UNICHAR and
// NUMBERVALUE under, and in the last row of a sheet. Otherwise a workbook can't be saved.
const MAX_LENGTH = 8192;
function lengthInSheet(formula, cell) {
  const [, column, row] = /^(\D+)(\d+)$/.exec(cell.trim()) ?? [];
  const cells = column ? formula.split(cell).length - 1 : 0;
  const names = formula.match(/UNICHAR|NUMBERVALUE/g)?.length ?? 0;
  return formula.length + cells * (7 - (row?.length ?? 7)) + names * 6;
}
// A formula for a date in 1900 can't tell its February 29 from a real day.
const FIRST_YEAR = 1901;

const SIGNS = { '/': 's', '-': 'd', '.': 'p' };
const SPACES = { '\u2009': 8201, '\u2212': 8722, '\u2019': 8217 };

// ---- What the clean rows have ----

// The way that one value is written, as a token without anything of the value in it.
const CLEAN_DATE = /^\d{4}-\d{2}-\d{2}/;
export function formOf({ value, becomes, isYearFirst }) {
  const text = tidy(value);
  // 12500 and 20270304 are plain numbers in a column of numbers.
  const isNumber = Boolean(becomes) && !CLEAN_DATE.test(becomes);
  if (!isNumber && isDays(text)) return 'days';
  const date = isNumber ? null : readDate(text);
  if (date) {
    const { way, a, b, year, clock } = date;
    const own = isYearFirst ? 'yf' : way === 'dm' && a === b ? 'same' : way;
    return `${own}.${year.length}.${clock}`;
  }
  const number = readNumber(text);
  if (!number) return '';
  if (number.science) return 'science';
  const { digits, shape, isPercent, money, joints } = number;
  const length = (digits.whole ?? digits.front + digits.behind).length;
  const group = digits.group ?? 'g';
  // A sheet keeps 15 digits, so with more the formula can't prove its answer. It puts a 1
  // before the decimals, so that their zeros stay.
  const all = `${digits.whole ?? digits.front + digits.behind}${digits.part ?? ''}`;
  const isLong =
    all.replace(/^0+/, '').length > 15 || (digits.part ?? '').length > 14;
  const isLeft = digits.isBare || isLong || (group && length > 9);
  return [
    `n${shape}`,
    isPercent ? '%' : '',
    money,
    group,
    digits.either || digits.hasPart ? 'd' : '',
    joints.join(''),
    isLeft ? 'x' : '',
  ].join('.');
}
// The signs that the formula has to take out: between the parts of a date, and hidden ones.
const extrasOf = (value) => [
  ...Object.keys(SIGNS)
    .filter((sign) => value.includes(sign))
    .map((sign) => `+${SIGNS[sign]}`),
  ...Object.keys(SPACES)
    .filter((sign) => value.includes(sign))
    .map((sign) => `+${SPACES[sign]}`),
];

const isLeftToPage = ({ becomes, isYearOpen }) =>
  /^1900-/.test(becomes) || Boolean(isYearOpen);
// Each way of writing with how many there are, the most common first. No value is in it.
export function formsIn(rows) {
  const isDone = rows.filter((row) => row.becomes !== '');
  const many = new Map();
  for (const row of isDone) {
    const form = formOf(row);
    // The year 1900 is left to the page. So is 03-03-03 when nobody knows where the year
    // is, because the formula would read 27-03-14 too.
    const own = isLeftToPage(row) ? 'old' : form;
    many.set(own, (many.get(own) ?? 0) + 1);
  }
  return [
    ...[...many]
      .toSorted(([, one], [, two]) => two - one)
      .map(([form, count]) => `${form}:${count}`),
    ...new Set(isDone.flatMap(({ value }) => extrasOf(value))),
  ];
}
// What formOf can give. Saved work and files can have been changed by hand, and a formula
// that is made of something else would break the page, so nothing else is ever used.
const DATE_FORM =
  /^(?:(?:(?:w?(?:dn|nd)|iso|dm|same)\.[24]|yf\.2)\.(?:h(?:12|24)s?T?c?x?)?|dig\.4\.)$/;
const NUMBER_FORM = new RegExp(
  `^n[pmab]\\.%?\\.(?:${Object.keys(CURRENCIES)
    .map((sign) => sign.replace('$', '\\$'))
    .join('|')})?\\.[gsq]?\\.d?\\.[0-4]{0,5}\\.x?$`,
);
const isForm = (form) =>
  ['days', 'old', 'science'].includes(form) ||
  DATE_FORM.test(form) ||
  NUMBER_FORM.test(form);
// A form with how many there are, such as dm.4.:16.
export function readForm(token) {
  const [, form, count] = /^(.*):(\d{1,6})$/.exec(token) ?? [];
  return form !== undefined && isForm(form)
    ? { form, count: Number(count) }
    : null;
}
const countsIn = (forms) => forms.map(readForm).filter(Boolean);
const has = (forms, extra) => forms.includes(`+${extra}`);

// ---- Pieces of a formula ----

const quoted = (text) => `"${text.replaceAll('"', '""')}"`;
const without = (text, sign, by = ' ') =>
  `SUBSTITUTE(${text},${sign},${quoted(by)})`;
const and = (parts) => `AND(${parts.join(',')})`;
// The value, or an error when something isn't as it was written.
const when = (value, parts) => `${value}/${and(parts)}`;

function tidied(cell, forms, more = []) {
  const hidden = ['CHAR(160)', 'UNICHAR(8239)'].concat(
    has(forms, 8201) ? ['UNICHAR(8201)'] : [],
  );
  const text = [...hidden, ...more].reduce(
    (inner, sign) => without(inner, sign),
    cell,
  );
  return text;
}

// ---- Dates ----

const list = (names) => quoted(` ${names.join(' ')} `);

function dateParts({ cell, forms, order, years }, form) {
  const [way, digits, clock] = form.split('.');
  const text = `TRIM(${tidied(cell, forms)})`;
  if (way === 'days')
    return when(text, [
      `LEN(${text})=5`,
      `TEXT(${text}*1,"0")=${text}`,
      `${text}*1>9999`,
    ]);
  if (way === 'dig') {
    const day = `DATE(LEFT(${text},4),MID(${text},5,2),RIGHT(${text},2))`;
    return when(day, [
      `YEAR(${day})&TEXT(MONTH(${day}),"00")&TEXT(DAY(${day}),"00")=${text}`,
      `LEFT(${text},4)*1>${FIRST_YEAR - 1}`,
    ]);
  }
  const isNamed = /d$/.test(way) || /dn$/.test(way);
  let own = text;
  if (isNamed || clock.includes('c')) own = without(own, '", "');
  if (clock.includes('T')) own = without(own, '"T"');
  for (const [sign, id] of Object.entries(SIGNS))
    if (has(forms, id)) own = without(own, quoted(sign));
  const wide = `SUBSTITUTE(${own}," ",REPT(" ",99))`;
  const part = (nr) => `TRIM(MID(${wide},${nr * 99 - 98},99))`;

  const isWeek = way.startsWith('w');
  const from = isWeek ? 1 : 0;
  const places =
    {
      iso: [3, 2, 1],
      yf: [3, 2, 1],
      dn: [1, 2, 3],
      nd: [2, 1, 3],
    }[way.replace(/^w/, '')] ?? (order === 'mdy' ? [2, 1, 3] : [1, 2, 3]);
  const [d, m, y] = places.map((nr) => part(nr + from));
  const month = isNamed
    ? `(FIND(UPPER(LEFT(${m},3)),${quoted(MONTHS.join(''))})+2)/3`
    : m;
  const year =
    digits === '4'
      ? y
      : years === '2000'
        ? `2000+${y}`
        : `${y}+IF(${y}*1<30,2000,1900)`;
  const day = `DATE(${year},${month},${d})`;
  const checks = [
    // 3/4/2027/ has something after its last part.
    `RIGHT(${own},1)<>" "`,
    `LEN(${d})<3`,
    ...(isNamed ? [] : [`LEN(${m})<3`]),
    digits === '4' ? `YEAR(${day})&""=${y}` : `RIGHT(YEAR(${day}),2)=${y}`,
    `TEXT(DAY(${day}),"00")=RIGHT("0"&${d},2)`,
    isNamed
      ? `FIND(" "&UPPER(${m})&" ",${list(MONTH_NAMES)})>0`
      : `TEXT(MONTH(${day}),"00")=RIGHT("0"&${m},2)`,
  ];
  if (digits === '4') checks.push(`${y}*1>${FIRST_YEAR - 1}`);
  // 27-3-14 can't have its year in front.
  // Neither can 27/03/14 or 27 03 14.
  if (way === 'yf')
    checks.push(
      `LEN(${d})=2`,
      `LEN(${m})=2`,
      `MID(${text},3,1)&MID(${text},6,1)="--"`,
    );
  // Only 3/3/2027 is clear without an order.
  if (way === 'same' && order === '') checks.push(`${d}*1=${m}*1`);
  if (isWeek)
    checks.push(
      `FIND(" "&UPPER(${part(1)})&" ",${list(WEEKDAY_NAMES)})>0`,
      `FIND(UPPER(LEFT(${part(1)},3)),${quoted(WEEKDAYS.join(''))})=WEEKDAY(${day})*3-2`,
    );
  const next = 4 + from;
  if (!clock) return when(day, [...checks, `${part(next)}=""`]);

  const hasSeconds = clock.includes('s');
  const isHalf = clock.startsWith('h12');
  const length = hasSeconds ? 8 : 5;
  const time = `RIGHT("0"&${part(next)},${length})`;
  const hours = `LEFT(${time},2)`;
  const minutes = `MID(${time},4,2)`;
  const seconds = `RIGHT(${time},2)`;
  const half = part(next + 1);
  const value = [
    isHalf ? `MOD(${hours},12)/24+(${half}="PM")/2` : `${hours}/24`,
    `${minutes}/1440`,
    hasSeconds && `${seconds}/86400`,
  ].filter(Boolean);
  const again = [hours, minutes, hasSeconds && seconds]
    .filter(Boolean)
    .map((one) => `TEXT(${one}*1,"00")`)
    .join('&":"&');
  return when(`(${day}+${value.join('+')})`, [
    ...checks,
    `${again}=${time}`,
    `LEN(${part(next)})<${length + 1}`,
    `${minutes}*1<60`,
    ...(hasSeconds ? [`${seconds}*1<60`] : []),
    ...(isHalf
      ? [
          `${hours}*1>0`,
          `${hours}*1<13`,
          `OR(${half}="AM",${half}="PM")`,
          `${part(next + 2)}=""`,
        ]
      : [`${hours}*1<24`, `${half}=""`]),
  ]);
}
const canDate =
  ({ order }) =>
  (form) =>
    (form === 'days' || DATE_FORM.test(form)) &&
    !form.endsWith('x') &&
    !(form.startsWith('dm.') && order === '');

function dateFormula(choices, chosen) {
  const { cell, forms } = choices;
  // 3/3/2027 is written like the others when the order is known.
  const own = [
    ...new Set(
      chosen.map((form) =>
        choices.order === '' ? form : form.replace(/^same/, 'dm'),
      ),
    ),
  ];
  const parts = own.map((form) => dateParts(choices, form));
  const all = parts.reduceRight((rest, part) => `IFERROR(${part},${rest})`);
  // 20270304 is a number in a sheet, and no number of days.
  const isReal = own.some((form) => form.startsWith('dig'))
    ? `IF(ISNUMBER(${cell}),${cell}<3000000,FALSE)`
    : `ISNUMBER(${cell})`;
  return framed(tidied(cell, forms), isReal, cell, all);
}
const framed = (text, isReal, cell, all) =>
  `=IFERROR(IF(TRIM(${text})="","",IF(${isReal},${cell},${all})),"check")`;

// ---- Numbers ----

const JOINED = [
  ['- ', '-'],
  ['( ', '('],
  [' )', ')'],
  [' -', '-'],
  [' %', '%'],
];
const MARKS = { period: '.', comma: ',' };
const SHAPES = { p: ['', ''], m: ['-', ''], a: ['(', ')'], b: ['', '-'] };
// 1234567 with a sign for thousands, as text. A sheet in any language gives the same.
const grouped = (sign) =>
  quoted(`[>=1000000]0\\${sign}000\\${sign}000;[>=1000]0\\${sign}000;0`);

const canNumber =
  ({ mark }) =>
  (form) => {
    if (!NUMBER_FORM.test(form)) return false;
    const [, , , group, part, , isLeft] = form.split('.');
    return !isLeft && (mark !== '' || (group !== 'g' && !part));
  };
function numberFormula({ cell, forms, mark, program }, chosen) {
  const all = chosen.map((form) => form.split('.'));
  const each = (at) => [...new Set(all.map((parts) => parts[at]))];
  const money = each(2).filter(Boolean);
  const joints = [...new Set(each(5).join(''))].map(Number);

  let text = tidied(cell, forms, money.map(quoted));
  if (has(forms, 8722)) text = without(text, 'UNICHAR(8722)', '-');
  if (has(forms, 8217)) text = without(text, 'UNICHAR(8217)', "'");
  text = `TRIM(${text})`;
  for (const nr of joints)
    text = without(text, quoted(JOINED[nr][0]), JOINED[nr][1]);

  // The digits with their signs, without what is around them.
  const around = [
    ...new Set(all.flatMap(([shape]) => SHAPES[shape.slice(1)])),
    ...each(1),
  ].filter(Boolean);
  const bare = [...new Set(around)].reduce(
    (inner, sign) => without(inner, quoted(sign), ''),
    text,
  );
  const decimal = MARKS[mark];
  const at = `FIND("${decimal}",${bare}&"${decimal}")`;
  const whole = mark ? `LEFT(${bare},${at}-1)` : bare;
  const part = `MID(${bare},${at}+1,99)`;
  const groups = [
    mark && (mark === 'comma' ? '.' : ','),
    each(3).includes('s') && ' ',
    each(3).includes('q') && "'",
  ].filter(Boolean);
  const digits = groups.reduce(
    (inner, sign) => without(inner, quoted(sign), ''),
    whole,
  );

  const looks = [...new Set(all.map(([shape, percent]) => shape[1] + percent))];
  const shaped = looks.map((look) => {
    const [front, behind] = SHAPES[look[0]];
    const own = [
      front && quoted(front),
      bare,
      look[1] && '"%"',
      behind && quoted(behind),
    ].filter(Boolean);
    return { look, words: `${text}=${own.join('&')}` };
  });
  const ways = [
    `${whole}=TEXT(${digits}*1,"0")`,
    ...groups.map((sign) => `${whole}=TEXT(${digits}*1,${grouped(sign)})`),
  ];
  const checks = [
    // A minus that is still there is one too many, as in (-500).
    `LEFT(${bare},1)<>"-"`,
    `LEN(${digits})<16`,
    ways.length > 1 ? `OR(${ways.join(',')})` : ways[0],
  ];
  // Two currencies in one value, such as $5 USD, are left on the page.
  if (money.length > 0)
    checks.push(
      `${money
        .map(
          (sign) =>
            `(LEN(${cell})-LEN(SUBSTITUTE(${cell},${quoted(sign)},"")))${sign.length > 1 ? `/${sign.length}` : ''}`,
        )
        .join('+')}<2`,
    );
  if (mark)
    checks.push(
      `TEXT(("1"&${part})*1,"0")="1"&${part}`,
      `RIGHT(${bare},1)<>"${decimal}"`,
    );
  if (around.length > 0)
    checks.push(
      shaped.length > 1
        ? `OR(${shaped.map(({ words }) => words).join(',')})`
        : shaped[0].words,
    );

  const read = groups
    .filter((sign) => sign === "'")
    .reduce((inner, sign) => without(inner, quoted(sign), ''), bare);
  let value = `${digits}*1`;
  if (mark)
    value =
      program === 'excel'
        ? `NUMBERVALUE(${read},"${decimal}","${mark === 'comma' ? '.' : ','}")`
        : `(${digits}&${part})/10^LEN(${part})`;
  const minus = looks.filter((look) => look[0] !== 'p');
  const isMinus =
    minus.length === looks.length
      ? 'TRUE'
      : `OR(${minus
          .map(([look]) =>
            look === 'b'
              ? `RIGHT(${text},1)="-"`
              : `LEFT(${text},1)="${look === 'm' ? '-' : '('}"`,
          )
          .join(',')})`;
  if (minus.length > 0)
    value = isMinus === 'TRUE' ? `-1*${value}` : `IF(${isMinus},-1,1)*${value}`;
  const percents = looks.filter((look) => look[1]);
  if (percents.length > 0)
    value +=
      percents.length === looks.length
        ? '/100'
        : `/IF(ISNUMBER(FIND("%",${text})),100,1)`;
  return framed(
    tidied(cell, forms),
    `ISNUMBER(${cell})`,
    cell,
    when(value, checks),
  );
}

// ---- The formula ----

// What reads 2027-03-04T14:30 or 14/3/2027, 14:30 reads the same with only a space too.
const isRead = (chosen, form) =>
  chosen.some(
    (one) =>
      one === form || one.replace(/(\.h(?:12|24)s?)T?c?$/, '$1') === form,
  );
// The most common ways of writing that fit in one formula.
function made(choices) {
  const isDate = choices.kind === 'date';
  const make = isDate ? dateFormula : numberFormula;
  const can = (isDate ? canDate : canNumber)(choices);
  let chosen = [];
  let formula = '';
  for (const { form } of countsIn(choices.forms)) {
    if (!can(form) || isRead(chosen, form)) continue;
    // Without the ones that the new one reads too.
    const all = [...chosen.filter((one) => !isRead([form], one)), form];
    const next = make(choices, all);
    if (lengthInSheet(next, choices.cell) > MAX_LENGTH) continue;
    chosen = all;
    formula = next;
  }
  return { chosen, formula };
}
// Between the parts, and not in a text.
const withSemicolons = (formula) =>
  formula
    .split(/("(?:[^"]|"")*")/)
    .map((piece, nr) => (nr % 2 ? piece : piece.replaceAll(',', ';')))
    .join('');

export function formulaFor(choices) {
  const { formula } = made(choices);
  return choices.semicolon ? withSemicolons(formula) : formula;
}
export const coversRow = (row, choices) =>
  row.becomes !== '' &&
  !isLeftToPage(row) &&
  isRead(made(choices).chosen, formOf(row));
// For how many of the values it works, which can also be said when the values are gone.
export function coveredCount(choices) {
  const { chosen } = made(choices);
  return countsIn(choices.forms)
    .filter(({ form }) => isRead(chosen, form))
    .reduce((sum, { count }) => sum + count, 0);
}
