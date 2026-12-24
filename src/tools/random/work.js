// Random work for the tests that send it out of a tool and read it back in.
// fast-check prints the seed and the smallest case when one fails.
import * as fc from 'fast-check';

export const RUNS = 200;

// What has gone wrong in a CSV or in Markdown before, or could.
const AWKWARD = [
  ',',
  ';',
  '"',
  '""',
  "'",
  "''",
  '=',
  '=1+1',
  ', I want ',
  '+3',
  '-5',
  '@home',
  '007',
  '1.10',
  '1/2',
  'DEC-1',
  'mar2',
  'true',
  '2026-01-31',
  '100%',
  '|',
  '\\',
  '\\.',
  '*',
  '**',
  '_x_',
  '`',
  '[x]',
  '<b>',
  '#',
  '# ',
  '- ',
  '1. ',
  '1) ',
  '.',
  '...',
  '?',
  '!',
  ':',
  ': ',
  '. ',
  '(',
  ')',
  'a',
  'word',
  'The end.',
  'given ',
  ', when ',
  ', then ',
  ', so that ',
  'Rule: ',
  'Steps: ',
  'Expected: ',
  'Test: ',
  'Found: ',
  'Who: ',
  'Next: ',
  'Why: ',
  'Kind: ',
  'For: ',
  'Checks: ',
  'Allowed: ',
  'Required',
  'Key',
  'Owner: ',
  '(no name yet)',
  '(no words yet)',
  '(not chosen yet)',
  '(no text yet)',
  'José',
  '東京',
  '👩‍🚀',
  '\u00a0',
  '…',
];
const BREAKS = ['\n', '\n\n', '\t', '\n- ', '\n## '];

const piece = (extra) =>
  fc.oneof(
    { weight: 5, arbitrary: fc.constantFrom(...AWKWARD, ...extra) },
    { weight: 2, arbitrary: fc.constantFrom(' ', '  ') },
    { weight: 2, arbitrary: fc.string({ maxLength: 8 }) },
  );
const upTo = (limit, extra) =>
  fc.oneof(
    {
      weight: 9,
      arbitrary: fc
        .array(piece(extra), { maxLength: 8 })
        .map((pieces) => pieces.join('').slice(0, limit)),
    },
    // As long as it can be.
    {
      weight: 1,
      arbitrary: fc
        .tuple(piece([]), piece([]))
        .map((pieces) => pieces.join('').repeat(limit).slice(0, limit)),
    },
  );

// line: a field that holds one line. text: one that can hold line breaks.
export const line = (limit) => upTo(limit, []);
export const text = (limit) => upTo(limit, BREAKS);
// A title is never empty and has no spaces around it.
export const title = (limit = 80) =>
  line(limit)
    .map((typed) => typed.trim())
    .filter(Boolean);
export const oneOf = (choices) => fc.constantFrom(...choices);
export const list = (item, maxLength = 5) => fc.array(item, { maxLength });

const NEW_EACH_TIME = ['id', 'updatedAt', 'renamed'];
function each(value, change) {
  if (typeof value === 'string') return change(value);
  if (Array.isArray(value)) return value.map((one) => each(one, change));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !NEW_EACH_TIME.includes(key))
      .map(([key, inside]) => [key, each(inside, change)]),
  );
}
// What the visitor wrote, without what an import makes new.
export const words = (value) => each(value, (typed) => typed);
// The same without spaces around a text, for tools whose import takes them off.
export const trimmed = (value) => each(value, (typed) => typed.trim());
// The same with every run of spaces as one, for tools whose Markdown is one
// line of tidy text.
export const tidy = (value) =>
  each(value, (typed) => typed.trim().replace(/\s+/g, ' '));

// A name that a file uses for nothing is read as nothing.
export const withoutWords = (typed, nothing) =>
  typed.trim().toLowerCase() === nothing ? '' : typed;

// The same work with every tab, line break and special space as a plain space.
export function flat(value) {
  if (typeof value === 'string') return value.replace(/\s/g, ' ');
  if (Array.isArray(value)) return value.map(flat);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, inside]) => [key, flat(inside)]),
  );
}

// What was read back, or why it was refused.
export const readBack = ({ found, problem }) =>
  found?.map((one) => one.value ?? { problem: one.problem }) ?? { problem };

// Runs a check on random work: check(items), a list of one to three. Has to be
// awaited, or a failure is not seen.
export const always = (item, check) =>
  fc.assert(
    fc.property(fc.array(item, { minLength: 1, maxLength: 3 }), check),
    { numRuns: RUNS },
  );
