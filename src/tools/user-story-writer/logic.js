// The rules from specs/user-story-writer.md. Nothing here changes the story it
// is given. Functions that edit return a new story.

import { cutText } from '../../lib/cutText.js';
import { KINDS } from './kinds.js';
import { toMarkdownText } from '../../lib/export.js';

export const TITLE_LIMIT = 80;
const TITLE_WORDS = 6;
const UNTITLED = 'Untitled story';

// R2. The parts of the sentence, with the prompt an empty one shows.
export const PARTS = {
  who: { prompt: 'who is this for?', limit: 120 },
  what: { prompt: 'what do they want?', limit: 240 },
  why: { prompt: 'why does it matter?', limit: 240 },
};

export const STATUS = {
  sentence: 'Finish the sentence',
  noChecks: 'No checks yet',
  noRefuse: 'Nothing refused yet',
  noAllow: 'Nothing allowed yet',
  noEdge: 'Needs an edge case',
  ready: 'Ready',
};

const isFilled = (text) => text.trim() !== '';

export function isCheckComplete({ given, when, then }) {
  return [given, when, then].every(isFilled);
}

// R5. Only complete checks count.
export function countChecks({ checks }) {
  const complete = checks.filter(isCheckComplete);
  const ofKind = (kind) =>
    complete.filter((check) => check.kind === kind).length;
  return {
    total: complete.length,
    refuse: ofKind('refuse'),
    allow: ofKind('allow'),
    edge: ofKind('edge'),
  };
}

// R1 and R2. The first thing missing wins.
export function storyStatus(story) {
  if (![story.who, story.what, story.why].every(isFilled)) {
    return STATUS.sentence;
  }
  if (story.checks.length === 0) return STATUS.noChecks;
  const counts = countChecks(story);
  if (counts.refuse === 0) return STATUS.noRefuse;
  if (counts.allow === 0) return STATUS.noAllow;
  if (counts.edge === 0) return STATUS.noEdge;
  return STATUS.ready;
}

// R5. The counts with the words that go after them.
export function countLabels(story) {
  const { total, refuse, allow, edge } = countChecks(story);
  const label = (id, count, one, many) => ({
    id,
    count,
    words: count === 1 ? one : many,
  });
  return [
    label('total', total, 'check', 'checks'),
    label('refuse', refuse, 'refuses', 'refuse'),
    label('allow', allow, 'allows', 'allow'),
    label('edge', edge, 'edge case', 'edge cases'),
  ];
}

const CASE_NAMES = {
  allow: 'an allowing case',
  refuse: 'a refusing case',
  edge: 'an edge case',
};

const MISSING = {
  [STATUS.noChecks]: {
    kind: 'allow',
    message: 'No checks yet. What should work when everything is right?',
  },
  [STATUS.noRefuse]: {
    kind: 'refuse',
    message: 'None yet. What should be turned away?',
  },
  [STATUS.noAllow]: {
    kind: 'allow',
    message: 'None yet. What should go through?',
  },
  [STATUS.noEdge]: {
    kind: 'edge',
    message: 'None yet. What is the closest case that should still pass?',
  },
};

// R4. What the callout says, or null when the story is ready. fieldId is the
// empty field to go to. Without one, the button adds a check of that kind.
export function nextStep(story) {
  const status = storyStatus(story);
  if (status === STATUS.ready) return null;
  if (status === STATUS.sentence) {
    return {
      message: 'The sentence has a gap. Fill in who, what and why.',
      action: 'Finish the sentence',
      fieldId: Object.keys(PARTS).find((part) => !isFilled(story[part])),
    };
  }
  const { kind, message } = MISSING[status];
  // No complete check has this kind, so any check that does is unfinished.
  const started = story.checks.find((check) => check.kind === kind);
  if (!started) return { kind, message, action: `Add ${CASE_NAMES[kind]}` };
  const part = ['given', 'when', 'then'].find((id) => !isFilled(started[id]));
  return {
    kind,
    message: 'Started, not finished. It needs Given, When and Then.',
    action: `Finish ${CASE_NAMES[kind].replace(/^an? /, 'the ')}`,
    fieldId: `${started.id}-${part}`,
  };
}

const cutTitle = (text) => cutText(text.trim(), TITLE_LIMIT).trim();

function titleFrom(what) {
  const words = what.trim().split(/\s+/).slice(0, TITLE_WORDS);
  return cutTitle(words.join(' ')) || UNTITLED;
}

// R3. The title follows [what] until the visitor chooses one.
export function setWhat(story, what) {
  const title = story.renamed ? story.title : titleFrom(what);
  return { ...story, what, title };
}

// part is who, what or why.
export function setPart(story, part, text) {
  const kept = text.slice(0, PARTS[part].limit);
  return part === 'what' ? setWhat(story, kept) : { ...story, [part]: kept };
}

export const CHECK_LIMIT = 240;
const KIND_ORDER = ['allow', 'refuse', 'edge'];

const firstMissingKind = ({ checks }) =>
  KIND_ORDER.find((kind) => !checks.some((c) => c.kind === kind)) ??
  KIND_ORDER[0];

// R8. A new check gets the first kind the story does not have yet, unless the
// callout asks for a kind.
export function addCheck(story, id, kind = firstMissingKind(story)) {
  const check = { id, kind, given: '', when: '', then: '' };
  return { ...story, checks: [...story.checks, check] };
}

// part is kind, given, when or then.
export function updateCheck(story, id, part, value) {
  return {
    ...story,
    checks: story.checks.map((check) =>
      check.id === id
        ? { ...check, [part]: value.slice(0, CHECK_LIMIT) }
        : check,
    ),
  };
}

export function deleteCheck(story, id) {
  return { ...story, checks: story.checks.filter((c) => c.id !== id) };
}

// R3. Clearing the title makes it follow [what] again.
export function renameStory(story, text) {
  const title = cutTitle(text);
  return title
    ? { ...story, title, renamed: true }
    : { ...story, title: titleFrom(story.what), renamed: false };
}

// The whole tool's data: { stories, selectedId }.
export const EMPTY = { stories: [], selectedId: null };

const allText = (item, keys) =>
  keys.every((key) => typeof item?.[key] === 'string');

const isCheck = (check) =>
  allText(check, ['id', 'given', 'when', 'then']) &&
  KIND_ORDER.includes(check.kind);

const isStory = (story) =>
  allText(story, ['id', 'title', 'who', 'what', 'why', 'updatedAt']) &&
  typeof story.renamed === 'boolean' &&
  Array.isArray(story.checks) &&
  story.checks.every(isCheck);

const hasOwnIds = (items) =>
  new Set(items.map(({ id }) => id)).size === items.length;

// Whether saved data has the shape in the spec.
export function isSavedWork(data) {
  return (
    Array.isArray(data?.stories) &&
    data.stories.every(isStory) &&
    hasOwnIds(data.stories) &&
    data.stories.every(({ checks }) => hasOwnIds(checks)) &&
    (data.selectedId === null || typeof data.selectedId === 'string')
  );
}

// R7. Opening another story is not a change to the work.
export function isSameWork(a, b) {
  return JSON.stringify(a.stories) === JSON.stringify(b.stories);
}

const endSentence = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);

// A comma that would look like the start of the next part, such as ", then",
// gets a mark that Markdown does not show, so import splits in the right place.
const partText = (text) =>
  toMarkdownText(text).replace(/,(?= (I want|so that|when|then) )/gi, '\\,');

// One story, for the clipboard. Incomplete checks are left out, and a gap in
// the sentence shows its prompt.
export function toMarkdown(story) {
  const [who, what, why] = Object.entries(PARTS).map(([part, { prompt }]) =>
    isFilled(story[part]) ? partText(story[part]) : `(${prompt})`,
  );
  const lines = story.checks.filter(isCheckComplete).map((check) => {
    const [given, when, then] = [check.given, check.when, check.then].map(
      partText,
    );
    return endSentence(
      `- **${KINDS[check.kind]}.** Given ${given}, when ${when}, then ${then}`,
    );
  });
  const sentence = endSentence(`As a ${who}, I want ${what}, so that ${why}`);
  const parts = [`## ${toMarkdownText(story.title)}`, sentence];
  if (lines.length > 0) parts.push(lines.join('\n'));
  return `${parts.join('\n\n')}\n`;
}

export const CSV_COLUMNS = [
  'story',
  'who',
  'what',
  'why',
  'kind',
  'given',
  'when',
  'then',
  'status',
  'story number',
].map((key) => ({ key, label: key }));

// One row per check. A story without checks gets one row of its own. The
// number keeps two stories with the same words apart when they come back.
export function csvRows({ stories }) {
  return stories.flatMap((story, index) => {
    const { title, who, what, why, checks } = story;
    const row = {
      story: title,
      who,
      what,
      why,
      status: storyStatus(story),
      'story number': index + 1,
    };
    if (checks.length === 0) return [row];
    return checks.map((check) => ({
      ...row,
      kind: KINDS[check.kind],
      given: check.given,
      when: check.when,
      then: check.then,
      status: isCheckComplete(check) ? row.status : 'incomplete',
    }));
  });
}

// R9. A story read from a file, before it is added. An imported title does not
// follow [what], unless there was no title of its own.
export function importedStory({ title, who, what, why, checks }) {
  const own = title && title !== UNTITLED;
  return {
    title: title || titleFrom(what),
    renamed: Boolean(own),
    who,
    what,
    why,
    checks,
  };
}

// Imported stories go at the end, and the first one is selected.
export function addImported(data, imported, makeId, now) {
  const stories = imported.map((story) => ({
    ...story,
    id: makeId(),
    checks: story.checks.map((check) => ({ ...check, id: makeId() })),
    updatedAt: now,
  }));
  return {
    stories: [...data.stories, ...stories],
    selectedId: stories[0].id,
  };
}

// Takes an import back out. before and after are the work around the import.
export function undoImport(data, before, after) {
  const had = new Set(before.stories.map(({ id }) => id));
  const added = new Set(
    after.stories.map(({ id }) => id).filter((id) => !had.has(id)),
  );
  const stories = data.stories.filter(({ id }) => !added.has(id));
  if (!added.has(data.selectedId)) return { ...data, stories };
  const last = stories.find(({ id }) => id === before.selectedId);
  return { stories, selectedId: (last ?? stories[0])?.id ?? null };
}

export function backupName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `user-stories-backup-${day}.json`;
}

export const toBackup = (data) => JSON.stringify(data, null, 2);

// The work in a backup file, or null if it is not one.
export function readBackup(text) {
  try {
    const data = JSON.parse(text);
    return isSavedWork(data) ? data : null;
  } catch {
    return null;
  }
}

export function restoreQuestion(here, inBackup) {
  const mine = here === 1 ? 'your story' : `your ${here} stories`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}

// now is an ISO date and time.
export function createStory(id, now) {
  return {
    id,
    title: UNTITLED,
    renamed: false,
    who: '',
    what: '',
    why: '',
    checks: [],
    updatedAt: now,
  };
}

// New stories go on top and are selected.
export function addStory(data, story) {
  return { stories: [story, ...data.stories], selectedId: story.id };
}

export function selectStory(data, id) {
  return data.stories.some((story) => story.id === id)
    ? { ...data, selectedId: id }
    : data;
}

// R3. makeId gives a new id each time it is called.
export function copyStory(story, makeId, now) {
  return {
    ...story,
    id: makeId(),
    title: cutTitle(`Copy of ${story.title}`),
    renamed: true,
    checks: story.checks.map((check) => ({ ...check, id: makeId() })),
    updatedAt: now,
  };
}

// The next story down is selected, or the one above if it was the last.
export function deleteStory(data, id) {
  const index = data.stories.findIndex((story) => story.id === id);
  if (index === -1) return data;
  const stories = data.stories.filter((story) => story.id !== id);
  const neighbor = stories[Math.min(index, stories.length - 1)];
  return { stories, selectedId: neighbor?.id ?? null };
}

const insertAt = (list, index, item) => [
  ...list.slice(0, index),
  item,
  ...list.slice(index),
];

// R6. before is the work just before the story was deleted. New stories go on
// top, so the place is counted from the end.
export function restoreStory(data, before, id) {
  if (data.stories.some((story) => story.id === id)) return data;
  const index = before.stories.findIndex((story) => story.id === id);
  const below = before.stories.length - 1 - index;
  const place = Math.max(0, data.stories.length - below);
  return {
    stories: insertAt(data.stories, place, before.stories[index]),
    selectedId: id,
  };
}

// R6. before is the story just before the check was deleted. New checks go at
// the end, so the place is counted from the start. Opens the story again.
export function restoreCheck(data, before, checkId) {
  const story = data.stories.find(({ id }) => id === before.id);
  if (!story || story.checks.some(({ id }) => id === checkId)) return data;
  const index = before.checks.findIndex(({ id }) => id === checkId);
  const checks = insertAt(story.checks, index, before.checks[index]);
  return {
    stories: data.stories.map((item) =>
      item === story ? { ...story, checks } : item,
    ),
    selectedId: story.id,
  };
}

// change takes the story and returns the edited one.
export function updateStory(data, id, change, now) {
  return {
    ...data,
    stories: data.stories.map((story) =>
      story.id === id ? { ...change(story), updatedAt: now } : story,
    ),
  };
}
