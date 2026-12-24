// The choices and the numbers of a card. Rules R3 and R4 in
// specs/kpi-cards.md.

export const isFilled = (text) => text.trim() !== '';

// R3. In the order they are offered. what and outOf are the words that ask for
// the parts of the calculation. A kind without one is not asked for it. join is
// what stands between them in a sentence.
export const KINDS = {
  number: {
    words: 'A number',
    also: ['number', 'count'],
    what: 'What is counted or added up?',
    prompt: 'such as orders sent back',
  },
  share: {
    words: 'A share, in %',
    also: ['share', 'percentage', '%'],
    what: 'Which part?',
    prompt: 'such as orders delivered on the promised day',
    outOf: 'Out of what?',
    outOfPrompt: 'such as all orders delivered',
    join: 'out of',
  },
  average: {
    words: 'An average',
    also: ['average'],
    what: 'What is added up?',
    prompt: 'such as minutes on the phone',
    outOf: 'Divided by what?',
    outOfPrompt: 'such as calls answered',
    join: 'divided by',
  },
  other: {
    words: 'Another way',
    also: ['other'],
    what: 'How is it worked out?',
    prompt: 'such as the middle value of all waiting times',
  },
};

const period = (words, often) => ({
  words,
  also: [`each ${words.toLowerCase()}`, often],
});
export const PERIODS = {
  day: period('Day', 'daily'),
  week: period('Week', 'weekly'),
  month: period('Month', 'monthly'),
  quarter: period('Quarter', 'quarterly'),
  year: period('Year', 'yearly'),
};

export const DIRECTIONS = {
  higher: { words: 'Higher', also: ['up'] },
  lower: { words: 'Lower', also: ['down'] },
};

// The parts that are chosen, not typed.
export const CHOICES = { kind: KINDS, every: PERIODS, better: DIRECTIONS };

export const isChoice = (part, value) =>
  value === '' || Object.hasOwn(CHOICES[part], value);

export const choiceWords = (part, value) => CHOICES[part][value]?.words ?? '';

const plain = (text) => text.trim().toLowerCase().replace(/\s+/g, ' ');

// R11. A choice from its words, as it is saved. '' when it is empty, and null
// when it is not one of them.
export function readChoice(part, text) {
  const typed = plain(text);
  if (!typed) return '';
  return (
    Object.entries(CHOICES[part]).find(
      ([, { words, also }]) => plain(words) === typed || also.includes(typed),
    )?.[0] ?? null
  );
}

// R3. Two parts that differ only in letter case or spaces are the same.
export const isSameText = (a, b) => plain(a) === plain(b);

const MOST = 1_000_000_000;
const LARGER = 'Try a larger unit, such as million dollars.';

const stripPercent = (text) => text.trim().replace(/\s*%$/, '');

// R4. A % after a share is only how someone wrote it. Text that can't be used
// stays as it was typed.
export const withoutPercent = (kind, text) =>
  kind === 'share' && readNumber(kind, text)?.hundredths !== undefined
    ? stripPercent(text)
    : text;

// R4. A typed baseline or target as { hundredths }, a whole number so that
// nothing is rounded, or { problem } in words. null when it is empty.
export function readNumber(kind, text) {
  if (!isFilled(text)) return null;
  // Without a kind, it can still become a share.
  const typed = kind === 'share' || !kind ? stripPercent(text) : text.trim();
  if (/^[+-]?[\d.\s]*,[\d.,\s]*$/.test(typed) && /\d/.test(typed)) {
    return { problem: 'Type numbers without commas, such as 1000 or 1.5.' };
  }
  const match = typed.match(/^(-?)(\d*)(?:\.(\d+))?$/);
  if (!match || !/\d/.test(typed)) {
    const hasUnit =
      /^[+-]?[\d.,]*\d\s*[\p{L}\p{Sc}%°]/u.test(typed) ||
      /^[+-]?\p{Sc}\s*[+-]?[\d.]/u.test(typed);
    return {
      problem:
        hasUnit && kind !== 'share'
          ? 'Type the number only. The unit has a field of its own.'
          : notNumber(text),
    };
  }
  const [, minus, whole, decimals = ''] = match;
  if (decimals.length > 2) return { problem: 'Use two decimals at most.' };
  const size = Number(whole || 0) * 100 + Number(decimals.padEnd(2, '0'));
  const hundredths = minus && size ? -size : size;
  if (kind === 'share' && (hundredths < 0 || hundredths > 100 * 100)) {
    return { problem: 'A share goes from 0 to 100.' };
  }
  if (hundredths > MOST * 100) {
    return { problem: `Numbers can go up to ${MOST}. ${LARGER}` };
  }
  if (hundredths < -MOST * 100) {
    return { problem: `Numbers can go down to -${MOST}. ${LARGER}` };
  }
  return { hundredths };
}

const notNumber = (text) => `"${text.trim()}" is not a number.`;

// 1250 as "12.5".
export function showNumber(hundredths) {
  const size = Math.abs(hundredths);
  const decimals = String(size % 100).padStart(2, '0');
  const shown = `${Math.floor(size / 100)}.${decimals}`.replace(/\.?0+$/, '');
  return hundredths < 0 ? `-${shown}` : shown;
}
