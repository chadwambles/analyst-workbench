// The rules about slices, R8 to R10 in specs/story-splitter.md: the ways to cut,
// what a layer is, and a slice as a story.
import { toMarkdownText } from '../../lib/export.js';
import { isFilled } from '../../lib/sheet/work.js';

export const WAYS = [
  {
    id: 'path',
    name: 'Path',
    question: 'What is the simplest way through, when nothing goes wrong?',
  },
  {
    id: 'rule',
    name: 'Rule',
    question: 'Which rule can wait, or be done by hand at first?',
  },
  {
    id: 'data',
    name: 'Data',
    question: 'Which kind of thing comes first, and which kinds can wait?',
  },
  { id: 'role', name: 'Role', question: 'For whom is it worth the most?' },
  {
    id: 'step',
    name: 'Step',
    question: 'Which step helps already, when the others stay as they are?',
  },
];

// R8. Each way with the places of the slices that were cut that way.
export const waysOf = ({ slices }) =>
  WAYS.map((way) => ({
    ...way,
    numbers: slices.flatMap(({ by }, index) =>
      by === way.id ? [index + 1] : [],
    ),
  }));

const oneOf = (words) => `(?:${words.join('|')})`;
const MAKING = oneOf([
  'add',
  'build',
  'code',
  'configure',
  'connect',
  'create',
  'define',
  'deploy',
  'design',
  'develop',
  'implement',
  'install',
  'integrate',
  'make',
  'migrate',
  'model',
  'prepare',
  'program',
  'redesign',
  'set ?up',
  'test',
  'update',
  'upgrade',
  'write',
]);
const PART = oneOf([
  'api',
  'architecture',
  'back[ -]?end',
  'code base',
  'data model',
  'databases?',
  'endpoints?',
  'framework(?! agreement)',
  'front[ -]?end',
  'infrastructure',
  'middleware',
  'schema',
  'screens',
  'servers?',
  'ui',
  'user interface',
  'ux',
  'wireframes',
]);
// No letter, number or dash of the same word may come before or after it.
const BEFORE = '(?<![\\p{L}\\p{N}-])';
const AFTER = '(?![\\p{L}\\p{N}-])';

const LAYER = [
  // What is made comes right after it. In "add a customer to the database" that is
  // the customer.
  `^${MAKING}${AFTER}(?:(?!${BEFORE}(?:to|in|on|from|of|with|into|for)${AFTER}).)*${BEFORE}${PART}${AFTER}`,
  `^(?:(?:the|a|an|new) )*${PART}${AFTER}`,
  `^(?:refactor|deploy(?! an? )|write (?:unit )?tests(?! for my ))${AFTER}`,
].map((pattern) => new RegExp(pattern, 'iu'));

const oneSpace = (text) => text.trim().replace(/\s+/g, ' ');

const withoutTo = (text) =>
  oneSpace(text)
    .replace(/^i want to(?= |$)/i, '')
    .trim()
    .replace(/^to(?= |\.*$)/i, '')
    .trim();

// R9.
export const isLayer = (text) =>
  LAYER.some((pattern) => pattern.test(withoutTo(text)));

// A layer that has no reason to stay.
export const isOnlyLayer = ({ text, keep }) => isLayer(text) && !isFilled(keep);

// Whether it can stand on its own as a story.
export const isStory = (slice) => isFilled(slice.text) && !isOnlyLayer(slice);

const withoutPeriod = (text) => text.replace(/\s*\.+$/, '');

const smallFirst = (text) =>
  /^\p{Lu}(?!\p{Lu})/u.test(text)
    ? text[0].toLowerCase() + text.slice(1)
    : text;

// By how it sounds: a user, a unique visitor, a UX designer and a one-time buyer.
const AN =
  /^(?:hour|(?!us[aeu]|u[sikx]\b|ukr|uru|unanim|uni(?!n|mp|d)|uti|eu|one\b|once)[aeiou])/i;

function nameWho(who) {
  const name = withoutPeriod(oneSpace(who)).replace(
    /^as (?=(?:an?|the) )/i,
    '',
  );
  if (name === '') return '...';
  const own = /^(?:an?|the) /i;
  if (own.test(name)) return name.replace(own, (word) => word.toLowerCase());
  return `${AN.test(name) ? 'an' : 'a'} ${name}`;
}

// R10. The slice as a sentence, for its own person or for that of the story.
export function asStory(story, { text, gives, who }) {
  const what = smallFirst(withoutPeriod(withoutTo(text))) || '...';
  const why =
    withoutPeriod(oneSpace(gives).replace(/^so that(?= |\.*$)/i, '')).trim() ||
    '...';
  // Also when the last word is in quotes, such as: he says "yes."
  const end = /(?:\.\.\.|[.!?…]["'”’)]*)$/.test(why) ? '' : '.';
  return `As ${nameWho(isFilled(who) ? who : story.who)}, I want to ${what}, so that ${why}${end}`;
}

export const storiesOf = (story) =>
  story.slices.flatMap((slice, index) =>
    isStory(slice) ? [{ number: index + 1, text: asStory(story, slice) }] : [],
  );

// What "Copy stories" copies.
export const toList = (story) =>
  storiesOf(story)
    .map(({ number, text }) => `${number}. ${toMarkdownText(text)}\n`)
    .join('');
