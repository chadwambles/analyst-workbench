// R9 and R10 in specs/quality-requirements.md: a need without a number, and one that
// is very hard to reach.
import { isFilled } from '../../lib/sheet/work.js';
import { oneOf, tidy, whole } from '../../lib/words.js';

const COUNTS = [
  ...['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'],
  ...['eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'],
  ...['fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'],
  ...['thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'],
  ...['hundred', 'thousand', 'million', 'half', 'once', 'twice'],
  ...['daily', 'hourly', 'weekly', 'monthly'],
  // These have no number, and can be tested.
  ...['every', 'all', 'no', 'none', 'never', 'always', 'only'],
];
const NUMBER = new RegExp(`\\p{N}|${whole(oneOf(COUNTS)).source}`, 'iu');

const HARD = [
  'zero downtime',
  'no downtime',
  'never down',
  'never be down',
  'never goes down',
  'always available',
  'always on',
  'always up',
  '24/7',
  '24x7',
  'around the clock',
  'instant',
  'instantly',
  'immediately',
  'real time',
  'real-time',
  'realtime',
];
const VERY_HARD = new RegExp(
  [
    // 100, or 99.99 and up.
    '(?<![\\p{L}\\p{N}.,])(?:100(?:[.,]0+)?|99[.,]99\\d*) ?(?:%|(?:percent|per cent)(?!\\p{L}))',
    '(?<![\\p{L}\\p{N}.,])(?:zero|no|0) (?:bugs|errors|defects|data loss)(?!\\p{L})',
    whole(oneOf(HARD)).source,
  ].join('|'),
  'iu',
);
const IN = ['speed', 'load', 'uptime', 'recovery', 'other'];

export const isNeed = ({ needed, need }) => needed === 'yes' && isFilled(need);

// What is wrong with a need: { id: 'number' }, { id: 'hard', word } or null. With a
// reason too, because the reason closes it and doesn't take it away.
export function findingOf(row) {
  if (!isNeed(row)) return null;
  const need = tidy(row.need);
  const hard = IN.includes(row.topic) && need.match(VERY_HARD);
  if (hard) return { id: 'hard', word: hard[0] };
  return NUMBER.test(need) ? null : { id: 'number' };
}
