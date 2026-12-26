// R12 to R14 in specs/test-result-reader.md: what the result says in plain words,
// and the table with all numbers. The word "proven" is never in it.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { inQuotes, withEnd } from '../../lib/words.js';
import {
  earlyEnd,
  FLAGS,
  mainOf,
  openFlags,
  peopleIn,
  peopleOf,
  plannedOf,
  pointsOf,
  readNumber,
  wrongSizes,
} from './read.js';
import { rounded } from './stats.js';

export const whole = (number) =>
  number.toLocaleString('en-US', { maximumFractionDigits: 0 });
const nameOf = (what) => inQuotes(what).slice(1, -1);

const sizeOf = (text) => text.replace('-', '');
const inPoints = (text) => `${text} ${text === '1' ? 'point' : 'points'}`;
const isDown = (text) => text.startsWith('-');

const sideWords = (text) => {
  if (text === '0') return 'no change';
  return `a ${isDown(text) ? 'drop' : 'rise'} of ${inPoints(sizeOf(text))}`;
};

function verdictLine({ verdict, shares }) {
  const { difference, from, to } = rounded(shares);
  const moved =
    difference === '0'
      ? 'no difference'
      : `${isDown(difference) ? 'down' : 'up'} ${inPoints(sizeOf(difference))}`;
  if (verdict === 'close') {
    return `Too close to call: ${moved}. The real difference can be anything from ${sideWords(from)} to ${sideWords(to)}.`;
  }
  const [near, far] = isDown(from) ? [to, from] : [from, to];
  return `The new version did ${verdict}: ${moved}. The real difference is likely a ${isDown(from) ? 'drop' : 'rise'} of ${sizeOf(near)} to ${inPoints(sizeOf(far))}.`;
}

// How the range compares with the smallest difference that matters.
function mattersLine({ matters }, { verdict, shares }) {
  const line = pointsOf(matters);
  if (line === null) return '';
  const words = `the ${inPoints(String(line))} that ${line === 1 ? 'matters' : 'matter'} to you`;
  const ends = [shares.from, shares.to].map(Math.abs);
  const [near, far] = [Math.min(...ends), Math.max(...ends)];
  if (verdict === 'close') {
    return far < line
      ? `If there is a difference, it's likely less than ${words}.`
      : 'A difference that matters to you is still possible. This test was too small to rule it out.';
  }
  if (near >= line) return `Even at the low end, that is at least ${words}.`;
  return far < line
    ? `That is likely less than ${words}.`
    : `It can still be less than ${words}.`;
}

const canSay = ({ verdict, shares }) =>
  verdict === 'close'
    ? "This test doesn't show which version is better."
    : `In this test, ${shares.difference > 0 ? 'more' : 'fewer'} people did it with the new version, and that is unlikely to be only luck.`;

function cantSay({ numbers }, { good }, { verdict, shares }) {
  const { difference } = shares;
  const isAhead = difference > 0 === (good !== 'fewer');
  return [
    ...(verdict === 'close'
      ? [
          'Both versions do the same.',
          difference !== 0 &&
            (isAhead
              ? 'The new version is better, because it was ahead.'
              : 'The new version is worse, because it was behind.'),
        ]
      : [
          `The difference is exactly ${inPoints(sizeOf(rounded(shares).difference))}.`,
          'It will stay this way later, or with other people.',
        ]),
    numbers.length > 1 &&
      'Another number shows a winner. Those are ideas for the next test.',
  ].filter(Boolean);
}

const endLine = (result) =>
  ({
    stopped: 'The test was stopped because of what someone saw.',
    noPlan: 'There was no plan for how many people to have.',
    short: `The test ended with ${whole(peopleIn(result) ?? 0)} of the ${whole(plannedOf(result.planned) ?? 0)} planned people.`,
  })[earlyEnd(result)];

const FLAG_LINES = {
  size: (result) => {
    const wanted = wrongSizes(result);
    return `The groups were not the size they should be: ${whole(peopleOf(result.old))} and ${whole(peopleOf(result.new))}, instead of about ${whole(wanted.old)} and ${whole(wanted.new)}.`;
  },
  few: () => 'There were few people for this method.',
  end: endLine,
  picked: () => 'The main number was picked after seeing the results.',
};
const LOOKED_LINES = {
  looked: 'Someone looked at the results before the end.',
  unknown: 'Nobody knows if someone looked before the end.',
};

// The chance of a lucky winner, in whole percent.
const luckOf = (count) => Math.round(100 * (1 - 0.95 ** count));

function inMind(result) {
  const flagged = Object.fromEntries(
    Object.entries(FLAGS)
      .filter(([, { isFlagged }]) => isFlagged(result))
      .map(([flag, { why }]) => {
        const reason = result[why];
        const words = FLAG_LINES[flag](result);
        return [
          flag,
          isFilled(reason)
            ? `${words} Our reason: ${withEnd(reason, '.')}`
            : words,
        ];
      }),
  );
  const count = result.numbers.length;
  return [
    flagged.size,
    flagged.few,
    flagged.end,
    LOOKED_LINES[result.looked],
    flagged.picked,
    count > 1 &&
      `We counted ${count} numbers. Even without any real difference, there is a chance of about ${luckOf(count)} percent that at least one looks like a winner.`,
  ].filter(Boolean);
}

// See TextResult. Null while there is nothing to say.
export function resultOf(result) {
  const main = mainOf(result);
  const read = main && readNumber(result, main);
  if (!read || !isFilled(result.changed)) return null;
  const { old, new: fresh } = rounded(read.shares);
  const people = [result.old, result.new].map((text) => whole(peopleOf(text)));
  return {
    title: result.title,
    parts: [
      openFlags(result).length > 0 && {
        text: "Don't decide on this yet. Something about the test has to be checked first.",
      },
      { heading: 'We changed this', text: result.changed.trim() },
      {
        text: `${nameOf(main.what)}: ${whole(read.counts.old)} of ${people[0]} people with the old version (${old} percent), and ${whole(read.counts.new)} of ${people[1]} with the new version (${fresh} percent).`,
      },
      {
        text: [verdictLine(read), mattersLine(result, read)]
          .filter(Boolean)
          .join(' '),
      },
      { heading: 'You can say', items: [canSay(read)] },
      { heading: "You can't say", items: cantSay(result, main, read) },
      { heading: 'Keep in mind', items: inMind(result) },
    ].filter(Boolean),
  };
}

const copied = (toText) => (result) => {
  const all = resultOf(result);
  return all ? toText(all) : '';
};
export const resultText = copied(toMarkdownResult);
export const resultPlain = copied(toPlainResult);

const signed = (text) => (text === '0' || isDown(text) ? text : `+${text}`);
const SAYS = {
  better: 'Better',
  worse: 'Worse',
  close: 'Too close to call',
};
function whatItSays({ verdict, isFew }, isMain) {
  if (isMain || (verdict === 'close' && !isFew)) return SAYS[verdict];
  return isFew ? 'Too few people' : `Maybe ${verdict}. Test it again.`;
}

export const COLUMNS = [
  'What people did',
  'Old version',
  'New version',
  'Difference',
  'Likely range',
  'What it says',
];
// A row for each number that can be worked out: { id, cells }.
export function tableOf(result) {
  const main = mainOf(result);
  return result.numbers.flatMap((number) => {
    const read = readNumber(result, number);
    if (!read) return [];
    const { old, new: fresh, difference, from, to } = rounded(read.shares);
    return [
      {
        id: number.id,
        cells: [
          number.what.trim(),
          `${old} percent (${whole(read.counts.old)})`,
          `${fresh} percent (${whole(read.counts.new)})`,
          signed(difference),
          `${signed(from)} to ${signed(to)}`,
          whatItSays(read, number === main),
        ],
      },
    ];
  });
}
