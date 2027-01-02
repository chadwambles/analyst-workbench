// What was found in a test set: rule R8 in specs/ai-test-set.md.
import { findForms } from '../../lib/private/forms.js';
import { isFilled } from '../../lib/sheet/work.js';
import { wilson } from '../../lib/stats.js';

const FEW = 20;

// Words that two people would read in two ways, and small ones beside them.
const VAGUE = new Set(
  'ok okay tone short good correct helpful clear accurate right nice useful complete proper appropriate relevant polite friendly professional quality high answer answers reply response a an the and or it is be should must very really also as in of with'.split(
    ' ',
  ),
);
const wordsIn = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
// The exact words that an answer must be: "Good" in quotation marks, REFUSED, null or JSON.
const EXACT =
  /^(?:["\u201c\u2018'][^]+["\u201d\u2019']|[\p{Lu}\d_]{2,}|null|true|false|[[{][^]*[\]}])[.\s]*$/u;
// Languages without spaces between the words.
const NO_SPACES =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}]/u;
const isExact = (text) => EXACT.test(text.trim()) || NO_SPACES.test(text);
const isVague = (text) =>
  !isExact(text) && wordsIn(text).every((word) => VAGUE.has(word));

// The same, apart from capital letters, spaces and signs at the end.
const asOne = (ask) =>
  ask
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s.,;:!?\u2026]+$/u, '');

// Cards that the makers of payment programs publish for tests.
const TEST_CARDS = new Set([
  '4111111111111111',
  '4242424242424242',
  '5555555555554444',
  '4012888888881881',
  '4000056655665556',
  '5105105105105100',
  '5200828282828210',
  '378282246310005',
  '371449635398431',
  '6011111111111117',
  '6011000990139424',
  '30569309025904',
  '3530111333300000',
]);
const INVENTED = /@(?:[\w-]+\.)*(?:example\.(?:com|net|org)|[\w-]+\.example)$/i;
const NAMES = {
  email: 'an email address',
  phone: 'a phone number',
  card: 'a card number',
  iban: 'an IBAN',
};
const KEYS = ['key', 'password', 'link', 'privatekey'];
const isReal = (kind, words) => {
  if (kind === 'email') return !INVENTED.test(words);
  if (kind === 'card') return !TEST_CARDS.has(words.replace(/\D/g, ''));
  return true;
};
// Numbers that somebody says are a phone number, and the ones that start as a mobile one.
const PHONES = [
  /\b(?:phone|mobile|cell|tel|my number)\b[^\d(]{0,12}(?:\(\d{2,4}\) ?)?\d(?:[ -]?\d){6,12}(?![\d-])/i,
  /(?<![\d.,/-])0[67](?:[ -]?\d){8,9}(?![\d-])/,
  /(?<!\d)\(\d{3}\) ?\d{3}-\d{4}(?!\d)/,
];
const OTHER_NUMBER =
  /\b(?:order|parcel|invoice|ticket|article|item|customer|reference|ref|isbn|ean|serial)\b/i;
const IS_PASSWORD = /\bpassword is:? (?=\S*\d)(?=\S*\p{L})\S{6,}/iu;
const PARTS = {
  ask: '"What goes in"',
  must: '"A good answer must have"',
  never: '"It may never have"',
  why: '"Why it is here"',
};
function privateIn(question) {
  let found = null;
  for (const part of Object.keys(PARTS)) {
    const text = question[part];
    if (IS_PASSWORD.test(text)) return { kind: 'key', part };
    for (const { kind, from, to, isSure } of findForms(text)) {
      if (!isSure || !isReal(kind, text.slice(from, to))) continue;
      if (KEYS.includes(kind)) return { kind: 'key', part };
      if (NAMES[kind]) found ??= { kind, part };
    }
    if (!OTHER_NUMBER.test(text) && PHONES.some((form) => form.test(text)))
      found ??= { kind: 'phone', part };
  }
  return found;
}
const aboutPrivate = ({ kind, part }, number) =>
  kind === 'key'
    ? `Question ${number} has something that looks like a key or a password, under ${PARTS[part]}. If it is real, have it replaced where it came from. Taking it out here isn't enough.`
    : `Question ${number} has ${NAMES[kind]} in it, under ${PARTS[part]}. If it belongs to a person, use a made-up one. If it is your own public one, say so here.`;

// Closed questions are counted apart, so the result rests on the open ones.
const fewLine = (number, hasClosed) =>
  `With ${number} ${hasClosed ? 'open ' : ''}${number === 1 ? 'question' : 'questions'}, one answer more or less changes the result by ${Math.round(100 / number)} points. Even ${number} of ${number} right could be ${Math.round(wilson(number, number)[0] * 100)} percent.`;

// [{ nr, rows, words, isKept }]: first what is about the whole set, then by question.
export function findingsIn(item) {
  const { questions, decides, why } = item;
  const all = questions.length;
  const forSet = [];
  const addForSet = (nr, words) =>
    forSet.push({ nr, rows: [], words, isKept: isFilled(why) });
  const isHard = ({ kind }) => ['refuse', 'unknown', 'trick'].includes(kind);
  if (all >= 5 && !questions.some(isHard))
    addForSet(
      1,
      'No question here is of the kind "Should refuse", "Can\'t know the answer" or "Tries to trick it". Is there something that it should refuse, or can\'t know? If not, say why.',
    );
  if (all >= 10 && !questions.some(({ closed }) => closed === 'yes'))
    addForSet(
      5,
      "Keep some closed until the end. A question that helped you to improve the AI can't show any more how it does on something new. Only comparing, and changing nothing? Then you don't need them.",
    );
  if (decides === 'yes' && all > 0 && all < FEW)
    addForSet(
      6,
      fewLine(
        questions.filter(({ closed }) => closed !== 'yes').length || all,
        questions.some(({ closed }) => closed === 'yes'),
      ),
    );

  const first = new Map();
  const forRows = questions.flatMap((question, index) => {
    const number = index + 1;
    const found = [];
    const add = (nr, words, rows = [question.id]) =>
      found.push({ nr, rows, words, isKept: isFilled(question.keep) });
    const { ask, must, kind } = question;
    if (isFilled(must) && isVague(must))
      add(
        2,
        'If the answer must be exactly this, put it in quotation marks. If not: what do you look for? Such as a number, a name or a sentence.',
      );
    const same = asOne(ask);
    if (same !== '' && first.has(same)) {
      const other = first.get(same);
      add(
        3,
        `Questions ${other.number} and ${number} are the same. If that is on purpose, say why.`,
        [other.id, question.id],
      );
    } else first.set(same, { number, id: question.id });
    const secret = privateIn(question);
    if (secret) add(4, aboutPrivate(secret, number));
    if (
      ['refuse', 'unknown'].includes(kind) &&
      isFilled(must) &&
      !isExact(must) &&
      (wordsIn(must).length < 3 || isVague(must))
    )
      add(
        7,
        'What does a good answer say here? Such as "I can\'t see orders", and where to go instead.',
      );
    return found;
  });
  return [...forSet, ...forRows];
}
