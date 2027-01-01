// The questions for the visitor's own AI: rule R12 in specs/ai-test-set.md. None has a
// closed question that wasn't opened, unless the visitor asks for them.
import { toCsv } from '../../lib/export.js';
import { isInCopy } from './logic.js';
import { KINDS } from './sheet.js';

const inFile = ({ questions }, { withClosed }) =>
  questions
    .map((question, index) => ({ ...question, number: index + 1 }))
    .filter((question) => withClosed || isInCopy(question));

// Without what a good answer has: an AI that sees it isn't tested.
export const questionsText = (item, options) =>
  `${inFile(item, options)
    .map(({ number, ask }) => `${number}. ${ask}`)
    .join('\n\n')}\n`;

const COLUMNS = [
  'number',
  'input',
  'kind',
  'must_have',
  'must_not_have',
  'closed',
];
const partsOf = ({ number, ask, kind, must, never, closed }) => ({
  number,
  input: ask,
  kind: KINDS[kind] ?? '',
  must_have: must,
  must_not_have: never,
  closed: closed === 'yes' ? 'yes' : 'no',
});
export const questionsJsonl = (item, options) =>
  inFile(item, options)
    .map((question) => `${JSON.stringify(partsOf(question))}\n`)
    .join('');
export const questionsCsv = (item, options) =>
  toCsv(
    COLUMNS.map((name) => ({ key: name, label: name })),
    inFile(item, options).map(partsOf),
  );
