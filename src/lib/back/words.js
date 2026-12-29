// What the page "Your work" says about a backup, in words. The words are from
// DESIGN.md, "The page Your work" and RestorePanel.
import { countAdds } from './backup.js';

export const count = (number, one, many = `${one}s`) =>
  `${number.toLocaleString('en-US')} ${number === 1 ? one : many}`;
export const things = (number) => count(number, 'thing');

const are = (number) =>
  `${number.toLocaleString('en-US')} ${number === 1 ? 'is' : 'are'}`;

// A tool's name in the middle of a sentence. "KPI cards" keeps its capitals.
export const inSentence = (name) =>
  /^[A-Z][A-Z]/.test(name) ? name : name[0].toLowerCase() + name.slice(1);

export const listOf = (words) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

export const damagedWords = (names) =>
  `The saved work of ${listOf(names.map((name) => `the ${inSentence(name)}`))} can't be read, so it isn't in the backup. You can download ${names.length === 1 ? 'its old file in the tool' : 'the old files in the tools'}.`;

const REASONS = {
  damaged: "This can't be read, so it is left out.",
  newer: 'This was made by a newer version of the site, so it is left out.',
  unread:
    "What is saved here can't be read, so nothing is added to it. Open this tool, download its old file and start again there. Then restore this backup once more.",
};

// one: a title, or a place in the file.
const inFile = (name, one) =>
  `${name}: ${typeof one === 'number' ? `number ${one} in the file` : one}`;

// plan: from planRestore. names: { [toolId]: name }. Returns what the preview shows:
//   summary, in a sentence
//   button: the words on the one that adds, or null when there is nothing to add
//   cannot, here, can: [{ title, detail, note }], here for what is here already
export function previewWords(plan, names) {
  const adds = countAdds(plan);
  const { plans, unknown, pins, pinsLeft, unknownPins } = plan;
  const hereAll = plans.reduce((sum, { here }) => sum + here, 0);
  const pinNames = (ids) => listOf(ids.map((id) => names[id]));
  const isNotHere = (title) => ({
    title,
    detail: "This site doesn't have this tool, so it is left out.",
  });
  const cannot = [
    ...unknown.map(isNotHere),
    ...plans.flatMap(({ name, closed = [] }) =>
      closed.map(({ title, why }) => ({
        title: inFile(name, title),
        detail: why,
      })),
    ),
    ...plans.flatMap(({ name, why, broken = [] }) =>
      why
        ? [{ title: name, detail: REASONS[why] }]
        : broken.map((one) => ({
            title: inFile(name, one),
            detail: "This one can't be read, so it is left out.",
          })),
    ),
    ...unknownPins.map((id) => isNotHere(`Pinned tool: ${id}`)),
    ...(pinsLeft.length > 0
      ? [
          {
            title: `Pinned tools: ${pinNames(pinsLeft)}`,
            detail: "You can pin 8 tools, so these don't fit.",
          },
        ]
      : []),
  ];
  const can = plans
    .filter(({ add }) => add.length > 0)
    .map(({ name, add, here, changed }) => ({
      title: name,
      detail: `${add.length.toLocaleString('en-US')} will be added${here > 0 ? `, ${are(here)} here already` : ''}`,
      note:
        changed > 0 &&
        `${changed === add.length && changed === 1 ? 'This one is' : `${changed} of these ${changed === 1 ? 'is' : 'are'}`} here in another version. You will have both.`,
    }));
  if (pins.length > 0) {
    can.push({ title: 'Pinned tools', detail: `${pins.length} will be added` });
  }
  const here = plans
    .filter((one) => one.add.length === 0 && one.here > 0)
    .map((one) => ({
      title: one.name,
      detail: `${are(one.here)} here already`,
    }));

  const hereWords = hereAll > 0 ? ` ${are(hereAll)} here already.` : '';
  let summary = `${things(adds)} can be added.${hereWords}`;
  if (adds === 0 && pins.length > 0) {
    summary = `${count(pins.length, 'pin')} can be added.${hereWords}`;
  } else if (adds === 0 && cannot.length > 0) {
    summary = `Nothing here can be added.${hereWords}`;
  } else if (adds === 0) {
    summary =
      hereAll > 0 || plan.hasPins
        ? 'Everything in this backup is here already.'
        : 'There is nothing in this backup.';
  }
  let button = null;
  if (adds > 0) button = `Add ${things(adds)}`;
  else if (pins.length > 0) button = `Add ${count(pins.length, 'pin')}`;
  return { summary, button, cannot, here, can };
}
