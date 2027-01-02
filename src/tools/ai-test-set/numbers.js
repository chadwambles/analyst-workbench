// The numbers of a version, and two versions next to each other: rule R11 in
// specs/ai-test-set.md. They count questions, and a question is right only when all its
// tries were.
import { chanceOf, pairedRange, wilson } from '../../lib/stats.js';
import { KINDS } from './sheet.js';
import { isHidden, triesOf, verdictOf } from './tries.js';

// With fewer, a percentage says more than anybody knows.
const ENOUGH = 5;
// With fewer changes, all to one side, the exact test never gives less than 5 percent.
const FEWEST = 6;
const inPercent = (share) => Math.round(share * 100);

const resultsOf = ({ results }, version) =>
  new Map(
    results
      .filter((one) => one.version === version && verdictOf(one) !== null)
      .map((one) => [one.question, one]),
  );

function partOf(results) {
  const of = results.length;
  const right = results.filter((one) => verdictOf(one) === 'right').length;
  const tries = new Set(results.map(triesOf));
  const isEnough = of >= ENOUGH;
  const [from, to] = isEnough ? wilson(right, of).map(inPercent) : [null, null];
  return {
    right,
    of,
    percent: isEnough ? inPercent(right / of) : null,
    from,
    to,
    tries: tries.size === 1 ? [...tries][0] : null,
  };
}

// open and closed are counted apart. A closed one counts once it is opened: a result from
// before it was closed says nothing about something new. kinds: of the open ones, each kind that has a result.
export function numbersOf(item, version) {
  const results = resultsOf(item, version);
  const pick = (when) =>
    partOf(
      item.questions
        .filter(
          (question) =>
            when(question) && !isHidden(question) && results.has(question.id),
        )
        .map(({ id }) => results.get(id)),
    );
  const isOpen = ({ closed }) => closed !== 'yes';
  const kinds = {};
  for (const kind of Object.keys(KINDS)) {
    const part = pick((one) => isOpen(one) && one.kind === kind);
    if (part.of > 0) kinds[kind] = part;
  }
  return { open: pick(isOpen), closed: pick((one) => !isOpen(one)), kinds };
}

// Numbers of questions are as on the page, from 1 on. from and to are parts of 1, or null
// when no question counts. which: 'open' or 'closed', or all of them. says: 'chance', 'few'
// when too few changed to say it, 'edge' when the two ways to work it out don't agree, or 'more' than chance would easily give.
export function compare(item, oldId, newId, which) {
  const [old, now] = [oldId, newId].map((id) => resultsOf(item, id));
  const all = { better: [], worse: [], same: 0, skipped: [] };
  let both = 0;
  item.questions.forEach((question, index) => {
    const { id, closed } = question;
    if (!old.has(id) || !now.has(id) || isHidden(question)) return;
    if (which && (which === 'closed') !== (closed === 'yes')) return;
    const pair = [old.get(id), now.get(id)];
    if (triesOf(pair[0]) !== triesOf(pair[1])) {
      all.skipped.push(index + 1);
      return;
    }
    const [was, is] = pair.map((one) => verdictOf(one) === 'right');
    if (was === is) all.same += 1;
    else all[is ? 'better' : 'worse'].push(index + 1);
    if (was && is) both += 1;
  });
  const counted = all.same + all.better.length + all.worse.length;
  if (counted === 0) return { ...all, from: null, to: null, says: 'chance' };
  const [from, to] = pairedRange({
    both,
    onlyOld: all.worse.length,
    onlyNew: all.better.length,
    neither: all.same - both,
  });
  const isOutside = from > 0 || to < 0;
  const isSure = chanceOf(all.better.length, all.worse.length) < 0.05;
  const isFew = all.better.length + all.worse.length < FEWEST;
  const says =
    (isOutside && ((isSure && 'more') || (isFew ? 'few' : 'edge'))) || 'chance';
  return { ...all, from, to, says };
}
