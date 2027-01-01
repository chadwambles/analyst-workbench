// The lines under a claim, and what an import asks. See question in ChecksTable. Rules R8
// to R11 and R15 in specs/answer-checker.md.
import { isFilled } from '../../lib/sheet/work.js';
import { findingsOf, needsDone, whyItCameUp } from './logic.js';
import { sayWhy, strongWordIn } from './split.js';

const FINE = { words: "That's fine, because", goTo: 'keep' };
const COMPARED = { words: 'I compared it', value: 'yes', staysClosed: true };
const DONE = [
  { words: 'Took it out', value: 'out', staysClosed: true },
  { words: 'Corrected it', value: 'corrected', staysClosed: true },
  { words: 'Left it in', value: 'left', goTo: 'keep' },
];

const CALLED = { right: 'Right', wrong: 'Wrong', unknown: "Can't be found" };

// was: what was said about it before its words changed, see saidBefore.
export function linesFor(claim, item, was) {
  const lines = [];
  const add = (part, ask, more) =>
    lines.push({ part, ask, waits: true, ...more });
  if (!isFilled(claim.claim)) return lines;
  const why = sayWhy(whyItCameUp(claim.claim), strongWordIn(claim.claim));
  if (why) add('claim', why);
  const result = was?.said.result;
  if (result)
    add(
      'result',
      `You changed this after checking it. You called it "${CALLED[result]}". Is that still so?`,
      {
        isStrong: true,
        answers: [
          { words: 'Yes', value: result, staysClosed: true },
          { words: 'No', act: 'forget', staysClosed: true },
        ],
      },
    );
  const all = findingsOf(item).filter(({ row }) => row === claim.id);
  const open = all.filter(({ isKept }) => !isKept);
  const kept = all.length - open.length;
  if (kept > 0)
    add(
      'keep',
      `Your reason counts for ${kept} ${kept === 1 ? 'finding' : 'findings'}.`,
    );
  const canClose = open.filter(
    ({ nr }) => !(nr === 2 && claim.matters === 'harm'),
  ).length;
  open.forEach(({ nr, words }, index) => {
    const isHarm = nr === 2 && claim.matters === 'harm';
    const isLast = index === open.length - 1;
    add(
      nr === 4 ? 'quote' : 'keep',
      isHarm
        ? `${words} This one can harm somebody, so it needs another check.`
        : words,
      {
        isStrong: true,
        answers: [
          ...(nr === 4 ? [COMPARED] : []),
          ...(isLast && canClose > 0 ? [FINE] : []),
        ],
      },
    );
  });
  if (canClose > 1) add('keep', `One reason counts for ${canClose} of these.`);
  if (['out', 'corrected'].includes(claim.done) && needsDone(claim))
    add('done', "Change it in your own text too. This tool doesn't change it.");
  if (needsDone(claim) && claim.done === '')
    add('done', 'What did you do with it?', { isStrong: true, answers: DONE });
  if (needsDone(claim) && claim.done === 'left' && !isFilled(claim.keep))
    add('done', 'You left it in. Why is that fine?', {
      isStrong: true,
      answers: [{ words: 'Say why', goTo: 'keep' }],
    });
  return lines;
}

// An agent can fill in results that no person checked.
const hasResult = ({ result }) => result !== '';
export const importAsks = {
  question(answers) {
    const count = answers.flatMap(({ claims }) =>
      claims.filter(hasResult),
    ).length;
    if (count === 0) return null;
    return count === 1
      ? '1 claim already has a result. Did a person check it?'
      : `${count} claims already have a result. Did a person check them?`;
  },
  answers: [
    {
      words: 'Empty the results',
      change: (answer) => ({
        ...answer,
        claims: answer.claims.map((claim) => ({
          ...claim,
          result: '',
          quote: '',
          done: '',
        })),
      }),
    },
    { words: 'Keep the results', change: (answer) => answer },
  ],
};
