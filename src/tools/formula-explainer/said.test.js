// What the tool says about some 870 formulas, word for word: every function, every kind
// of last part, both programs and older versions of Excel. Each text in said.txt was read
// and compared with what Excel and Google Sheets do. A block is a formula, "@" with the
// program, the version and how it is copied, "=" the sentence, "#" the note, the steps,
// and "?" the traps. "!" is why it can't be explained. When a sentence changes, read the
// new one before you put it there.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { sayProblem } from '../../lib/formula/read.js';
import { explain } from './explain.js';
import { findTraps } from './traps.js';

const line = (text) => text.replaceAll('\n', ' / ');

function said(formula, about) {
  const { problem, sentence, note, steps } = explain(formula, about);
  if (problem) return [`! ${sayProblem(problem)}`];
  return [
    `= ${line(sentence)}`,
    ...(note ? [`# ${note}`] : []),
    ...steps.map(
      ({ nr, written, says }) => `${nr} ${line(written)} | ${line(says)}`,
    ),
    ...findTraps(formula, about).map(
      ({ name, part, why, check }) =>
        `? ${name} (${line(part)}) ${why} ${check}`,
    ),
  ];
}

const blocks = readFileSync(new URL('./said.txt', import.meta.url), 'utf8')
  .trim()
  .split(/\r?\n\r?\n/)
  .map((block) => {
    const [formula, about, ...lines] = block.split(/\r?\n/);
    const words = about.slice(2).split(', ');
    return {
      formula,
      lines,
      programs: words.filter((word) => /^(?:excel|sheets)$/.test(word)),
      version: words.find((word) => /^\d+$/.test(word)) ?? '365',
      copied: words.find((word) => /^(?:down|right|no|both)$/.test(word)) ?? '',
    };
  });

test.each(blocks)(
  '$formula in $programs $version $copied',
  ({ formula, lines, programs, version, copied }) => {
    for (const program of programs)
      expect(said(formula, { program, version, copied })).toEqual(lines);
  },
);
