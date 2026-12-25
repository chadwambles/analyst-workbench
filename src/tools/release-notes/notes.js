// The notes as people will read them. Rule R11 in specs/release-notes.md.
import { toMarkdownText } from '../../lib/export.js';
import { isFilled } from '../../lib/sheet/work.js';

export const KINDS = {
  new: 'New',
  improved: 'Improved',
  fixed: 'Fixed',
  inside: 'Not in the notes',
};

export const isInNotes = ({ text, kind }) =>
  isFilled(text) && kind !== '' && kind !== 'inside';

const ENDS = /[.!?]$/;
const ended = (text) => (ENDS.test(text) ? text : `${text}.`);
// A day, a month or a number, which take "by" in front. Anything else already says
// when, such as "the next time you sign in".
const DAY =
  /^(?:\d|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)[a-z]*(?![a-z])|(?:the )?end of|(?:this|next) (?:week|month|year|spring|summer|fall|winter)|tomorrow|noon|midnight)/i;

const sayBy = (by) =>
  DAY.test(by) ? `by ${by}` : by[0].toLowerCase() + by.slice(1);

// "You can pick your own time. For: customers."
const withWho = (line, who) =>
  [line, isFilled(who) && `For: ${who.trim()}`]
    .filter(Boolean)
    .map(ended)
    .join(' ');

// "Choose a new password by June 1. For: everyone with an account."
function todoLine({ text, todo, by, who }) {
  const what = todo.trim().replace(/[.!]$/, '');
  const day = by.trim();
  const line = what
    ? [what, day && sayBy(day)].filter(Boolean).join(' ')
    : text.trim();
  return withWho(line, who);
}

const changeLine = ({ text, who }) => withWho(text.trim(), who);

// { title, day, intro, parts: [{ heading, items: [text] }] }, or null while there
// is nothing to tell.
export function notesOf({ title, day, intro, changes }) {
  const shown = changes.filter(isInNotes);
  if (shown.length === 0) return null;
  const parts = [
    {
      heading: 'What you need to do',
      items: shown.filter(({ action }) => action === 'yes').map(todoLine),
    },
    ...['new', 'improved', 'fixed'].map((name) => ({
      heading: KINDS[name],
      items: shown.filter(({ kind }) => kind === name).map(changeLine),
    })),
  ];
  return {
    title,
    day: day.trim(),
    intro: intro.trim(),
    parts: parts.filter(({ items }) => items.length > 0),
  };
}

function write(release, { title, heading, text }) {
  const notes = notesOf(release);
  if (!notes) return '';
  return [
    title(text(notes.title)),
    text(notes.day),
    text(notes.intro),
    ...notes.parts.flatMap((part) => [
      heading(part.heading),
      part.items.map((item) => `- ${text(item)}`).join('\n'),
    ]),
  ]
    .filter(Boolean)
    .join('\n\n');
}

// "Copy notes".
export const notesText = (release) =>
  write(release, {
    title: (words) => `# ${words}`,
    heading: (words) => `## ${words}`,
    text: toMarkdownText,
  });

// "Copy as plain text", without marks, for an email.
export const notesPlain = (release) =>
  write(release, {
    title: (words) => words,
    heading: (words) => `${words}:`,
    text: (words) => words,
  });
