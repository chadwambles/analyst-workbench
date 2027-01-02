// What was found in an instruction set: rule R9 in specs/agent-instructions.md. In the order
// of the rule, and then of the page.
import { findKeys } from '../../lib/private/keys.js';
import { findLinks, findPrivateKeys } from '../../lib/private/links.js';
import { findPasswords, isNoSecret } from '../../lib/private/passwords.js';
import { KEY_FORMS, KEY_STARTS } from '../../lib/private/starts.js';
import { isFilled } from '../../lib/sheet/work.js';
import { valueOf } from './limits.js';
import { write } from './make.js';
import { FINDINGS } from './names.js';
import {
  asksOf,
  doesWhat,
  hasCondition,
  isRisky,
  needsStop,
  saysOf,
  stopFor,
} from './undo.js';

// Two small things that an agent can't know by itself.
const MOST_CHARACTERS = 13000;

// Every text of a set, in the order of the page: [{ at, row, field, text }]. The reasons
// come last.
export function textsOf(item) {
  const own = (...parts) =>
    parts.map((at) => ({ at, row: '', field: at, text: item[at] }));
  const rows = (at, ...parts) =>
    item[at].flatMap((one) =>
      parts.map((field) => ({ at, row: one.id, field, text: one[field] })),
    );
  return [
    ...own('title', 'name', 'does', 'when', 'whenNot', 'needs', 'tools'),
    ...rows('steps', 'step', 'check', 'stop', 'why'),
    ...rows('nevers', 'never'),
    ...rows('stops', 'when'),
    ...own('result', 'example'),
    ...rows('keeps', 'part', 'why'),
  ];
}

// Forms that need what stands around them. Each has the secret, or is one.
const OTHER_FORMS = [
  /\bAccountKey=([\w+/=]{20,})/gi,
  /\bhooks\.slack\.com\/(?:services|workflows)\/([\w/]{16,})/gi,
  /\baws_secret_access_key\b["']?\s*[:=]\s*["']?([\w+/=]{16,})/gi,
  /\bBearer +([\w.~+/=-]{16,})/gi,
];
const LOGIN = /\b[a-z][a-z\d+.-]{1,20}:\/\/[^\s:/@]*:([^\s@/]{4,})@/gi;
const formsIn = (text) => {
  const wordsOf = (form) => [...text.matchAll(form)].map(([, words]) => words);
  return [
    ...OTHER_FORMS.flatMap(wordsOf).filter((words) => !/^[a-z]+$/i.test(words)),
    ...wordsOf(LOGIN),
  ].filter((words) => !isNoSecret(words));
};
const isKnownKey = (words) =>
  KEY_STARTS.some(({ start }) => words.startsWith(start)) ||
  KEY_FORMS.some(({ form }) => new RegExp(form.source).test(words));
// kind: 'known' for a key in a known form, 'maybe' for what can be something else, or null.
// words: what was found, so a reason is for these only. Nothing keeps them.
export function keysIn(text) {
  if (!isFilled(text)) return { kind: null, words: [] };
  const wordsOf = ({ from, to }) => text.slice(from, to);
  const known = [
    ...findPrivateKeys(text).map(wordsOf),
    ...formsIn(text),
    ...findKeys(text)
      .filter(({ isSure }) => isSure)
      .map(wordsOf)
      .filter(isKnownKey),
  ];
  const maybe = [
    ...findKeys(text)
      .filter(({ isSure }) => isSure)
      .map(wordsOf),
    ...findLinks(text)
      .filter(({ isSure }) => isSure)
      .map(wordsOf),
    ...findPasswords(text)
      .map(wordsOf)
      .filter(
        (word) =>
          word.length >= 6 && !/\s/.test(word) && /[^\p{L}]/u.test(word),
      ),
  ];
  const kind = (known.length > 0 && 'known') || (maybe.length > 0 && 'maybe');
  return { kind: kind || null, words: [...known, ...maybe] };
}
export const keyIn = (text) => keysIn(text).kind;
// The keys at one place of a set, to see if they are still the same ones.
export const keysAt = (item, { at, row }) =>
  textsOf(item)
    .filter((one) => one.at === at && one.row === row)
    .flatMap(({ text }) => keysIn(text).words)
    .join('\n');

const SMALL = new Set(
  'a an the of for to in on at by with and or it its this that is are use used when if'.split(
    ' ',
  ),
);
const wordsIn = (text) =>
  new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
      (word) => !SMALL.has(word),
    ),
  );
const SAYS_WHEN = /\b(?:when|if|whenever|asks?|every|each)\b/i;
function isSameText({ does, when }) {
  if (SAYS_WHEN.test(when)) return false;
  const [own, other] = [wordsIn(when), wordsIn(does)];
  const same = [...own].filter((word) => other.has(word)).length;
  return own.size > 0 && same / own.size >= 0.8;
}

const JUDGMENT =
  /\b(?:use your (?:own )?(?:best )?judge?ment|what(?:ever)? (?:seems|looks|feels) (?:right|best|good|fair)|(?:as|where|when|if) you see fit|(?:if|when|where|as) (?:appropriate|needed|necessary)|handle (?:it|this|them)(?! (?:like|as|by|with)\b))/gi;
const DENIED = /\b(?:don't|don\u2019t|do not|never|not)\s+(?:\w+\s+){0,2}$/i;
// "if necessary, that is when the disk is full"
const DEPENDS =
  /^\s*(?:,|:|\()?\s*(?:that is|i\.e\.|meaning|which means|when|if|so)\b|^\s*:/i;
function judgmentIn(step) {
  for (const { 0: words, index } of step.matchAll(JUDGMENT)) {
    if (DENIED.test(step.slice(0, index))) continue;
    if (DEPENDS.test(step.slice(index + words.length))) continue;
    return words;
  }
  return '';
}
const SHOWS = /\b(?:show|list|which|what|who)\b/i;
// Whether what stops a step shows what was chosen.
function showsChoice(item, row) {
  const stop = stopFor(item, row.id);
  if (!stop) return false;
  const texts = {
    step: row.stop,
    words: row.step,
    earlier: item.steps.find(({ id }) => id === stop.id)?.step,
    stops: item.stops.find(({ id }) => id === stop.id)?.when,
    nevers: item.nevers.find(({ id }) => id === stop.id)?.never,
  };
  return SHOWS.test(texts[stop.by]);
}

const CANT_CHECK =
  /^(?:please )?(?:make sure (?:that )?(?:it|everything|all)(?:['\u2019]s| is| are)?(?: all)? (?:good|right|ok|okay|fine|correct|well|perfect)|(?:double[- ]?)?(?:check|review|verify) (?:everything|it all|all of it|your (?:own )?work)|be thorough|do (?:it|this|that|everything|your job) (?:properly|well|right|correctly|carefully|good))[.!\s]*$/i;

const READS =
  /\b(?:read|open|scan|check|summari[sz]e|translate|search|go through|look (?:at|through|up))\b([^.;!?]{0,60}?)\b(e-?mails?|mail(?! program)|inbox|messages?|web ?(?:pages?|sites?)|(?<=the )web|internet|tickets?|reviews?|comments?|files?|documents?|pdfs?|attachments?|letters?)\b/i;
// My own files and notes are mine. The emails in my inbox aren't.
const FROM_ME = /^(?:files?|documents?|pdfs?|letters?|comments?)$/i;
const OUR_OWN = /\b(?:templates?|style guide|these instructions)\b/i;
const THINGS = [
  [/^(?:e-?mail|mail|inbox)/i, 'emails'],
  [/^message/i, 'messages'],
  [/^(?:web|internet)/i, 'web pages'],
  [/^attachment/i, 'attachments'],
  [/^letter/i, 'letters'],
  [/^ticket/i, 'tickets'],
  [/^review/i, 'reviews'],
  [/^comment/i, 'comments'],
  [/^/, 'files'],
];
function readsFrom(step) {
  const [all, between, thing] = READS.exec(step) ?? [];
  if (!all || OUR_OWN.test(step) || /\b(?:my|our) own\b/i.test(between))
    return '';
  if (/\b(?:my|our)\b/i.test(between) && FROM_ME.test(thing)) return '';
  return THINGS.find(([form]) => form.test(thing))[1];
}

export function findingsIn(item) {
  const found = [];
  const add = (id, at, row, words, more) =>
    found.push({
      nr: FINDINGS[id].nr,
      id,
      at,
      row,
      words,
      part: '',
      canKeep: id !== 'stop',
      ...more,
    });
  item.steps.forEach((row, index) => {
    const { id, step, undo } = row;
    const name = `Step ${index + 1}`;
    const inStep = (finding, words, more) =>
      add(finding, 'steps', id, words, { part: step.trim(), ...more });
    if (needsStop(item, row)) {
      const isQuestion = undo === '';
      let words;
      if (isQuestion)
        words = `Does step ${index + 1} ${asksOf(step)}? If so, say what the agent shows you first.`;
      else if (undo === 'agreed')
        words = `Say what exactly was agreed for step ${index + 1}, under "Why".`;
      else
        words = `${name} ${saysOf(step) || "can't be undone"}, and these rules see no stop for it.`;
      inStep('stop', words, { isQuestion });
    }
    const judgment = judgmentIn(step);
    if (judgment && isRisky(row) && !showsChoice(item, row))
      inStep('judgment', 'Say what to choose, or when to ask.', { judgment });
    if (CANT_CHECK.test(step.trim()) && !isFilled(row.check))
      inStep('check', 'How do you see that it worked?');
    const thing = item.outside === 'no' ? readsFrom(step) : '';
    if (thing)
      inStep(
        'outside',
        `${name} reads ${thing}. Do others write them? Then choose "Yes".`,
      );
    for (const { never } of item.nevers) {
      if (hasCondition(never)) continue;
      const does = doesWhat(step, never);
      if (!does) continue;
      inStep('never', `${name} ${does}, and it may never do that.`);
      break;
    }
  });
  if (isSameText(item))
    add(
      'when',
      'when',
      '',
      'Many agents decide by this text if they open the skill. Say when, such as: when somebody asks for a weekly report.',
      { part: item.when.trim() },
    );
  const places = new Map();
  for (const { at, row, field, text } of textsOf(item)) {
    const kind = keyIn(text);
    const place = `${at} ${row}`;
    if (kind && places.get(place)?.kind !== 'known')
      places.set(place, { at, row, field, kind });
  }
  for (const { at, row, field, kind } of places.values())
    add(
      'key',
      at,
      row,
      'Anybody who gets these instructions can read it. Take it out. If you sent or shared it before, replace it too.',
      { canKeep: kind === 'maybe', field },
    );
  const file = write(item, 'skill');
  if (
    file.length > MOST_CHARACTERS ||
    file.split('\n').length > valueOf('lines')
  )
    add(
      'long',
      '',
      '',
      `It's long. The standard advises under ${valueOf('lines')} lines and about ${valueOf('tokens').toLocaleString('en-US')} tokens. Take out what the agent knows already, or move a part to a file of its own by hand.`,
    );
  // A place on the page comes in the order it was added in.
  return found.sort((a, b) => a.nr - b.nr);
}
