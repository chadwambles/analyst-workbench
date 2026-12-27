// R12 in specs/capacity-planner.md: the plan to send.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { inDays, nameOf, sizeOf, spareOf, totalsOf } from './sum.js';

function taskWords(task) {
  const size = sizeOf(task);
  const words =
    size === null
      ? withEnd(task.task, '.')
      : `${task.task.trim()}: ${inDays(size)}.`;
  return task.person && task.backup === 'no'
    ? `${words} Nobody else can do it.`
    : words;
}

function firstLine({ left, planned, isTooMuch, missing }) {
  const more = Math.round((planned - left) * 100) / 100;
  return `We have ${inDays(left)} for work, and ${planned} ${planned === 1 ? 'is' : 'are'} planned.${isTooMuch ? ` That is ${more} too many.` : ''}${missing > 0 ? ` ${missing === 1 ? "1 person isn't" : `${missing} people aren't`} counted yet.` : ''}`;
}

// See TextResult. Null while there is nothing to show.
export function planOf(plan) {
  const totals = totalsOf(plan);
  const named = plan.tasks.filter(({ task }) => isFilled(task));
  if (!totals || named.length === 0) return null;
  const leftOf = new Map(totals.people.map(({ id, left }) => [id, left]));
  const isOver = [totals, ...totals.people].some(({ isTooMuch }) => isTooMuch);
  const pointsOf = (who) =>
    named.filter(({ person }) => person === who).map(taskWords);
  return {
    title: plan.title,
    parts: [
      { text: firstLine(totals) },
      { heading: 'Why it still fits', text: isOver ? plan.tight : '' },
      ...plan.people.map((person, index) => {
        const { id } = person;
        const name = nameOf(person, index);
        return {
          heading: leftOf.has(id)
            ? `${name}: ${inDays(leftOf.get(id))} left for work`
            : name,
          items: pointsOf(id),
        };
      }),
      { heading: 'Anyone on the team', items: pointsOf('') },
      {
        heading: 'Room for surprises',
        text: `${spareOf(plan)} percent of the time stays free.`,
      },
    ],
  };
}

const copied = (toText) => (item) => {
  const plan = planOf(item);
  return plan ? toText(plan) : '';
};
export const planText = copied(toMarkdownResult);
export const planPlain = copied(toPlainResult);
