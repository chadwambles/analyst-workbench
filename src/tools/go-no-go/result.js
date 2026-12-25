// What the result says. Rules R10 and R11 in specs/go-no-go.md. It says what is
// open, and never what people should do.
import { isFilled } from '../../lib/sheet/work.js';
import { checklistStatus, isOpen, stateOf } from './logic.js';

const DECIDED = { go: 'Decided: go', no: 'Decided: no-go' };

// The first line, or '' without conditions.
export function resultLine(checklist) {
  const { conditions, decision, by, day } = checklist;
  if (conditions.length === 0) return '';
  if (isOpen(checklist)) return 'Not ready';
  if (!decision) return 'Ready to decide';
  const signed = [by, day].filter(isFilled).map((words) => words.trim());
  return [DECIDED[decision], signed.join(', ')].filter(Boolean).join('. ');
}

// Why a must-have counts as open, when its state says something else.
function whyOpen({ state, waivedBy }) {
  if (state === 'done') return ' (no evidence)';
  if (state !== 'waived') return '';
  return isFilled(waivedBy) ? ' (no reason)' : ' (no name)';
}

const LISTS = [
  {
    heading: 'Still open',
    has: (one) => one.kind === 'must' && stateOf(one) === 'open',
    words: (one) => one.text.trim() + whyOpen(one),
  },
  {
    heading: 'Waived must-haves',
    has: (one) => one.kind === 'must' && stateOf(one) === 'waived',
    words: ({ text, waivedBy, reason }) =>
      `${text.trim().replace(/\.$/, '')}. Waived by ${waivedBy.trim()}: ${reason.trim()}`,
  },
  {
    heading: 'Nice-to-haves not done',
    has: (one) => one.kind === 'nice' && stateOf(one) !== 'done',
    words: ({ text }) => text.trim(),
  },
];

// What the page shows: { line, more: [text], back: [text], lists: [{ heading,
// rows: [{ id, number, words }] }] }. more: what goes with the first line.
export function resultOf(checklist) {
  const { conditions, decision, why, back, trigger } = checklist;
  const open = isOpen(checklist);
  const filled = conditions
    .map((one, index) => ({ ...one, number: index + 1 }))
    .filter(({ text }) => isFilled(text));
  const lists = LISTS.map(({ heading, has, words }) => ({
    heading,
    rows: filled
      .filter(has)
      .map((one) => ({ id: one.id, number: one.number, words: words(one) })),
  })).filter(({ rows }) => rows.length > 0);
  const isListed = lists[0]?.heading === LISTS[0].heading;
  return {
    line: resultLine(checklist),
    more: [
      open && !isListed && `To do first: ${checklistStatus(checklist)}`,
      open &&
        decision === 'go' &&
        "The decision is go, but this checklist isn't ready yet.",
      !open && decision && isFilled(why) && `Why: ${why.trim()}`,
    ].filter(Boolean),
    back: [
      isFilled(back) && `The way back: ${back.trim()}`,
      isFilled(trigger) && `When to go back: ${trigger.trim()}`,
    ].filter(Boolean),
    lists,
  };
}

// For "Copy result", or '' without conditions.
export function resultText(checklist) {
  if (checklist.conditions.length === 0) return '';
  const { line, more, back, lists } = resultOf(checklist);
  const parts = [
    [checklist.title, line, ...more],
    back,
    ...lists.map(({ heading, rows }) => [
      `${heading}:`,
      ...rows.map(({ number, words }) => `- ${number}. ${words}`),
    ]),
  ];
  return `${parts
    .filter((lines) => lines.length > 0)
    .map((lines) => lines.join('\n'))
    .join('\n\n')}\n`;
}
