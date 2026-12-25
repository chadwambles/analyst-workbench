// What the tool finds in the words of a bug report. Rules R8 to R11 and R13 in
// specs/bug-report.md.
import { tidy, wordFinder } from '../../lib/words.js';

const EMAIL =
  /[\p{L}\p{N}._%+-]+@([\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,})(?![\p{L}\p{N}])/gu;
const MADE_UP =
  /^(?:.+\.)?example\.(?:com|org|net)$|\.(?:example|test|invalid)$/i;
const hasEmail = (text) =>
  [...text.matchAll(EMAIL)].some(([, domain]) => !MADE_UP.test(domain));

// The check that card numbers have (Luhn).
const isCard = (digits) =>
  [...digits].reverse().reduce((sum, digit, index) => {
    const value = Number(digit) * (index % 2 ? 2 : 1);
    return sum + (value > 9 ? value - 9 : value);
  }, 0) %
    10 ===
  0;
const NUMBERS = /(?<!\d)\d+(?:[ -]\d+)*(?!\d)/g;
// Also with other digits behind it, such as the date it ends.
const hasCard = (text) =>
  (text.match(NUMBERS) ?? []).some((number) => {
    const groups = number.split(/[ -]/);
    return groups.some((_, from) =>
      groups.some((__, to) => {
        const digits = groups.slice(from, to + 1).join('');
        return digits.length >= 13 && digits.length <= 19 && isCard(digits);
      }),
    );
  });

const NOT_A_PASSWORD = new Set(
  'wrong incorrect correct right invalid valid empty blank missing required needed too not never always still accepted refused rejected saved hidden visible shown reset changed expired the a an in on sent gone there longer shorter'.split(
    ' ',
  ),
);
const PASSWORD =
  /(?<![\p{L}\p{N}])(?:password|passcode|pwd|pin)(?: code)?(?![\p{L}\p{N}])\s*(?:is(?![\p{L}\p{N}])\s*:?|[:=])\s*(\S+)/giu;
const hasPassword = (text) =>
  [...text.matchAll(PASSWORD)].some(([, word]) => {
    const bare = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    // Such as ****.
    return bare !== '' && !NOT_A_PASSWORD.has(bare.toLowerCase());
  });

export function privateKind(text) {
  if (hasEmail(text)) return 'an email address';
  if (hasCard(text)) return 'a card number';
  return hasPassword(text) ? 'a password' : '';
}

// Words in quotes are what the screen says.
const QUOTED =
  /["\u201c][^"\u201c\u201d]*["\u201d]|(?<![\p{L}\p{N}])['\u2018][^'\u2018\u2019]*['\u2019](?![\p{L}\p{N}])/gu;
const outsideQuotes = (find) => (text) => find(text.replace(QUOTED, ' '));

const saysFailed = wordFinder([
  "doesn't work",
  'does not work',
  "didn't work",
  'did not work',
  'not working',
  "isn't working",
  'is not working',
  'stopped working',
  "won't work",
  'will not work',
  'is broken',
  'broken',
  'it broke',
  'it fails',
  'it failed',
  'fails',
  'failed',
  'it crashed',
  'crashes',
  'crashed',
  'is wrong',
  'goes wrong',
  'went wrong',
  'an error',
  'error',
  'errors',
  'an issue',
  'a problem',
  'is buggy',
  'a bug',
  'bug',
  'nothing works',
]);

// Ten words or fewer, without a number or anything from the screen in quotes.
export function failedWords(text) {
  const words = tidy(text);
  const isShort = words.split(' ').length <= 10;
  const isPrecise = /\d/.test(words) || words.search(QUOTED) !== -1;
  return isShort && !isPrecise ? saysFailed(words) : '';
}

export const twoBugsWords = outsideQuotes(
  wordFinder([
    'also',
    'another bug',
    'another problem',
    'another issue',
    'another thing',
    'second problem',
    'second bug',
    'second issue',
    'by the way',
    'besides that',
    'in addition',
    'on top of that',
    "while you're at it",
    'unrelated',
    'separately',
    'two bugs',
    'two problems',
    'two issues',
  ]),
);

export const unclearWords = outsideQuotes(
  wordFinder([
    'as usual',
    'as normal',
    'as always',
    'the usual',
    'like normal',
    'normally',
    'somehow',
    'something',
    'some stuff',
    'stuff',
    'etc',
    'and so on',
    'and so forth',
    'play around',
    'click around',
    'clicked around',
    'mess around',
    'try a few things',
    'tried a few things',
    'do some things',
    'did some things',
    'a few times',
    'whatever',
    'random',
    'randomly',
    'use the app',
    'use the site',
    'use it',
    'used the app',
    'used the site',
    'the normal way',
    'you know',
  ]),
);

// Every text above the steps.
export const FIELDS = [
  { part: 'title', label: 'Name of the report' },
  { part: 'happened', label: 'What happened' },
  { part: 'expected', label: 'What you expected' },
  { part: 'place', label: 'Where' },
  { part: 'version', label: 'Version and device' },
  { part: 'extra', label: 'Anything else' },
];

const privateLine = (text) => {
  const kind = privateKind(text);
  return kind && `Private detail: ${kind}. Take it out before you send this.`;
};
const inWords = (text) =>
  privateKind(text) ? 'Text with a private detail' : text;

// R13. The rows with something found, for FoundList.
export function rowsOf(report) {
  const { happened, reason, steps } = report;
  const failed = failedWords(happened);
  const two = twoBugsWords(happened);
  return [
    ...FIELDS.map(({ part, label }) => ({
      id: part,
      above: label,
      words: inWords(report[part]),
      lines: [
        privateLine(report[part]),
        ...(part === 'happened'
          ? [
              failed &&
                `Says only that it failed: "${failed}". What did you see?`,
              two &&
                `This may be two bugs: "${two}". If it is, write a report for each.`,
            ]
          : []),
      ],
      keep: reason,
    })),
    ...steps.map(({ id, text, keep }, index) => {
      const unclear = unclearWords(text);
      return {
        id,
        number: index + 1,
        words: inWords(text),
        lines: [
          privateLine(text),
          unclear &&
            `Someone else can't follow this: "${unclear}". What exactly did you do?`,
        ],
        keep,
      };
    }),
  ]
    .map((row) => ({ ...row, lines: row.lines.filter(Boolean) }))
    .filter(({ lines }) => lines.length > 0);
}

// For the exports.
export function foundWords({ text }) {
  const kind = privateKind(text);
  const unclear = unclearWords(text);
  return [
    kind && `Private detail: ${kind}`,
    unclear && `Not clear: "${unclear}"`,
  ]
    .filter(Boolean)
    .join('; ');
}
