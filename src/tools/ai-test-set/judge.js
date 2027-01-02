// The order of judging: rule R10 in specs/ai-test-set.md. React has no part in it.
import { addTry, isHidden, isInCopy, MOST_TRIES, resultOf } from './logic.js';
import { triesOf } from './tries.js';

export const triesIn = (item, question, version) => {
  const own = resultOf(item, question, version);
  return own ? triesOf(own) : 0;
};

// The answers that still wait for a judgment: one without a try, or whose try was taken
// back. answers: [{ id, question, answer, at }], at is how many tries there were before.
export const waiting = (item, version, answers) =>
  answers.filter(
    ({ question, at }) =>
      item.questions.some(({ id }) => id === question) &&
      (at === undefined || triesIn(item, question, version) <= at),
  );

// The id of the question to judge after this one: the next with an answer, or else the
// next with the fewest tries. null when all have as many as they can.
export function nextToJudge(item, version, from, answers) {
  const all = item.questions.filter(isInCopy).map(({ id }) => id);
  const at = all.indexOf(from);
  const order = [...all.slice(at + 1), ...all.slice(0, at + 1)];
  const left = waiting(item, version, answers);
  if (left.length > 0)
    return order.find((id) => left.some(({ question }) => question === id));
  if (answers.length > 0) return null;
  const counts = order.map((id) => triesIn(item, id, version));
  const least = Math.min(...counts);
  // All have the same number: the round is over.
  if (least >= MOST_TRIES || counts.every((count) => count === least))
    return null;
  return order[counts.indexOf(least)];
}

// The questions to judge, in order. With many, those without a result come first.
export function inOrder(item, version, most) {
  const all = item.questions.filter(isInCopy).map(({ id }) => id);
  if (all.length <= most) return all;
  const isOpen = (id) => triesIn(item, id, version) === 0;
  return [...all.filter(isOpen), ...all.filter((id) => !isOpen(id))];
}

// Pasted tries: { item, added, problems }. Those that don't fit are named.
export function addTries(item, version, tries, newId) {
  let own = item;
  let added = 0;
  const problems = new Set();
  for (const { question, judgment } of tries) {
    const index = item.questions.findIndex(({ id }) => id === question);
    if (index === -1) {
      problems.add('A question of these rows is gone. The others can go in.');
      continue;
    }
    if (isHidden(item.questions[index])) {
      problems.add(
        `Question ${index + 1} is closed, and was never opened. Its results can't go in yet.`,
      );
      continue;
    }
    const next = addTry(own, { question, version, judgment }, newId());
    if (next === own)
      problems.add(
        `Question ${index + 1} would have more than ${MOST_TRIES} tries. That is the most.`,
      );
    else added += 1;
    own = next;
  }
  return { item: own, added, problems: [...problems] };
}
