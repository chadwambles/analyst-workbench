// The rules from specs/risk-log.md. findings.js has the ones about words.
// src/lib/sheet/ holds, saves, exports and imports the logs.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { findingOf, foundWords } from './findings.js';

export const STATUS = {
  none: 'Add a risk',
  noEvent: 'Say what could happen',
  happened: 'Take out the issue',
  noCause: 'Name the cause',
  noEffect: 'Say what it would lead to',
  vague: 'Be more specific',
  unrated: 'Rate every risk',
  noNext: 'Plan the next step',
  noTrigger: 'Name the sign to watch for',
  noOwner: 'Give every risk an owner',
  twice: 'Remove the duplicate',
  ready: 'Ready',
};
const LEVELS = { low: 'Low', medium: 'Medium', high: 'High' };
const ALSO = { med: 'medium' };
const RANK = { low: 0, medium: 1, high: 2 };

const rankOf = ({ chance, impact }) => RANK[chance] + RANK[impact];

// R8. By the two ranks added up: 3 is high with medium.
export function levelOf({ chance, impact }) {
  if (!chance || !impact) return '';
  const both = rankOf({ chance, impact });
  if (both >= 3) return LEVELS.high;
  return both === 2 ? LEVELS.medium : LEVELS.low;
}

const isOpen = (kind) => (risk) =>
  !isFilled(risk.keep) && findingOf(risk.event)?.kind === kind;
const isEmpty = (part) => (risk) => !isFilled(risk[part]);

// R1 and R3. What can be missing in a risk, the most important first: the
// status, when it is so, what is asked and the part it is about.
const GAPS = [
  {
    status: STATUS.noEvent,
    test: isEmpty('event'),
    ask: (number) =>
      `Risk ${number} doesn't say what could happen. What are you afraid of?`,
    part: 'event',
  },
  {
    status: STATUS.happened,
    test: isOpen('happened'),
    ask: (number, { event }) =>
      `Risk ${number} says "${findingOf(event).word}". If it has happened, it's an issue. Take it out of this log and give it to someone who can work on it now.`,
    part: 'event',
  },
  {
    status: STATUS.noCause,
    test: isEmpty('cause'),
    ask: (number) => `Why could risk ${number} happen?`,
    part: 'cause',
  },
  {
    status: STATUS.noEffect,
    test: isEmpty('effect'),
    ask: (number) => `If risk ${number} happens, what would it lead to?`,
    part: 'effect',
  },
  {
    status: STATUS.vague,
    test: isOpen('vague'),
    ask: (number, { event }) =>
      `Risk ${number} says "${findingOf(event).word}". What exactly would go wrong?`,
    part: 'event',
  },
  {
    status: STATUS.unrated,
    test: (risk) => levelOf(risk) === '',
    ask: (number, { chance }) =>
      chance
        ? `How bad would risk ${number} be?`
        : `How likely is risk ${number}?`,
    part: ({ chance }) => (chance ? 'impact' : 'chance'),
  },
  {
    status: STATUS.noNext,
    test: (risk) => levelOf(risk) === LEVELS.high && !isFilled(risk.next),
    ask: (number) =>
      `Risk ${number} is high. What will you do about it, and when?`,
    part: 'next',
  },
  {
    status: STATUS.noTrigger,
    test: isEmpty('trigger'),
    ask: (number) => `How will you see risk ${number} coming?`,
    part: 'trigger',
  },
  {
    status: STATUS.noOwner,
    test: isEmpty('owner'),
    ask: (number) => `Who keeps an eye on risk ${number}?`,
    part: 'owner',
  },
];

// The place of the first risk with the same event.
const firstPlace = (risks, { event }) =>
  risks.findIndex((one) => isSameText(one.event, event));
const isTwin = (risk, index, risks) =>
  !isFilled(risk.keep) && firstPlace(risks, risk) < index;

// The most important thing that is missing, or null.
function firstGap({ risks }) {
  if (risks.length === 0) return { status: STATUS.none };
  for (const gap of GAPS) {
    const index = risks.findIndex(gap.test);
    if (index !== -1) return { ...gap, index };
  }
  const index = risks.findIndex(isTwin);
  return index === -1
    ? null
    : { status: STATUS.twice, index, first: firstPlace(risks, risks[index]) };
}

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(log) {
  const gap = firstGap(log);
  if (!gap) return null;
  const { index, first, ask, part } = gap;
  if (index === undefined) {
    return {
      message: 'What could go wrong?',
      action: 'Add a risk',
      goTo: 'risks',
    };
  }
  const risk = log.risks[index];
  const number = index + 1;
  const goTo = (name) => ({ row: risk.id, part: name });
  if (first !== undefined) {
    return {
      message: `Risks ${first + 1} and ${number} say the same thing. Which one stays?`,
      action: `Go to risk ${number}`,
      goTo: goTo('event'),
    };
  }
  return {
    message: ask(number, risk),
    action: `Go to risk ${number}`,
    goTo: goTo(typeof part === 'function' ? part(risk) : part),
  };
}

// R4.
export function counts({ risks }) {
  const countOf = (test) => risks.filter(test).length;
  return [
    {
      id: 'all',
      count: risks.length,
      words: risks.length === 1 ? 'risk' : 'risks',
    },
    {
      id: 'high',
      count: countOf((risk) => levelOf(risk) === LEVELS.high),
      words: 'high',
    },
    {
      id: 'toChange',
      count: countOf(
        (risk, index) =>
          GAPS.some(({ test }) => test(risk)) || isTwin(risk, index, risks),
      ),
      words: 'to change',
    },
  ];
}

const byLevel = [LEVELS.high, LEVELS.medium, LEVELS.low];

// R13. The risks with both, the highest first: [{ number, risk, level }].
export const rankedRisks = ({ risks }) =>
  risks
    .map((risk, index) => ({ number: index + 1, risk, level: levelOf(risk) }))
    .filter(({ level }) => level !== '')
    .sort(
      (a, b) =>
        byLevel.indexOf(a.level) - byLevel.indexOf(b.level) ||
        rankOf(b.risk) - rankOf(a.risk) ||
        RANK[b.risk.impact] - RANK[a.risk.impact],
    );

export const sheet = {
  key: 'logs',
  item: 'log',
  items: 'logs',
  untitled: 'Untitled log',
  column: 'log',
  example: 'Move to the new invoice system',
  fields: {},
  tables: {
    risks: {
      item: 'risk',
      items: 'risks',
      limit: 100,
      parts: {
        cause: { name: 'because', limit: 200 },
        event: { name: 'this could happen', limit: 200 },
        effect: { name: 'and then', limit: 200 },
        chance: { name: 'chance', choices: LEVELS, also: ALSO },
        impact: { name: 'impact', choices: LEVELS, also: ALSO },
        trigger: { name: 'sign to watch for', limit: 200 },
        owner: { name: 'owner', limit: 80 },
        next: { name: 'next step', limit: 200 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: {
    rows: {
      risks: {
        level: (log, risk) => levelOf(risk),
        found: (log, { event }) => foundWords(event),
      },
    },
  },
  ready: STATUS.ready,
  status: (log) => firstGap(log)?.status ?? STATUS.ready,
};
