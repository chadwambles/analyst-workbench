import * as fc from 'fast-check';
import {
  matricesFromCsv,
  matricesFromText,
} from '../traceability-matrix/import.js';
import * as logic from '../traceability-matrix/logic.js';
import { line, oneOf, text, title } from './work.js';

const { LIMITS } = logic;
const plain = (typed) => typed.trim().toLowerCase();
// R3. Anything but a comma, a semicolon or a line break, and used once.
const reference = line(LIMITS.reference)
  .map((typed) => typed.replace(/[,;]/g, '').trim())
  .filter(Boolean);
export const key = 'matrices';
export const item = fc
  .record({
    title: title(logic.TITLE_LIMIT),
    rows: fc.uniqueArray(
      fc.record({
        kind: oneOf(Object.keys(logic.KINDS)),
        reference,
        text: text(LIMITS.text),
        leftOut: text(LIMITS.leftOut),
        links: fc.array(fc.nat(9), { maxLength: 3 }),
        separator: oneOf([', ', ',', '; ', '\n']),
      }),
      { maxLength: 6, selector: (row) => plain(row.reference) },
    ),
  })
  .map(({ title: name, rows }) => ({
    ...logic.importedMatrix(
      name,
      rows.map(
        ({ kind, reference: own, text: words, leftOut, links, separator }) => ({
          kind,
          reference: own,
          text: words,
          extra:
            kind === 'requirement'
              ? leftOut
              : links
                  .map((place) => rows[place]?.reference ?? 'R99')
                  .join(separator),
        }),
      ),
    ),
    id: 'x',
  }));
export const columns = logic.CSV_COLUMNS;
export const { csvRows, isSavedWork, nextStep, toMarkdown } = logic;
export const status = logic.matrixStatus;
export const fromCsv = matricesFromCsv;
export const fromText = matricesFromText;
// Markdown writes the links with a comma between them, however they were typed.
const withTidyLinks = (rows) =>
  rows.map((row) => ({ ...row, links: logic.readLinks(row.links).join(', ') }));
export const keptInText = (matrix) => ({
  ...matrix,
  stories: withTidyLinks(matrix.stories),
  tests: withTidyLinks(matrix.tests),
});
