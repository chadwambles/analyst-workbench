// What looks like a name: rule R9 in specs/safe-to-paste.md. A name can't be found for
// certain, so each of these is a suggestion.
import { FIRST_NAMES } from '../../lib/private/firstNames.js';

const set = (words) => new Set(words.trim().split(/\s+/));

// First names that are also ordinary words. They need more than a capital letter.
const ALSO_WORDS = set(
  'will mark may grace bill rose dawn faith hope joy jack frank rob drew art gene sue pat chance grant chase june april august jade lily rich chuck bob ray dean jean penny hunter cliff miles ivy ruby pearl amber robin guy van jesus virginia victoria charlotte madison florence paris austin jordan logan dan tim ted ken lee kim ana mai mei jan jun wei scott joe don roger wayne stella sky',
);
// After a greeting, and in an address, these are nobody.
const NOBODY = set(
  `team all everyone everybody there customer customers client clients sir madam sirs support sales
  colleagues colleague friends friend folks guys ladies gentlemen both again hiring manager
  committee members member board user users guest guests reader readers participants
  applicant candidate neighbors neighbours parents students service services office desk helpdesk
  info contact hello mail email admin administrator billing invoice invoices accounts accounting
  finance payroll treasury care orders order news newsletter press media marketing jobs careers
  reports report reply noreply notifications system bot runner test demo example data security
  privacy legal portal events training planning operations facilities reception procurement
  monday tuesday wednesday thursday friday saturday sunday january february march april may june
  july august september october november december
  dear hi hello hey best cheers regards sincerely greetings parent resident tenant neighbor
  president product products recruiter management warehouse diary world kitty valued prof
  claude gemini alexa siri teacher teachers shareholder shareholders investor investors
  the a an this that these those it we you they he she i my our your his her their if when what
  who why where how can could would should do did does is are was were have has had please
  thank thanks just here as at in on for from with and or but not no yes so to of by be
  ai chatgpt copilot assistant chatbot
  date subject re fwd sent phone ssn dob start number name street company department`,
);
// Nobody by themselves, and a part of a name beside another: "Claude Dubois", "George Best".
const ALSO_NAMES = set('claude alexa siri best parent may june april august');
// "Claude Code" is no person, and after "George" comes "Best regards" or "May 5".
const GOES_ON =
  /^ (?:code|opus|sonnet|haiku|fable|desktop|pro|max|api|team|regards|wishes|i|we|you|\d)(?![\p{L}\p{M}])/iu;
const TITLE = 'Dr|Mr|Mrs|Ms|Miss|Mx|Prof|Professor|Sir|Madam|Doctor';
const IS_TITLE = new RegExp(`^(?:${TITLE})$`, 'i');

const CAPITAL =
  /(?<![\p{L}\p{N}_@./\\-])\p{Lu}(?:\.(?= ?\p{Lu})|[\p{L}\p{M}]*(?:['\u2019-]\p{L}[\p{L}\p{M}]*)*)/gu;
// Between two words of one name: "Annelies de Wit", "Joost van den Berg".
const LINK =
  /^[ \u00a0](?:(?:van|von|de|der|den|del|della|di|da|dos|das|du|la|le|el|al|bin|bint|ibn|ten|ter|zu|y|e|st)\.?[ \u00a0]){0,3}$/i;
const MOST_WORDS = 4;

export const plainWord = (word) =>
  word
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['\u2019]s$/, '');
const firstPart = (word) => plainWord(word).split('-')[0];
const isNobody = (word) => NOBODY.has(plainWord(word));
const isFirstName = (word) =>
  FIRST_NAMES.has(plainWord(word)) || FIRST_NAMES.has(firstPart(word));
const isAlsoWord = (word) => ALSO_WORDS.has(plainWord(word));

// The words with a capital letter: [{ word, from, to }], without the 's of "Maria's".
const capitalsIn = (text) =>
  [...text.matchAll(CAPITAL)].map(({ 0: all, index }) => {
    const word = all.replace(/['\u2019]s$/, '');
    return { word, from: index, to: index + word.length };
  });

// The name that starts at this word, or null. isSaid: it is where a name is expected, as
// after "Dear".
function nameAt(words, at, text, isSaid = false) {
  const own = words[at];
  if (!own) return null;
  const isPart = ({ word, to }) =>
    ALSO_NAMES.has(plainWord(word)) && !GOES_ON.test(text.slice(to, to + 10));
  if (isNobody(own.word)) {
    const next = words[at + 1];
    const startsName =
      isSaid &&
      isPart(own) &&
      next &&
      !isNobody(next.word) &&
      LINK.test(text.slice(own.to, next.from));
    if (!startsName) return null;
  }
  let { to } = own;
  let count = 1;
  for (let next = at + 1; count < MOST_WORDS && words[next]; next += 1) {
    const { word, from } = words[next];
    if (!LINK.test(text.slice(to, from))) break;
    if (isNobody(word) && !isPart(words[next])) break;
    if (IS_TITLE.test(word)) break;
    to = words[next].to;
    count += 1;
  }
  return { from: own.from, to, count };
}

const AFTER_TITLE = new RegExp(
  `(?<!\\p{L})(?:${TITLE})\\b\\.?[ \\u00a0]+((?:(?:van|von|de|der|den|del|della|di|da|dos|du|la|le|ten|ter|zu) ){0,3})(?=\\p{Lu})`,
  'gu',
);
const AFTER_GREETING = new RegExp(
  `(?<!\\p{L})(?:Dear|Hi|Hello|Hey|Good (?:morning|afternoon|evening))(?: (?:${TITLE})\\.?)?,?[ \\u00a0]+(?=\\p{Lu})`,
  'giu',
);
// A name by itself, on the same line or on one of the next.
const AFTER_GOODBYE =
  /(?<!\p{L})(?:regards|sincerely|wishes|yours|thanks|thank you|cheers|greetings|love|best)[,.!]?[ \t\r]*(?:\n[ \t\r>]*){0,3}(?:[-\u2013] ?)?(?=\p{Lu})/giu;
const HEADER =
  /^[ \t>]*(?:From|To|Cc|Bcc|Sender|Name|Full name|Contact|Attendees|Present)[ \t]*:[ \t]*(.+)$/gimu;
const PATH =
  /(?<![\p{L}\p{N}.\\/])(?:[A-Z]:)?[\\/]+(?:Users|home)[\\/]+([^\s\\/"':<>|;,]+)/giu;
const NO_PERSON =
  /^(?:public|shared|default|all users|user|home|admin|root|ubuntu|runner|app)$/i;
const ADDRESS = /([\p{L}\p{M}\p{N}._-]{2,64})(?:\+[^@\s]*)?@(?=[\p{L}\p{N}])/gu;

// [{ from, to }], and they can overlap.
export function namesIn(text) {
  const words = capitalsIn(text);
  const starts = new Map(words.map(({ from }, at) => [from, at]));
  const found = [];
  const add = (one) => {
    if (one) found.push({ from: one.from, to: one.to });
    return one;
  };
  const after = (pattern) =>
    [...text.matchAll(pattern)].map(({ 0: all, index }) => index + all.length);

  for (const { 0: all, 1: link, index } of text.matchAll(AFTER_TITLE)) {
    const to = index + all.length;
    const own = nameAt(words, starts.get(to), text, true);
    // "Ms. van der Linden"
    if (own) add({ from: to - link.length, to: own.to });
  }
  for (const from of after(AFTER_GREETING)) {
    // "Dear Maria, Tom and Ann,"
    let own = add(nameAt(words, starts.get(from), text, true));
    for (let count = 0; own && count < 6; count += 1) {
      const more = /^(?:, (?:and )?| and | & )(?=\p{Lu})/u.exec(
        text.slice(own.to, own.to + 8),
      );
      const next =
        more && nameAt(words, starts.get(own.to + more[0].length), text, true);
      // "Dear Maria, Can you" goes on with a sentence.
      const isPart =
        next &&
        (/and|&/.test(more[0]) ||
          /^(?:,| and | &|\s*(?:\n|$))/.test(text.slice(next.to, next.to + 5)));
      own = isPart ? add(next) : null;
    }
  }
  for (const from of after(AFTER_GOODBYE)) {
    const own = nameAt(words, starts.get(from), text, true);
    const isWhole =
      own &&
      /^[ \t]*[,.]?[ \t\r]*(?:\n|$)/.test(text.slice(own.to, own.to + 40));
    if (isWhole) add(own);
  }
  for (const { 0: all, 1: rest, index } of text.matchAll(HEADER)) {
    const start = index + all.length - rest.length;
    const end = index + all.length;
    // "Lindqvist, Ebba" <ebba@example.net>
    for (const { 0: both, index: at } of rest.matchAll(
      /(?<=")\p{Lu}[\p{L}'\u2019 -]{0,40}, \p{Lu}[\p{L}'\u2019 -]{0,40}(?=")/gu,
    ))
      add({ from: start + at, to: start + at + both.length });
    for (let at = 0; at < words.length; at += 1) {
      const { from } = words[at];
      if (from < start || from >= end) continue;
      const own = nameAt(words, at, text, true);
      if (!own) continue;
      const isFrom = from === start || text[from - 1] === '"';
      if (isFrom || own.count > 1) add(own);
      while (words[at + 1]?.from < own.to) at += 1;
    }
  }
  for (const { 0: all, 1: name, index } of text.matchAll(PATH))
    if (!NO_PERSON.test(name))
      add({ from: index + all.length - name.length, to: index + all.length });

  // The names in the email addresses, and the words of a name that was found.
  const known = new Set();
  for (const { 1: own } of text.matchAll(ADDRESS)) {
    const parts = plainWord(own)
      .split(/[._\d-]+/)
      .filter((part) => part.length >= 3);
    if (!parts.some((part) => NOBODY.has(part)))
      parts.forEach((part) => known.add(part));
  }
  for (const { from, to } of found)
    for (const { 0: word } of text
      .slice(from, to)
      .matchAll(/[\p{L}\p{M}'\u2019-]+/gu))
      if (/^\p{Lu}/u.test(word) && word.length >= 3) known.add(plainWord(word));

  for (let at = 0; at < words.length; at += 1) {
    const { word } = words[at];
    const isKnown = known.has(plainWord(word)) && !isAlsoWord(word);
    if (!isKnown && !isFirstName(word)) continue;
    const own = nameAt(words, at, text);
    if (!own || (!isKnown && own.count === 1 && isAlsoWord(word))) continue;
    add(own);
    while (words[at + 1]?.from < own.to) at += 1;
  }
  return found;
}
