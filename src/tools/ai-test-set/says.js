// The numbers in words: rules R9 to R11 in specs/ai-test-set.md. Nothing here calls a
// result good, bad or a pass.
import { isDay } from './days.js';
import { compare, numbersOf } from './numbers.js';
import { KINDS } from './sheet.js';
import { triesOf } from './tries.js';
import { isHidden, resultOf } from './logic.js';

const inPercent = (share) => Math.round(Math.abs(share) * 100);
const listed = (all) =>
  all.length < 2
    ? all.join('')
    : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;
const points = (number) => `${number} ${number === 1 ? 'point' : 'points'}`;
const tried = (number) => `${number} ${number === 1 ? 'try' : 'tries'}`;

export const nameOf = (item, id) => {
  const index = item.versions.findIndex((one) => one.id === id);
  return item.versions[index].name.trim() || `Version ${index + 1}`;
};

const rightOf = ({ right, of }) => `${right} of ${of} right`;
// "26 of 32 right, 81 percent"
export const shortOf = (part) =>
  part.percent === null
    ? rightOf(part)
    : `${rightOf(part)}, ${part.percent} percent`;
export const summaryOf = (item, id) => {
  const { open, closed } = numbersOf(item, id);
  if (open.of > 0) return shortOf(open);
  return closed.of > 0 ? shortOf(closed) : 'no results yet';
};

// The same with its tries, and how unsure it is.
function totalOf(part) {
  const inTries =
    part.tries === null
      ? '. Not every question had the same number of tries'
      : part.tries === 1
        ? ', with 1 try each'
        : ` in all ${part.tries} tries`;
  const start = `${rightOf(part)}${inTries}.`;
  if (part.percent === null)
    return `${start} With fewer than 5 questions, a percentage says too little.`;
  return `${start} That is ${part.percent} percent. With ${part.of} questions, it could be ${part.from} to ${part.to} percent for questions like these.`;
}

// R9: { day, isLater }, when the closed questions were opened on or before this version's
// day, or that can't be known. Only the day is saved, so the order is taken from the days
// of this version and the ones after it.
export function openingOf(item, id) {
  const days = item.questions
    .filter(({ closed, opened }) => closed === 'yes' && isDay(opened))
    .map(({ opened }) => opened.trim())
    .sort();
  if (days.length === 0) return null;
  const from = item.versions.findIndex((one) => one.id === id);
  const own = item.versions[from].when.trim();
  const isBefore = item.versions
    .slice(from)
    .some(({ when }) => isDay(when) && when.trim() < days[0]);
  if (isBefore) return null;
  return { day: days[0], isLater: isDay(own) && own > days[0] };
}
export function openingLine(item, id, dayOf) {
  const opening = openingOf(item, id);
  if (!opening) return null;
  const on = `The closed questions were opened on ${dayOf(opening.day)}`;
  return opening.isLater
    ? `${on}, before this version. If you changed something because of them, they can't test it any more. Add new closed ones.`
    : `${on}. If this version was made after that, and you changed something because of them, they can't test it any more. Then add new closed ones.`;
}

// [text], the closed ones first.
export function totalsOf(item, id) {
  const { open, closed } = numbersOf(item, id);
  const lines = [];
  if (closed.of > 0)
    lines.push(
      openingOf(item, id)?.isLater
        ? `On the closed questions: ${closed.right} of ${closed.of}.`
        : `On questions it was not improved with: ${closed.right} of ${closed.of}.`,
    );
  if (open.of > 0)
    lines.push(
      `${closed.of > 0 ? 'On the open questions: ' : ''}${totalOf(open)}`,
    );
  return lines;
}

// [{ id, cells }] for the table of kinds.
export const KIND_COLUMNS = ['Kind', 'Right', 'Percent', 'Could be'];
export const kindRows = (item, id) =>
  Object.entries(numbersOf(item, id).kinds).map(([kind, part]) => ({
    id: kind,
    cells: [
      KINDS[kind],
      `${part.right} of ${part.of}`,
      part.percent === null ? 'too few to say' : `${part.percent}%`,
      part.percent === null ? '' : `${part.from} to ${part.to}%`,
    ],
    quietAt: part.percent === null ? 2 : undefined,
  }));

// "Questions 3 and 7 had 1 try before and 3 now, so they aren't compared."
function skippedLines(item, oldId, newId, skipped) {
  const groups = new Map();
  for (const number of skipped) {
    const { id } = item.questions[number - 1];
    const [was, is] = [oldId, newId].map((one) =>
      triesOf(resultOf(item, id, one)),
    );
    const key = `had ${tried(was)} before and ${is} now`;
    groups.set(key, [...(groups.get(key) ?? []), number]);
  }
  return [...groups].map(([had, numbers]) =>
    numbers.length === 1
      ? `Question ${numbers[0]} ${had}, so it isn't compared.`
      : `Questions ${listed(numbers)} ${had}, so they aren't compared.`,
  );
}

const side = (share) =>
  inPercent(share) === 0
    ? 'the same'
    : `${points(inPercent(share))} ${share < 0 ? 'less' : 'more'}`;
// "between 11 and 70 points more", "from 3 points less to 12 points more"
const between = (from, to) => {
  const [low, high] = [from, to].map(inPercent);
  if (from > 0 && low > 0 && low < high)
    return `between ${low} and ${high} points more`;
  if (to < 0 && high > 0 && high < low)
    return `between ${high} and ${low} points less`;
  return `from ${side(from)} to ${side(to)}`;
};
const ENOUGH = 5;
// { name, lines: [text], worse: [number], better: [number], skipped: [text] }, against the
// version before it, or null. Without a question in both there is nothing to say.
export function changeOf(item, id) {
  const index = item.versions.findIndex((one) => one.id === id);
  if (index < 1) return null;
  const oldId = item.versions[index - 1].id;
  const { better, worse, same, skipped, from, to, isChance } = compare(
    item,
    oldId,
    id,
  );
  const all = better.length + worse.length + same;
  if (all === 0 && skipped.length === 0) return null;
  const lines = [];
  if (all > 0) {
    lines.push(
      `${better.length} got better, ${worse.length} got worse, ${same} stayed the same.`,
    );
    if (all < ENOUGH)
      lines.push(
        'With fewer than 5 questions in both, nobody can say if that is chance.',
      );
    else
      lines.push(
        `The difference is ${side((better.length - worse.length) / all)}. It could be ${between(from, to)}. ${isChance ? 'That can be chance.' : 'That is more than chance would easily give, for questions like these.'}`,
      );
  }
  return {
    name: nameOf(item, oldId),
    lines,
    worse,
    better,
    skipped: skippedLines(item, oldId, id, skipped),
  };
}

export const COUNTS_QUESTIONS =
  'This counts your questions, not your visitors. If you added many hard ones, daily use can look better than this.';
export const PARTLY_LUCKY =
  'With more versions, the best one is partly lucky. Test the one that you choose on the closed questions, and the one that you have now too.';

// What "Copy the result" gives, or null without one.
export function resultText(item, dayOf) {
  const tested = item.versions.filter(({ id }) => {
    const { open, closed } = numbersOf(item, id);
    return open.of + closed.of > 0;
  });
  if (tested.length === 0) return null;
  const parts = tested.map(({ id, when, changed }) => {
    const change = changeOf(item, id);
    const day = isDay(when) ? `, ${dayOf(when.trim())}` : '';
    return [
      `${nameOf(item, id)}${day}`,
      changed.trim() && `What changed: ${changed.trim()}`,
      openingLine(item, id, dayOf),
      ...totalsOf(item, id),
      ...kindRows(item, id).map(
        ({ cells: [kind, right, percent, range] }) =>
          `- ${kind}: ${right}, ${percent}${range && `, could be ${range}`}`,
      ),
      ...(change
        ? [
            `Compared with ${change.name}:`,
            ...change.lines,
            change.worse.length > 0 && `Got worse: ${change.worse.join(', ')}.`,
            change.better.length > 0 &&
              `Got better: ${change.better.join(', ')}.`,
            ...change.skipped,
          ]
        : []),
    ]
      .filter(Boolean)
      .join('\n');
  });
  return [
    item.title,
    ...parts,
    [COUNTS_QUESTIONS, item.versions.length > 2 && PARTLY_LUCKY]
      .filter(Boolean)
      .join('\n'),
  ].join('\n\n');
}

// What a line of the list to judge says at its end.
export function judgedAs(result) {
  const all = result ? triesOf(result) : 0;
  if (all === 0) return 'no result yet';
  const right = Number(result.right) || 0;
  if (right === all)
    return all === 1 ? 'right in 1 try' : `right in all ${all} tries`;
  return right > 0 ? `sometimes right, ${right} of ${all}` : 'not right';
}

// The closed questions, in a line.
export function closedLine(item, dayOf) {
  const closed = item.questions.filter((one) => one.closed === 'yes');
  if (closed.length === 0) return 'None is closed.';
  const hidden = closed.filter(isHidden).length;
  if (hidden === closed.length)
    return `${closed.length} closed. None is opened yet.`;
  const days = [
    ...new Set(
      closed
        .filter((one) => !isHidden(one))
        .map(({ opened }) => (isDay(opened) ? dayOf(opened.trim()) : opened)),
    ),
  ];
  return [
    `${closed.length - hidden} opened on ${listed(days)}.`,
    hidden > 0 && `${hidden} closed after that.`,
  ]
    .filter(Boolean)
    .join(' ');
}
