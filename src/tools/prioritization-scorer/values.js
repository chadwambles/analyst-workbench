// The methods, their scores, and how each score is read. Rules R3 to R5 and R7
// in specs/prioritization-scorer.md.

import { cutText } from '../../lib/cutText.js';

export const isFilled = (text) => text.trim() !== '';

// R3. In the order they are offered.
export const METHODS = {
  rice: {
    words: 'RICE',
    line: 'Best when you can count who each option reaches.',
    parts: ['reach', 'impact', 'confidence', 'effort'],
  },
  wsjf: {
    words: 'WSJF',
    line: 'Best when waiting costs you something, and jobs differ in size.',
    parts: ['value', 'urgency', 'risk', 'size'],
  },
  moscow: {
    words: 'MoSCoW',
    line: 'Best when a date is fixed and something has to give.',
    parts: ['group', 'work'],
  },
};

// What each score is called. The effort of MoSCoW has a place of its own.
export const PART_WORDS = {
  reach: 'reach',
  impact: 'impact',
  confidence: 'confidence',
  effort: 'effort',
  value: 'value',
  urgency: 'urgency',
  risk: 'risk',
  size: 'job size',
  group: 'group',
  work: 'effort',
};

const SIZES = ['1', '2', '3', '5', '8', '13', '20'].map((size) => [size, size]);

// The scores to choose, as [saved, shown], in the order they are offered. The
// others are typed.
export const CHOICES = {
  impact: [
    ['3', '3 Massive'],
    ['2', '2 High'],
    ['1', '1 Medium'],
    ['0.5', '0.5 Low'],
    ['0.25', '0.25 Minimal'],
  ],
  confidence: [
    ['100', '100% High'],
    ['80', '80% Medium'],
    ['50', '50% Low'],
  ],
  value: SIZES,
  urgency: SIZES,
  risk: SIZES,
  size: SIZES,
  group: [
    ['must', 'Must'],
    ['should', 'Should'],
    ['could', 'Could'],
    ['wont', "Won't this time"],
  ],
};

export const isChoice = (part, value) =>
  value === '' || CHOICES[part].some(([saved]) => saved === value);

export const choiceWords = (part, value) =>
  CHOICES[part].find(([saved]) => saved === value)?.[1] ?? '';

const MOST = 1_000_000_000;
const upperFirst = (text) => text[0].toUpperCase() + text.slice(1);

// R4. A typed reach or effort as { hundredths }, a whole number so that nothing
// is rounded, or { problem } in words. null when it is empty.
export function readNumber(part, text) {
  const typed = text.trim();
  if (!typed) return null;
  if (/^[+-]?[\d.\s]*,[\d.,\s]*$/.test(typed) && /\d/.test(typed)) {
    return { problem: 'Type numbers without commas, such as 1000 or 1.5.' };
  }
  const match = typed.match(/^(-?)(\d*)(?:\.(\d+))?$/);
  if (!match || !/\d/.test(typed)) {
    return { problem: `"${typed}" is not a number.` };
  }
  const [, minus, whole, decimals = ''] = match;
  const name = upperFirst(PART_WORDS[part]);
  const isZero = !/[1-9]/.test(typed);
  if (part !== 'reach' && (minus || isZero)) {
    return { problem: `${name} has to be more than 0.` };
  }
  if (minus && !isZero) return { problem: `${name} can't be less than 0.` };
  if (decimals.length > 2) return { problem: 'Use up to two decimal places.' };
  const hundredths = Number(whole || 0) * 100 + Number(decimals.padEnd(2, '0'));
  if (hundredths > MOST * 100) {
    return { problem: `Numbers can go up to ${MOST}.` };
  }
  return { hundredths };
}

const plain = (text) =>
  text.trim().toLowerCase().replace(/\s+/g, ' ').replaceAll('\u2019', "'");

// A number with a comma or a period in it. Not a number: NaN.
const toNumber = (text) =>
  /^(\d+([.,]\d+)?|[.,]\d+)$/.test(text)
    ? Number(text.replace(',', '.'))
    : Number.NaN;

// "2", "High" or "2 High".
const byNumberOrWord = (part, words, number) =>
  CHOICES[part].find(
    ([saved, shown]) =>
      Number(saved) === number ||
      plain(shown) === words ||
      plain(shown).split(' ')[1] === words,
  )?.[0] ?? null;

function readConfidence(words) {
  const [, digits, percent] = words.match(/^(.*?)\s*(%?)$/);
  const number = toNumber(digits);
  // A spreadsheet holds 80% as 0.8, and 100% as 1.
  const isShare = !percent && number <= 1;
  return byNumberOrWord(
    'confidence',
    words,
    isShare ? Math.round(number * 10000) / 100 : number,
  );
}

// R15. A score from its words, as it is saved. '' when it is empty, and null
// when it is not one of the choices.
export function readChoice(part, text) {
  const words = plain(text);
  if (!words) return '';
  if (part === 'confidence') return readConfidence(words);
  if (part === 'group') {
    if (words === "won't" || words === 'wont') return 'wont';
    return (
      CHOICES.group.find(([, shown]) => plain(shown) === words)?.[0] ?? null
    );
  }
  return byNumberOrWord(part, words, toNumber(words));
}

// R15. An empty method is RICE.
export function readMethod(text) {
  const words = plain(text);
  if (!words) return 'rice';
  return Object.keys(METHODS).find((method) => method === words) ?? null;
}

// Which choices there are, for a message.
export function choiceList(part) {
  const words = CHOICES[part].map(([saved, shown]) =>
    part === 'group' ? shown : part === 'confidence' ? `${saved}%` : saved,
  );
  return `It can be ${words.slice(0, -1).join(', ')} or ${words.at(-1)}.`;
}

const NAMED = {
  impact: 'an impact',
  confidence: 'a confidence',
  value: 'a value',
  urgency: 'an urgency',
  risk: 'a risk',
  size: 'a job size',
  group: 'a group',
};

const shorten = (text) => (text.length > 60 ? `${cutText(text, 60)}...` : text);

// R9 and R15. One score from a paste or a file, as { value }, or { problem } in
// words. A reach or effort that can't be used stays as it is.
export function readScore(part, text) {
  if (!(part in CHOICES)) return { value: text.trim() };
  const value = readChoice(part, text);
  return value === null
    ? {
        problem: `"${shorten(text.trim())}" is not ${NAMED[part]}. ${choiceList(part)}`,
      }
    : { value };
}
