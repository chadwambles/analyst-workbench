// The rules from specs/agent-instructions.md. sheet.js says what a set holds, undo.js knows
// what can't be undone, findings.js what else is found, limits.js the standard, and make.js
// writes the three forms. src/lib/sheet/ holds, saves, exports and imports the sets.
import { newId } from '../../lib/ids.js';
import { cutText } from '../../lib/cutText.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import { findingsIn, keyIn, keysAt } from './findings.js';
import { canBeName, isName, nameProblem } from './limits.js';
import { FINDINGS } from './names.js';
import { shape } from './sheet.js';
import { asksOf, needsStop, saysOf } from './undo.js';
import { asSeen } from './unseen.js';

export const STATUS = {
  key: 'Take out the key',
  name: 'Give it a name',
  does: 'Say what it does',
  when: 'Say when to use it',
  steps: 'Write the steps',
  stop: 'Add a stop',
  outside: 'Say if it reads text from others',
  result: 'Say what the result looks like',
  look: 'Look at what was found',
  ready: 'Ready to try',
};
// With these, the files can be made.
export const MADE_WITH = [STATUS.look, STATUS.ready];

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
// The words that a finding is about, as a reason has them. A reason never has a key or a
// password in it: then it says where.
const saysWhere = ({ id, part }) => id === 'key' || keyIn(part) !== null;
const partOf = (found, item) => {
  const { part, at, row } = found;
  if (!saysWhere(found)) return cutText(oneLine(part), 200);
  const index = row === '' ? -1 : item[at].findIndex((one) => one.id === row);
  return index === -1 ? at : `${shape.tables[at].item} ${index + 1}`;
};
const reasonFor = (item, found) =>
  item.keeps.find(
    ({ finding, part }) =>
      finding === found.id && oneLine(part) === partOf(found, item),
  );

// The page asks for the same ones many times at each key.
const known = new WeakMap();
// Every finding, with its reason and whether that closes it. key: which one it is.
export function findingsOf(item) {
  if (!known.has(item))
    known.set(
      item,
      findingsIn(asSeen(item)).map((found) => {
        const reason = reasonFor(item, found)?.why ?? '';
        return {
          ...found,
          key: `${found.id}-${found.row || found.at}`,
          reason,
          isKept: found.canKeep && isFilled(reason),
        };
      }),
    );
  return known.get(item);
}
// A reason that says where is for what was there. It goes along when its row moves, and goes
// away when the words are others.
export function follow(after, before) {
  if (after.keeps.length === 0) return after;
  const old = findingsOf(before).filter(saysWhere);
  let hasChanged = false;
  const keeps = after.keeps.flatMap((keep) => {
    const was = old.find((found) => reasonFor(before, found)?.id === keep.id);
    if (!was) return [keep];
    const now = findingsOf(after).find(
      (found) =>
        found.id === was.id &&
        found.at === was.at &&
        found.row === was.row &&
        found.part === was.part &&
        keysAt(after, found) === keysAt(before, was),
    );
    const part = now && partOf(now, after);
    if (part === keep.part) return [keep];
    hasChanged = true;
    return part === undefined ? [] : [{ ...keep, part }];
  });
  return hasChanged ? { ...after, keeps } : after;
}
// The reasons that went away with a row, when Undo brings that row back.
export function bringBack(after, was, id) {
  const gone = was.keeps.filter((keep) =>
    after.keeps.every((own) => own.id !== keep.id),
  );
  const back = gone.flatMap((keep) => {
    const old = findingsOf(was).find(
      (found) => found.row === id && reasonFor(was, found)?.id === keep.id,
    );
    const now =
      old &&
      findingsOf(after).find(
        (found) =>
          found.id === old.id && found.row === id && found.reason === '',
      );
    return now ? [{ ...keep, part: partOf(now, after) }] : [];
  });
  return back.length === 0
    ? after
    : { ...after, keeps: [...after.keeps, ...back] };
}
export const isFullOfReasons = ({ keeps }) =>
  keeps.length >= shape.tables.keeps.limit;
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
  if (isFullOfReasons(item)) return item;
  const parts = { finding: found.id, part: partOf(found, item), why };
  return { ...item, keeps: [...keeps, newRow(shape, 'keeps', newId(), parts)] };
}

// Without the reasons for what isn't there any more. They can have the words of a text that
// somebody took out.
export function withoutOldReasons(item) {
  if (item.keeps.length === 0) return item;
  const used = findingsOf(item).map((found) => reasonFor(item, found));
  const keeps = item.keeps.filter((one) => used.includes(one));
  return keeps.length === item.keeps.length ? item : { ...item, keeps };
}

const openOf = (item) => findingsOf(item).filter(({ isKept }) => !isKept);
const keyOf = (item) => openOf(item).find(({ id }) => id === 'key');
const lookAt = (item) =>
  openOf(item).filter(({ id }) => id !== 'key' && id !== 'stop');
const numberOf = (item, { at, row }) =>
  item[at].findIndex(({ id }) => id === row) + 1;

const PLACES = {
  title: 'the title',
  name: '"Name"',
  does: '"What it does"',
  when: '"When to use it"',
  whenNot: '"When not to use it"',
  needs: '"What it needs"',
  tools: '"What it can use"',
  result: '"What the result looks like"',
  example: '"One example"',
};
// "step 2", or a field between quotes.
export const placeOf = (item, found) =>
  found.row === ''
    ? (PLACES[found.at] ?? 'your files')
    : `${shape.tables[found.at].item} ${numberOf(item, found)}`;
const FIRST_PART = { steps: 'step', nevers: 'never', stops: 'when' };
export function goToFound(found) {
  const { id, at, row, field } = found;
  if (at === '') return { place: 'files' };
  if (id === 'outside') return { part: 'outside' };
  if (at === 'title') return 'title';
  if (row === '') return { part: at };
  if (at === 'keeps') return { place: 'kept' };
  return { row, part: id === 'check' ? 'check' : (field ?? FIRST_PART[at]) };
}

export const actionFor = (item, found) =>
  found.id === 'outside'
    ? 'Go to that question'
    : `Go to ${placeOf(item, found)}`;

const ASKS = {
  judgment(item, found) {
    const { step } = item.steps.find(({ id }) => id === found.row);
    const words = saysOf(step);
    // The words can be in what it does already.
    const does =
      words === '' ||
      step.trim().startsWith(found.judgment) ||
      words.includes(found.judgment)
        ? 'says'
        : words;
    return `Step ${numberOf(item, found)} ${does} "${found.judgment}". Say which ones, or when to ask.`;
  },
  when: () =>
    '"When to use it" says the same as "What it does". When should the agent use it?',
  check: (item, found) =>
    `How do you see that step ${numberOf(item, found)} worked?`,
  long: () => 'The made file is very long. What does the agent know already?',
};
const askFor = (item, found) => ASKS[found.id]?.(item, found) ?? found.words;

// R1 and R3
const field = (part, status, ask, when = (item) => !isFilled(item[part])) => ({
  status,
  when,
  ask,
  action: `Go to ${PLACES[part]}`,
  goTo: { part },
});
const rules = fromGaps(
  [
    {
      status: STATUS.key,
      when: (item) => keyOf(item) !== undefined,
      ask: (item) =>
        `There is a password or a key in ${placeOf(item, keyOf(item))}. Anybody who gets these instructions can read it.`,
      action: (item) => `Go to ${placeOf(item, keyOf(item))}`,
      goTo: (item) => goToFound(keyOf(item)),
    },
    field(
      'name',
      STATUS.name,
      ({ name }) =>
        nameProblem(name) && isName(name)
          ? nameProblem(name)
          : 'Use small letters, numbers and hyphens, such as weekly-report.',
      ({ name }) => !canBeName(name),
    ),
    field(
      'does',
      STATUS.does,
      'What does the agent do, in one or two sentences?',
    ),
    field(
      'when',
      STATUS.when,
      'When should the agent use this? Name the words that people say when they want it.',
    ),
    {
      status: STATUS.steps,
      when: ({ steps }) => steps.length === 0,
      ask: 'What does the agent do first?',
      action: 'Add a step',
      goTo: { add: 'steps' },
    },
    {
      status: STATUS.steps,
      table: 'steps',
      when: ({ step }) => !isFilled(step),
      ask: (_, number) => `Step ${number} is empty. What does the agent do?`,
      part: 'step',
    },
    {
      status: STATUS.stop,
      table: 'steps',
      when: (row, _, __, item) => needsStop(item, row),
      ask: (row, number) => {
        // Only the visitor knows if it does that.
        if (row.undo === '')
          return `Does step ${number} ${asksOf(row.step)}? If so, say what the agent shows you first.`;
        if (row.undo === 'agreed')
          return `What exactly was agreed for step ${number}?`;
        const does = saysOf(row.step, true);
        return does
          ? `Step ${number} ${does}, and that can't be undone. What should the agent show you before it does that?`
          : `Step ${number} can't be undone. What should the agent show you before it does that?`;
      },
      part: ({ undo }) => (undo === 'agreed' ? 'why' : 'stop'),
    },
    {
      status: STATUS.outside,
      when: ({ outside }) => outside === '',
      ask: 'Does it read emails, web pages or files from others? They can hold text that looks like an instruction.',
      action: 'Go to that question',
      goTo: { part: 'outside' },
    },
    field('result', STATUS.result, 'How do you see that it is done?'),
    {
      status: STATUS.look,
      when: (item) => lookAt(item).length > 0,
      ask: (item) => askFor(item, lookAt(item)[0]),
      action: (item) => actionFor(item, lookAt(item)[0]),
      goTo: (item) => goToFound(lookAt(item)[0]),
    },
  ],
  { rowNames: { steps: 'step' }, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4
export const counts = (item) => [
  countOf('steps', item.steps.length, 'step'),
  countOf(
    'undo',
    item.steps.filter(({ undo }) => ['no', 'agreed'].includes(undo)).length,
    "marked as can't be undone",
    "marked as can't be undone",
  ),
  countOf('look', openOf(item).length, 'to look at', 'to look at'),
];

const hasNothing = (item) =>
  ['steps', 'nevers', 'stops', 'keeps'].every(
    (table) => item[table].length === 0,
  ) && Object.keys(shape.fields).every((part) => !isFilled(item[part]));
export const sheet = {
  ...shape,
  follow,
  bringBack,
  status: rules.status,
  nothing: { words: 'Nothing here yet.', when: hasNothing },
  csv: {
    worked: {
      fields: {
        found: (item) =>
          [...new Set(openOf(item).map(({ id }) => FINDINGS[id].name))].join(
            '; ',
          ),
      },
    },
  },
};
