import * as fc from 'fast-check';
import { setsFromCsv, setsFromText } from '../test-case-generator/import.js';
import * as logic from '../test-case-generator/logic.js';
import { list, oneOf, text, title } from './work.js';

const { KINDS, LIMITS } = logic;
export const key = 'sets';
export const item = fc
  .record({
    title: title(logic.TITLE_LIMIT),
    rule: text(logic.RULE_LIMIT),
    cases: list(
      fc.record({
        kind: oneOf(Object.keys(KINDS)),
        setup: text(LIMITS.setup),
        steps: text(LIMITS.steps),
        data: text(LIMITS.data),
        expected: text(LIMITS.expected),
      }),
    ),
  })
  .map(({ cases, ...own }) => ({
    ...logic.createSet('x', ''),
    ...own,
    renamed: true,
    cases: cases.map((one, index) => ({ id: `c${index}`, ...one })),
  }));
// Its CSV keeps the spaces around a text. Its Markdown is tidy, with one space.
export const keepsSpaces = true;
export const columns = logic.CSV_COLUMNS;
export const { csvRows, isSavedWork, nextStep, toMarkdown } = logic;
export const status = logic.setStatus;
export const fromCsv = setsFromCsv;
export const fromText = setsFromText;
// The spec leaves unfinished cases out of Markdown.
export const keptInText = (set) => ({
  ...set,
  cases: set.cases.filter(logic.isCaseComplete),
});
