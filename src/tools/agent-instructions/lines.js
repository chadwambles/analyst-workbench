// What stands under a step: the question or the warning of R8, a stop to use, and the names
// of what else was found in it. See design "Under a step" in DESIGN.md.
import { isFilled } from '../../lib/sheet/work.js';
import { findingsOf } from './logic.js';
import { FINDINGS } from './names.js';
import { isStop, needsStop, stopFor, suggestStop } from './undo.js';

const WHERE = {
  stops: () => 'under "When to stop and ask"',
  nevers: () => 'under "What it may never do"',
  earlier: ({ steps }, id) =>
    `in step ${steps.findIndex((row) => row.id === id) + 1}`,
};
const ANSWERS = [
  { words: 'It can be undone', value: 'yes', goTo: 'why' },
  { words: "It can't be undone", value: 'no', goTo: 'stop' },
  { words: 'It changes nothing', value: 'nothing', staysClosed: true },
  { words: 'It was agreed before', value: 'agreed', goTo: 'why' },
];
const SUGGESTED = 'Show me what you will do, and wait for my yes.';

function aboutStop(row, item) {
  const { step, stop, undo, why } = row;
  if (!isFilled(step)) return [];
  const say = (ask, more) => ({ part: 'stop', ask, waits: true, ...more });
  if (undo === 'yes' && !isFilled(why)) return [say('How can it be undone?')];
  const finding = findingsOf(item).find(
    ({ id, row: at }) => id === 'stop' && at === row.id,
  );
  if (!finding) {
    const { by, id } = stopFor(item, row.id) ?? {};
    return undo === 'no' && by in WHERE
      ? [say(`The stop for this is ${WHERE[by](item, id)}.`)]
      : [];
  }
  if (undo === 'agreed')
    return [say('What exactly was agreed?', { isStrong: true })];
  const isShort = isFilled(stop) && !isStop(stop);
  const words = suggestStop(step) || SUGGESTED;
  const lines = [
    say(
      isShort
        ? "That doesn't say what the agent shows you, or that it waits for your yes."
        : finding.words,
      { isStrong: true },
    ),
    say(`"${words}"`, { answers: [{ words: 'Use this', value: words }] }),
  ];
  // Ten steps don't all need the same four buttons.
  const isFirst = item.steps.find((one) => needsStop(item, one))?.id === row.id;
  if (undo === '' && isFirst)
    lines.push({ ...say('Or say:'), part: 'undo', answers: ANSWERS });
  return lines;
}

export const linesFor = (row, item) => [
  ...aboutStop(row, item),
  ...findingsOf(item)
    .filter(
      ({ id, row: at, isKept }) => at === row.id && id !== 'stop' && !isKept,
    )
    .map(({ id }) => ({
      part: id === 'check' ? 'check' : 'step',
      ask: `${FINDINGS[id].name}. See "What was found".`,
      waits: true,
    })),
];
