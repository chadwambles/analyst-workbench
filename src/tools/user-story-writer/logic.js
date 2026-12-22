// The rules from specs/user-story-writer.md. Nothing here changes the story it
// is given. Functions that edit return a new story.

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

const cutTitle = (text) => text.trim().slice(0, TITLE_LIMIT).trim();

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

// R8. A new check gets the first kind the story does not have yet.
export function addCheck(story, id) {
  const kind =
    KIND_ORDER.find((item) => !story.checks.some((c) => c.kind === item)) ??
    KIND_ORDER[0];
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

// change takes the story and returns the edited one.
export function updateStory(data, id, change, now) {
  return {
    ...data,
    stories: data.stories.map((story) =>
      story.id === id ? { ...change(story), updatedAt: now } : story,
    ),
  };
}
