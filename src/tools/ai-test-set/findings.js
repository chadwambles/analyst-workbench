// What was found in a test set: rule R8 in specs/ai-test-set.md.
import { findForms } from '../../lib/private/forms.js';
import { isFilled } from '../../lib/sheet/work.js';
import { wilson } from '../../lib/stats.js';

const FEW = 20;

// Words that two people would read in two ways, and small ones beside them.
const VAGUE = new Set(
  'good correct helpful clear accurate right nice useful complete proper appropriate relevant polite friendly professional quality high answer answers reply response a an the and or it is be should must very really also as in of with'.split(
    ' ',
  ),
);
const wordsIn = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const isVague = (text) => wordsIn(text).every((word) => VAGUE.has(word));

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
function privateIn(question) {
  let found = null;
  for (const part of ['ask', 'must', 'never', 'why'])
    for (const { kind, from, to, isSure } of findForms(question[part])) {
      if (!isSure || !isReal(kind, question[part].slice(from, to))) continue;
      if (KEYS.includes(kind)) return 'key';
      if (NAMES[kind]) found ??= kind;
    }
  return found;
}
const aboutPrivate = (kind, number) =>
  kind === 'key'
    ? `Question ${number} has something that looks like a key. If it is real, have it replaced where it came from. Taking it out here isn't enough.`
    : `Question ${number} has ${NAMES[kind]} in it. If it is a real one, use a made-up one. "Safe to paste" can help.`;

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
      "Every question here has a normal answer. Is there something that it should refuse, or can't know? If not, say why.",
    );
  if (all >= 10 && !questions.some(({ closed }) => closed === 'yes'))
    addForSet(
      5,
      "Keep some closed until the end. A question that helped you to improve the AI can't test it any more. Only comparing, and changing nothing? Then you don't need them.",
    );
  if (decides === 'yes' && all > 0 && all < FEW)
    addForSet(
      6,
      `With ${all} ${all === 1 ? 'question' : 'questions'}, one answer more or less changes the result by ${Math.round(100 / all)} points. Even ${all} of ${all} right could be ${Math.round(wilson(all, all)[0] * 100)} percent.`,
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
        'What do you look for in the answer? Such as a number, a name or a sentence.',
      );
    const same = asOne(ask);
    if (same !== '' && first.has(same)) {
      const other = first.get(same);
      add(3, `Questions ${other.number} and ${number} are the same.`, [
        other.id,
        question.id,
      ]);
    } else first.set(same, { number, id: question.id });
    const secret = privateIn(question);
    if (secret) add(4, aboutPrivate(secret, number));
    if (
      ['refuse', 'unknown'].includes(kind) &&
      isFilled(must) &&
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
