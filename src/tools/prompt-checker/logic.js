// The rules from specs/prompt-checker.md. cut.js splits a prompt in instructions and
// material, findings.js looks in it and add.js puts words in it. src/lib/sheet/ holds,
// saves, exports and imports the prompts.
import { cutText } from '../../lib/cutText.js';
import { NOTHING, onOneLine, textOf } from '../../lib/foundText.js';
import { newId } from '../../lib/ids.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, isSameText, newRow } from '../../lib/sheet/work.js';
import { findingsIn, hidePrivate, PRIVATE_NAMES } from './findings.js';
import { shape } from './sheet.js';

export const STATUS = {
  empty: 'Paste a prompt',
  use: 'Say what it is for',
  look: 'Look at what was found',
  tryIt: 'Try it',
};

const PART = shape.tables.keeps.parts.part.limit;
const partOf = ({ words }) => cutText(words, PART);
// A file has the words on one line.
const isSameWords = (one, other) =>
  isSameText(onOneLine(one), onOneLine(other));

// The reason for a finding, or undefined. It belongs to the words and not to the place, so
// it stays when something else changes.
const reasonFor = ({ keeps }, found) =>
  keeps.find(
    ({ finding, part }) =>
      finding === found.id && isSameWords(part, partOf(found)),
  );

// The list and the page ask for the same ones many times at each key.
const MOST_KNOWN = 100;
const known = new Map();
function lookIn({ use, prompt }) {
  const name = `${use} ${prompt}`;
  if (!known.has(name)) {
    if (known.size >= MOST_KNOWN) known.delete(known.keys().next().value);
    const seen = new Map();
    const all = findingsIn({ use, prompt })
      // What else is looked for depends on the answer. R7.
      .filter(({ id }) => use !== '' || id === 'private')
      .map((found) => {
        // The same one after something else in the prompt changed.
        const own = `${found.id}-${cutText(found.words, 40)}`;
        seen.set(own, (seen.get(own) ?? 0) + 1);
        return { ...found, key: `${own}-${seen.get(own)}` };
      });
    known.set(name, all);
  }
  return known.get(name);
}

// Every finding, with its reason and whether that closes it. key: which one it is, as long
// as its words stay.
export const findingsOf = (item) =>
  lookIn(item).map((found) => {
    const reason = reasonFor(item, found)?.why ?? '';
    return { ...found, reason, isKept: isFilled(reason) };
  });

// The item with another reason for a finding. An empty one goes. In a full list the item
// stays the same.
export function setReason(item, found, why) {
  const own = reasonFor(item, found);
  const { keeps } = item;
  if (why === '') return { ...item, keeps: keeps.filter((one) => one !== own) };
  if (own)
    return {
      ...item,
      keeps: keeps.map((one) => (one === own ? { ...one, why } : one)),
    };
  if (keeps.length >= shape.tables.keeps.limit) return item;
  const parts = { finding: found.id, part: partOf(found), why };
  return { ...item, keeps: [...keeps, newRow(shape, 'keeps', newId(), parts)] };
}
export const isFullOfReasons = ({ keeps }) =>
  keeps.length >= shape.tables.keeps.limit;

// Without the reasons for what isn't in the prompt any more. Another answer to "What is it
// for?" drops none: "again" looks for all there is.
export const withoutOldReasons = (item) => {
  if (item.keeps.length === 0) return item;
  const used = findingsOf({ ...item, use: 'again' }).map((found) =>
    reasonFor(item, found),
  );
  const keeps = item.keeps.filter((one) => used.includes(one));
  return keeps.length === item.keeps.length ? item : { ...item, keeps };
};

// Without the old reasons that can have something private in them. The others stay, because
// the words can come back: cut, and pasted again.
export function withoutOldPrivate(item) {
  const kept = withoutOldReasons(item).keeps;
  const keeps = item.keeps.filter(
    (one) =>
      kept.includes(one) ||
      !(
        ['private', 'unmarked'].includes(one.finding) ||
        [one.part, one.why].some(
          (text) => hidePrivate(text, '') !== onOneLine(text),
        )
      ),
  );
  return keeps.length === item.keeps.length ? item : { ...item, keeps };
}

const openOf = (item) => findingsOf(item).filter(({ isKept }) => !isKept);
// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.empty,
      when: ({ prompt }) => !isFilled(prompt),
      ask: 'Paste the prompt as you would send it.',
      action: 'Go to "Prompt"',
      goTo: { part: 'prompt' },
    },
    {
      status: STATUS.use,
      when: ({ use }) => use === '',
      ask: 'Is this a one-time question, or a prompt that is used again and again? It changes what you need.',
      action: 'Go to "What is it for?"',
      goTo: { part: 'use' },
    },
    {
      status: STATUS.look,
      when: (item) => openOf(item).length > 0,
      ask: (item) => openOf(item)[0].ask,
      action: 'Go to that finding',
      goTo: (item) => {
        const [{ key, from, to, other }] = openOf(item);
        const places = [{ from, to }, other].filter(Boolean);
        return {
          place: key,
          ...(from !== null && {
            marks: places.map((one) => ({ from: one.from, to: one.to })),
          }),
        };
      },
    },
  ],
  { rowNames: {}, ready: STATUS.tryIt },
);
export const { nextStep } = rules;

// R4. The one count that can be over a thousand, so it gets its comma here.
const characters = (number) => ({
  ...countOf('characters', number, 'character'),
  count: number.toLocaleString('en-US'),
});
export const counts = (item) => {
  const all = findingsOf(item);
  const kept = all.filter(({ isKept }) => isKept).length;
  return [
    characters(item.prompt.length),
    countOf('open', all.length - kept, 'to look at', 'to look at'),
    countOf('kept', kept, 'kept', 'kept'),
  ];
};

// R12. Something private is only named, also in the words of another finding or a reason.
const LINE = 'The copy has the words of your prompt that were found.';
const NO_WORDS = 'The copy has no words of your prompt.';
const lineOf = (hide) => (found) => {
  const copied = (text) => `"${onOneLine(cutText(hide(text), 300))}"`;
  const { id, kind, name, words, other, add, reason, isKept } = found;
  const said = [words, other?.words].filter(Boolean).map(copied).join(' and ');
  // Material is somebody's text, and can have more in it than the rules know.
  const size = id === 'unmarked' && characters(words.length);
  const about =
    id === 'private'
      ? PRIVATE_NAMES[kind]
      : size
        ? `${size.count} ${size.words}`
        : said;
  const under = isKept
    ? `Fine because: ${hide(reason)}`
    : add && `To add: ${add}`;
  return [about ? `${name}: ${about}` : name, under];
};
export function wasFound(item) {
  if (!isFilled(item.prompt)) return NOTHING;
  const all = findingsOf(item);
  const hide = (text) => hidePrivate(text, item.prompt);
  return {
    text: textOf({
      title: hide(item.title),
      findings:
        all.length > 0 ? all.map(lineOf(hide)) : ['The rules found nothing.'],
      last: 'These are written rules, not AI.',
    }),
    line: all.some(
      ({ id, words, isKept }) =>
        isKept ||
        // What to add has the name of the material in it.
        id === 'unsure' ||
        (words && !['private', 'unmarked'].includes(id)),
    )
      ? LINE
      : NO_WORDS,
  };
}

export const sheet = {
  ...shape,
  status: rules.status,
  forFiles: withoutOldPrivate,
  // Before the preview, so nothing goes unseen after it.
  settle: withoutOldPrivate,
  nothing: {
    words: 'No prompt yet.',
    when: ({ use, prompt }) => use === '' && !isFilled(prompt),
  },
  worked: {
    isOnlyInCsv: true,
    fields: {
      found: (item) =>
        openOf(item)
          .map(({ name }) => name)
          .join('; '),
    },
  },
};
