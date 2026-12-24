import * as fc from 'fast-check';
import { csvRows, toMarkdown } from '../data-profile-queries/exports.js';
import {
  tablesFromCsv,
  tablesFromText,
} from '../data-profile-queries/import.js';
import * as logic from '../data-profile-queries/logic.js';
import { DATABASES } from '../data-profile-queries/values.js';
import { NEEDED, TYPES } from '../data-profile-queries/values.js';
import { flat, list, oneOf, text, title } from './work.js';

const { LIMITS } = logic;
export const key = 'tables';
export const item = fc
  .record({
    title: title(logic.TITLE_LIMIT),
    name: text(logic.NAME_LIMIT),
    database: oneOf(Object.keys(DATABASES)),
    columns: list(
      fc.record({
        name: text(LIMITS.name),
        type: oneOf(Object.keys(TYPES)),
        needed: oneOf(Object.keys(NEEDED)),
        allowed: text(LIMITS.allowed),
        foundIn: text(LIMITS.foundIn),
        notChecked: text(LIMITS.notChecked),
      }),
    ),
  })
  .map(({ columns: all, ...own }) => ({
    ...logic.createTable('x', ''),
    ...own,
    columns: all.map((one, index) => logic.newColumn(`c${index}`, one)),
  }));
export const columns = logic.CSV_COLUMNS;
export const { isSavedWork, nextStep } = logic;
export const status = logic.tableStatus;
export { csvRows, toMarkdown };
export const fromCsv = tablesFromCsv;
export const fromText = tablesFromText;
// Markdown writes a line break as a comma, which means the same in a list of
// values. "A long list" in import.test.js covers that.
export const forText = flat;
