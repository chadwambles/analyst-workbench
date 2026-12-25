// The rules from specs/go-no-go.md. result.js has what the result says.
// src/lib/sheet/ holds, saves, exports and imports the checklists.
import { isFilled } from '../../lib/sheet/work.js';
import { resultLine } from './result.js';

export const STATUS = {
  none: 'Add a condition',
  noText: 'Write every condition',
  noMust: 'Name a must-have',
  noOwner: 'Give every condition an owner',
  noWaiver: 'Say who waived it, and why',
  noEvidence: 'Show the evidence',
  noBack: 'Plan the way back',
  open: 'Not ready',
  unsigned: 'Finish the decision',
  ready: 'Ready to decide',
  decided: 'Decided',
};
const STATES = { open: 'Open', done: 'Done', waived: 'Waived' };

const isMust = ({ kind }) => kind === 'must';

// R8 and R9. What a condition counts as.
export function stateOf({ kind, state, evidence, waivedBy, reason }) {
  if (kind !== 'must') return state;
  if (state === 'done') return isFilled(evidence) ? 'done' : 'open';
  if (state === 'waived')
    return isFilled(waivedBy) && isFilled(reason) ? 'waived' : 'open';
  return 'open';
}

// The first thing that keeps it from being ready, or null: { status, index }.
function firstOpen({ conditions, back, decision }) {
  if (conditions.length === 0) return { status: 'none' };
  const first = (status, test) => {
    const index = conditions.findIndex(test);
    return index === -1 ? null : { status, index };
  };
  const noText = first('noText', ({ text }) => !isFilled(text));
  // R11. A no-go counts also while something is open.
  if (noText || decision === 'no') return noText;
  if (!conditions.some(isMust)) return { status: 'noMust', index: 0 };
  const isOpenAs = (state) => (one) =>
    isMust(one) && one.state === state && stateOf(one) === 'open';
  return (
    first('noOwner', ({ owner }) => !isFilled(owner)) ??
    first('noWaiver', isOpenAs('waived')) ??
    first('noEvidence', isOpenAs('done')) ??
    (isFilled(back) ? null : { status: 'noBack' }) ??
    first('open', isOpenAs('open'))
  );
}

// R10. Whether nothing keeps people from deciding, or from the decision.
export const isOpen = (checklist) => firstOpen(checklist) !== null;

function firstGap(checklist) {
  const open = firstOpen(checklist);
  if (open) return open;
  const { decision, by, day } = checklist;
  if (decision === '' || (isFilled(by) && isFilled(day))) return null;
  return { status: 'unsigned' };
}

// R1.
export const checklistStatus = (checklist) =>
  STATUS[
    firstGap(checklist)?.status ?? (checklist.decision ? 'decided' : 'ready')
  ];

// What is asked about a condition: the part to go to, and the words.
const QUESTIONS = {
  noText: (one, number) => [
    'text',
    `Condition ${number} has no text. What has to be true?`,
  ],
  noMust: () => [
    'kind',
    'Nothing here is a must-have. Which one would stop the launch?',
  ],
  noOwner: (one, number, name) => ['owner', `Who owns ${name}?`],
  noWaiver: ({ waivedBy }, number, name) =>
    isFilled(waivedBy)
      ? ['reason', `Why is it OK to launch without ${name}?`]
      : ['waivedBy', `Who decided to launch without ${name}?`],
  noEvidence: (one, number, name) => [
    'evidence',
    `${name} is marked as done. How do you know?`,
  ],
  open: (one, number, name) => [
    'state',
    `${name} is still open. What's left to do?`,
  ],
};

// R3. What to do next: { message, action, goTo }, or null when nothing is open.
export function nextStep(checklist) {
  const gap = firstGap(checklist);
  if (!gap) return null;
  const { status, index } = gap;
  if (status === 'none') {
    return {
      message: 'What has to be true before you launch?',
      action: 'Add a condition',
      goTo: 'conditions',
    };
  }
  if (status === 'noBack') {
    return {
      message: 'If the launch goes wrong, how will you undo it?',
      action: 'Go to "The way back"',
      goTo: { part: 'back' },
    };
  }
  if (status === 'unsigned') {
    const isNamed = isFilled(checklist.by);
    return {
      message: isNamed ? 'What day was it decided?' : 'Who made the decision?',
      action: 'Go to the decision',
      goTo: { part: isNamed ? 'day' : 'by' },
    };
  }
  const one = checklist.conditions[index];
  const number = index + 1;
  const [part, message] = QUESTIONS[status](
    one,
    number,
    `"${one.text.trim()}"`,
  );
  return {
    message,
    action: `Go to condition ${number}`,
    goTo: { row: one.id, part },
  };
}

// R4.
export function counts({ conditions }) {
  const musts = conditions.filter(isMust);
  const countOf = (state) =>
    musts.filter((one) => stateOf(one) === state).length;
  const open = countOf('open');
  return [
    {
      id: 'all',
      count: conditions.length,
      words: conditions.length === 1 ? 'condition' : 'conditions',
    },
    {
      id: 'open',
      count: open,
      words: open === 1 ? 'must-have open' : 'must-haves open',
    },
    { id: 'waived', count: countOf('waived'), words: 'waived' },
  ];
}

export const sheet = {
  key: 'checklists',
  item: 'checklist',
  items: 'checklists',
  untitled: 'Untitled checklist',
  column: 'checklist',
  example: 'New online store',
  fields: {
    back: { name: 'the way back', limit: 300 },
    trigger: { name: 'when to go back', limit: 200 },
    decision: {
      name: 'go or no-go',
      choices: { go: 'Go', no: 'No-go' },
      also: { 'no go': 'no', 'not decided yet': '' },
    },
    by: { name: 'decided by', limit: 80 },
    day: { name: 'day', limit: 40 },
    why: { name: 'why', limit: 300 },
  },
  tables: {
    conditions: {
      item: 'condition',
      items: 'conditions',
      limit: 100,
      parts: {
        text: { name: 'condition', limit: 200 },
        kind: {
          name: 'kind',
          choices: { must: 'Must-have', nice: 'Nice-to-have' },
          start: 'must',
          also: { 'must have': 'must', 'nice to have': 'nice' },
        },
        state: { name: 'state', choices: STATES, start: 'open' },
        owner: { name: 'owner', limit: 80 },
        evidence: { name: 'evidence', limit: 300 },
        waivedBy: { name: 'waived by', limit: 80 },
        reason: { name: 'reason', limit: 300 },
      },
    },
  },
  worked: {
    fields: { result: resultLine },
    rows: {
      conditions: { 'counts as': (checklist, one) => STATES[stateOf(one)] },
    },
  },
  ready: STATUS.ready,
  alsoReady: [STATUS.decided],
  status: checklistStatus,
};
