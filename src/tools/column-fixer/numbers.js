// Reading one number. R9 in specs/column-fixer.md. Whether the sign in 1,234 is for
// thousands takes the whole column, in clean.js.

// Signs and words of a currency, and what they stand for.
export const CURRENCIES = {
  $: 'USD',
  '€': 'EUR',
  '£': 'GBP',
  '¥': 'JPY',
  '₹': 'INR',
  '₩': 'KRW',
  '₺': 'TRY',
  '₽': 'RUB',
  '₪': 'ILS',
  ...Object.fromEntries(
    'USD EUR GBP JPY CNY INR KRW TRY RUB ILS CAD AUD NZD CHF SEK NOK DKK PLN CZK HUF RON MXN BRL ZAR SGD HKD THB AED SAR'
      .split(' ')
      .map((word) => [word, word]),
  ),
};
const MONEY = Object.keys(CURRENCIES)
  .map((sign) => sign.replace('$', '\\$'))
  .join('|');

const WHOLE = new RegExp(
  `^(-|\\()?( ?)(${MONEY})?( ?)(-)?((?:\\d[\\d.,' ]*)?\\d|[.,]\\d+)( ?)(%)?( ?)(${MONEY})?( ?)(-|\\))?$`,
);
// 1.2E+05, as a narrow cell shows it. Without the + it can be a code.
const SCIENCE = /^(-?)(\d)(?:[.,](\d+))?E([+-]\d{1,3})$/i;

const NAMES = { ',': 'comma', '.': 'period' };
const other = { comma: 'period', period: 'comma' };

// The digits: { whole, part, mark, group }, or { either } when the sign can be both.
// mark is the sign for decimals that this value proves, or ''.
function readDigits(text) {
  if (/^\d+$/.test(text)) return { whole: text, part: '', mark: '', group: '' };
  const spaced = /^(\d{1,3}(?:([ '])\d{3})(?:\2\d{3})*)(?:([.,])(\d+))?$/.exec(
    text,
  );
  if (spaced)
    return {
      whole: spaced[1].replace(/\D/g, ''),
      part: spaced[4] ?? '',
      mark: spaced[3] ? NAMES[spaced[3]] : '',
      group: spaced[2] === ' ' ? 's' : 'q',
      hasPart: Boolean(spaced[3]),
    };
  const grouped = /^(\d{1,3}(?:([.,])\d{3})(?:\2\d{3})*)(?:([.,])(\d+))?$/.exec(
    text,
  );
  if (grouped && grouped[2] !== grouped[3]) {
    const [, digits, sign, , part = ''] = grouped;
    const whole = digits.replace(/\D/g, '');
    const isOnce = digits.split(sign).length === 2;
    if (part !== '' || !isOnce)
      return {
        whole,
        part,
        mark: other[NAMES[sign]],
        group: 'g',
        hasPart: part !== '',
      };
    // 0,750 has a zero alone in front, so the sign is for decimals.
    if (!/^0[.,]/.test(digits)) {
      const [front, behind] = digits.split(sign);
      return { either: NAMES[sign], front, behind };
    }
  }
  const plain = /^(\d*)([.,])(\d+)$/.exec(text);
  if (!plain) return null;
  return {
    whole: plain[1] || '0',
    part: plain[3],
    mark: NAMES[plain[2]],
    group: '',
    hasPart: true,
    // The formula doesn't read .5
    isBare: plain[1] === '',
  };
}

// What is between the parts once the currency is out, and that the formula has to close.
const JOINTS = ['- ', '( ', ' )', ' -', ' %'];

// A number as it is written, or null. text has no hidden spaces.
export function readNumber(given) {
  const text = given.replaceAll('\u2212', '-').replaceAll('\u2019', "'");
  const science = SCIENCE.exec(text);
  if (science) {
    const [, minus, front, part = '', power] = science;
    return { science: { minus, digits: front + part, at: 1 + Number(power) } };
  }
  const found = WHOLE.exec(text);
  if (!found) return null;
  const [, front, , before, , inner, body, , percent, , after, , behind] =
    found;
  const isOpen = front === '(';
  const minuses = [front === '-', inner, behind === '-'].filter(Boolean).length;
  if (isOpen !== (behind === ')') || minuses + (isOpen ? 1 : 0) > 1)
    return null;
  if (before && after) return null;
  const digits = readDigits(body);
  if (!digits) return null;
  const money = before ?? after ?? '';
  const left = money
    ? text.replace(money, ' ').replace(/ {2,}/g, ' ').trim()
    : text;
  return {
    digits,
    isMinus: minuses > 0 || isOpen,
    isPercent: Boolean(percent),
    money,
    shape: isOpen ? 'a' : behind === '-' ? 'b' : minuses > 0 ? 'm' : 'p',
    joints: JOINTS.flatMap((joint, nr) => (left.includes(joint) ? [nr] : [])),
  };
}
export const looksLikeNumber = (text) => readNumber(text) !== null;

// Digits with the point moved, as text: 1250 with the point at 1 is 1.25.
export function asDecimal(digits, at, isMinus) {
  const padded = at <= 0 ? '0'.repeat(1 - at) + digits : digits.padEnd(at, '0');
  const point = Math.max(at, 1);
  const whole = padded.slice(0, point).replace(/^0+(?=\d)/, '');
  const part = padded.slice(point).replace(/0+$/, '');
  const text = part ? `${whole}.${part}` : whole;
  return isMinus && text !== '0' ? `-${text}` : text;
}
