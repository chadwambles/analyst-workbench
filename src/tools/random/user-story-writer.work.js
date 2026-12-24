import * as fc from 'fast-check';
import {
  storiesFromCsv,
  storiesFromText,
} from '../user-story-writer/import.js';
import { KINDS } from '../user-story-writer/kinds.js';
import * as logic from '../user-story-writer/logic.js';
import { list, oneOf, text, title } from './work.js';

const cell = text(logic.CHECK_LIMIT);
export const key = 'stories';
export const item = fc.record({
  id: fc.constant('x'),
  title: title(logic.TITLE_LIMIT),
  renamed: fc.constant(true),
  updatedAt: fc.constant(''),
  who: text(logic.PARTS.who.limit),
  what: text(logic.PARTS.what.limit),
  why: text(logic.PARTS.why.limit),
  checks: list(
    fc.record({
      kind: oneOf(Object.keys(KINDS)),
      given: cell,
      when: cell,
      then: cell,
    }),
  ).map((checks) => checks.map((one, index) => ({ id: `c${index}`, ...one }))),
});
// Its CSV keeps the spaces around a text. Its Markdown is tidy, with one space.
export const keepsSpaces = true;
export const columns = logic.CSV_COLUMNS;
export const { csvRows, isSavedWork, nextStep, toMarkdown } = logic;
export const status = logic.storyStatus;
export const fromCsv = storiesFromCsv;
export const fromText = storiesFromText;
// Unfinished checks are left out of Markdown, and a sentence ends with one
// period, so one typed at the end is taken for that.
const withoutPeriod = (typed) => typed.trim().replace(/(^|[^.])\.$/, '$1');
export const keptInText = (story) => ({
  ...story,
  why: withoutPeriod(story.why),
  checks: story.checks
    .filter(logic.isCheckComplete)
    .map((check) => ({ ...check, then: withoutPeriod(check.then) })),
});
