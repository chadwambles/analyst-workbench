// The text of the page, what the visitor chose, and the made-up words: rules R10 to R13 in
// specs/safe-to-paste.md. All of it is in the memory of the page and never saved. Every
// function gives a new session and leaves the old one as it was.
import { candidatesIn, resolve } from './find.js';
import { keyOf, valuesIn } from './values.js';
import { almostIn, KINDS, labelOf, staysHidden, wordsIn } from './words.js';

// words: the visitor's own, from the open list. hidden: what they marked in the text, as
// { word, kind }. choices and joins: by the key of a value. given: the word of each key.
// meanings: what each given word stands for, { key, kind, text, ways, names }, with the names
// that were joined under it in the last copy, as { key, text }. foreign: words
// that were in a text by themselves. uses: which name comes back for a word, when several
// were joined. copied: the text that was copied last, as { text, result, words }.
export const newSession = () => ({
  text: '',
  words: [],
  hidden: [],
  choices: {},
  joins: {},
  given: {},
  meanings: {},
  foreign: [],
  uses: {},
  copied: null,
});
export const clear = newSession;
export const withText = (session, text, words = session.words) => ({
  ...session,
  text,
  words,
});
export const withWords = (session, words) => ({ ...session, words });

// An object of the visitor's own words, so "constructor" is a word as any other.
const get = (own, key) => (Object.hasOwn(own, key) ? own[key] : undefined);

// Looking takes longest, so it is done once for each text with its words.
const looked = new WeakMap();
let last = null;
function candidates({ text, words, hidden }) {
  const list = [...words, ...hidden];
  const isSame =
    last?.text === text &&
    last.list.length === list.length &&
    last.list.every(
      ({ word, kind }, at) => word === list[at].word && kind === list[at].kind,
    );
  if (!isSame) last = { text, list, all: candidatesIn(text, list) };
  return last.all;
}
// Nothing of a text stays behind once it is cleared.
export const forget = () => {
  last = null;
};

const rootOf = ({ joins }, key) => {
  let root = key;
  while (get(joins, root) !== undefined) root = joins[root];
  return root;
};

export function valuesOf(session) {
  const known = looked.get(session);
  if (known) return known;
  const { text, choices, given } = session;
  const keyIn = (one) => keyOf(one, text.slice(one.from, one.to));
  const found = resolve(
    candidates(session),
    (one) => get(choices, keyIn(one)) === 'leave',
  );
  const values = valuesIn(text, found).map((value) => {
    const root = rootOf(session, value.key);
    return {
      ...value,
      choice: get(choices, value.key) ?? (value.isSure ? 'replace' : ''),
      sameAs: root === value.key ? '' : root,
    };
  });
  const owners = ownersOf(session, values);
  const all = values.map((value) => ({
    ...value,
    word: get(given, owners.get(value.key).key) ?? '',
  }));
  looked.set(session, all);
  return all;
}

// Of joined values, the longest one gives its word to all: key to value.
function ownersOf(session, values) {
  const groups = new Map();
  for (const value of values) {
    const root = rootOf(session, value.key);
    const own = groups.get(root);
    if (!own || value.text.length > own.text.length) groups.set(root, value);
  }
  return new Map(
    values.map(({ key }) => [key, groups.get(rootOf(session, key))]),
  );
}

export const choose = (session, key, choice) => ({
  ...session,
  choices: { ...session.choices, [key]: choice },
});
export const chooseOpen = (session, choice) => ({
  ...session,
  choices: {
    ...session.choices,
    ...Object.fromEntries(
      valuesOf(session)
        .filter((value) => value.choice === '')
        .map(({ key }) => [key, choice]),
    ),
  },
});

const isInWord = (sign) => /[\p{L}\p{N}\p{M}]/u.test(sign ?? '');
// The words that a marked part is in, without the spaces around them.
export function wholeWords(text, { from, to }) {
  let start = from;
  let end = to;
  // The comma after a name is no part of it.
  for (const sign of [/\s/, /[\s.,;:!?]/]) {
    let [first, last] = [start, end];
    while (first < last && sign.test(text[first])) first += 1;
    while (last > first && sign.test(text[last - 1])) last -= 1;
    if (first === last) break;
    [start, end] = [first, last];
  }
  if (isInWord(text[start])) while (isInWord(text[start - 1])) start -= 1;
  if (isInWord(text[end - 1])) while (isInWord(text[end])) end += 1;
  return { from: start, to: end };
}
export function hide(session, place, kind) {
  const { from, to } = wholeWords(session.text, place);
  const word = session.text.slice(from, to);
  if (word.trim() === '') return session;
  const key = keyOf({ kind: 'own' }, word);
  return choose(
    {
      ...session,
      hidden: [
        ...session.hidden.filter(
          (one) => keyOf({ kind: 'own' }, one.word) !== key,
        ),
        { word, kind },
      ],
    },
    key,
    'replace',
  );
}

export function join(session, key, otherKey) {
  const from = rootOf(session, key);
  const to = rootOf(session, otherKey);
  if (from === to) return session;
  return {
    ...session,
    joins: { ...session.joins, [from]: to },
    choices: { ...session.choices, [key]: 'replace', [otherKey]: 'replace' },
  };
}
export function part(session, key) {
  const root = rootOf(session, key);
  const members = [...new Set([...Object.keys(session.joins), root])].filter(
    (one) => one !== key && rootOf(session, one) === root,
  );
  const joins = Object.fromEntries(
    Object.entries(session.joins).filter(
      ([own]) => own !== key && !members.includes(own),
    ),
  );
  // The others stay together.
  const next = members.includes(root) ? root : members[0];
  for (const one of members) if (one !== next) joins[one] = next;
  return { ...session, joins };
}

const isPerson = ({ kind, ownKind }) =>
  kind === 'name' || (kind === 'own' && ownKind === 'person');
// [[key, otherKey]]: the first is part of the second, and they aren't joined yet.
export function joinable(session) {
  const people = valuesOf(session)
    .filter(isPerson)
    .map((value) => ({
      ...value,
      parts: value.text.toLowerCase().split(/[\s,]+/),
    }));
  return people.flatMap((one) =>
    people
      .filter(
        (other) =>
          other.parts.length > one.parts.length &&
          one.parts.every((own) => other.parts.includes(own)) &&
          rootOf(session, one.key) !== rootOf(session, other.key),
      )
      .map((other) => [one.key, other.key]),
  );
}

export const isReady = (session) =>
  valuesOf(session).every(({ choice }) => choice !== '');

// The text with the made-up words, and everything that was given for it.
function write(session) {
  const { text } = session;
  const values = valuesOf(session);
  const replaced = values.filter(({ choice }) => choice === 'replace');
  const owners = ownersOf(session, values);
  const given = { ...session.given };
  const meanings = { ...session.meanings };
  const foreign = new Set(session.foreign);
  const highest = {};
  const count = ({ label, number }) => {
    highest[label] = Math.max(highest[label] ?? 0, number);
  };
  for (const one of wordsIn(text))
    if (!Object.hasOwn(meanings, one.word)) foreign.add(one.word);
  for (const word of [...foreign, ...Object.keys(meanings)])
    wordsIn(word).forEach(count);

  const places = replaced
    .flatMap((value) => value.places.map((place) => ({ ...place, value })))
    .sort((a, b) => a.from - b.from);
  const used = new Map();
  let result = '';
  let at = 0;
  for (const { from, to, value } of places) {
    const owner = owners.get(value.key);
    if (!Object.hasOwn(given, owner.key)) {
      const label = labelOf(owner);
      count({ label, number: (highest[label] ?? 0) + 1 });
      given[owner.key] = `[${label} ${highest[label]}]`;
      const { key, kind, text: own } = owner;
      meanings[given[owner.key]] = {
        key,
        kind,
        text: own,
        ways: [],
        names: [],
      };
    }
    const word = given[owner.key];
    const written = text.slice(from, to);
    const { ways } = meanings[word];
    if (value.key === owner.key && !ways.includes(written))
      meanings[word] = { ...meanings[word], ways: [...ways, written] };
    used.set(word, (used.get(word) ?? new Map()).set(value.key, value.text));
    result += text.slice(at, from) + word;
    at = to;
  }
  result += text.slice(at);
  for (const [word, names] of used)
    meanings[word] = {
      ...meanings[word],
      names:
        names.size > 1
          ? [...names].map(([key, own]) => ({ key, text: own }))
          : [],
    };
  return {
    result,
    given,
    meanings,
    foreign: [...foreign],
    words: [...used.keys()],
  };
}
const written = new WeakMap();
function writeOnce(session) {
  if (!written.has(session)) written.set(session, write(session));
  return written.get(session);
}

// The word that each value gets, also before the text is copied: key to word.
export function wordsOf(session) {
  const { given } = writeOnce(session);
  const owners = ownersOf(session, valuesOf(session));
  return new Map(
    valuesOf(session)
      .filter(({ choice }) => choice === 'replace')
      .map(({ key }) => [key, given[owners.get(key).key]]),
  );
}
// What left the page keeps its words: the list of what was found, for one.
export function keepWords(session) {
  const { given, meanings, foreign } = writeOnce(session);
  // Which names a word stands for changes only when the text itself is copied.
  const same = Object.entries(meanings).map(([word, one]) => [
    word,
    { ...one, names: get(session.meanings, word)?.names ?? one.names },
  ]);
  return { ...session, given, meanings: Object.fromEntries(same), foreign };
}

export function copyText(session) {
  if (!isReady(session)) return null;
  const { result, words, ...kept } = writeOnce(session);
  return {
    text: result,
    session: {
      ...session,
      ...kept,
      copied: { text: session.text, result, words },
    },
  };
}
// Whether the last copy is of this text, also when a choice changed after it.
export const wasCopied = ({ copied, text }) => copied?.text === text;
export const hasChangedSince = (session) =>
  wasCopied(session) &&
  (!isReady(session) || writeOnce(session).result !== session.copied.result);

const listed = (parts) =>
  parts.length < 2
    ? parts.join('')
    : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
function counted(values) {
  const counts = new Map();
  for (const { kind } of values) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return listed(
    [...counts].map(
      ([kind, count]) => `${count} ${KINDS[kind][count === 1 ? 1 : 2]}`,
    ),
  );
}
// R12: what was replaced and left, as counts.
export function summary(session) {
  const by = (choice) =>
    counted(valuesOf(session).filter((value) => value.choice === choice));
  const [replaced, left, open] = [by('replace'), by('leave'), by('')];
  return [
    `Replaced: ${replaced || 'nothing'}.`,
    left && `Left: ${left}.`,
    open && `To choose: ${open}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

const A = { iban: 'an', email: 'an', account: 'an', itin: 'an', ip: 'an' };
const times = (count) => (count === 1 ? 'once' : `${count} times`);
// "Copy what was found". Never a real value.
export function found(session) {
  const values = valuesOf(session);
  const { given } = writeOnce(session);
  const owners = ownersOf(session, values);
  const lines = new Map();
  for (const value of values) {
    if (value.choice !== 'replace') continue;
    const word = given[owners.get(value.key).key];
    const own = lines.get(word) ?? {
      kind: owners.get(value.key).kind,
      count: 0,
    };
    lines.set(word, { ...own, count: own.count + value.places.length });
  }
  return [
    summary(session),
    ...[...lines].map(
      ([word, { kind, count }]) =>
        `${word}: ${A[kind] ?? 'a'} ${KINDS[kind][1]}, ${times(count)}.`,
    ),
  ].join('\n');
}

// Which of the joined names comes back for a word.
export const useFor = (session, word, key) => ({
  ...session,
  uses: { ...session.uses, [word]: key },
});
// The names that were joined under a word when it was copied, or [] with only one.
export const namesFor = (session, word) =>
  get(session.meanings, word)?.names ?? [];
function textFor(session, word) {
  const { text } = session.meanings[word];
  const chosen = get(session.uses, word);
  return (
    namesFor(session, word).find(({ key }) => key === chosen)?.text ?? text
  );
}

// R13. In one pass, so a real value with a made-up word in it isn't replaced again.
export function putBack(session, answer) {
  const { meanings, copied, foreign } = session;
  const exact = wordsIn(answer);
  const given = new Set(Object.keys(meanings));
  const isForeign = new Set([
    ...foreign,
    ...wordsIn(session.text).map(({ word }) => word),
  ]);
  const places = [];
  const unsure = almostIn(answer, exact, given);
  const there = new Set();
  const own = new Set();
  let text = '';
  let at = 0;
  for (const { word, from, to } of exact) {
    if (!given.has(word)) {
      if (isForeign.has(word)) own.add(word);
      else unsure.push({ from, to, words: word, word: '' });
      continue;
    }
    there.add(word);
    if (staysHidden(meanings[word])) continue;
    const value = textFor(session, word);
    text += answer.slice(at, from);
    places.push({ from: text.length, to: text.length + value.length, word });
    text += value;
    at = to;
  }
  text += answer.slice(at);

  const words = [...there];
  const fits = new Set(unsure.map(({ word }) => word));
  const notes = [
    ...words
      .filter((word) => meanings[word].ways.length > 1)
      .map(
        (word) =>
          `${word} was written in ${meanings[word].ways.length} ways. The first one is used.`,
      ),
    ...words
      .filter((word) => namesFor(session, word).length > 0)
      .map((word) => `"${textFor(session, word)}" is used for ${word}.`),
    ...(words.some((word) => staysHidden(meanings[word]))
      ? ["Keys and passwords aren't put back."]
      : []),
    ...(words.some((word) => meanings[word].kind === 'link')
      ? ['A link with a key or password in it was put back too.']
      : []),
    ...(own.size > 0
      ? [`Not put back, because it was in your text: ${[...own].join(', ')}.`]
      : []),
  ];
  return {
    text,
    places,
    unsure: unsure.sort((a, b) => a.from - b.from),
    absent: (copied?.words ?? []).filter(
      (word) => !there.has(word) && !fits.has(word),
    ),
    notes,
    // Whether a key or a password stays hidden.
    isAll: !words.some((word) => staysHidden(meanings[word])),
  };
}
export const putHere = (session, answer, { from, to }, word) =>
  answer.slice(0, from) + word + answer.slice(to);
