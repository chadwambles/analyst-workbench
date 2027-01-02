import SheetTool from '../../components/SheetTool.jsx';
import { hasShare } from './findings.js';
import Found from './Found.jsx';
import { canBeKept, counts, nextStep, riskOf, sheet } from './logic.js';
import { OWASP } from './owasp.js';
import { requirementsText } from './requirements.js';
import Requirements from './Requirements.jsx';
import Risks from './Risks.jsx';
import { addPastedTopics } from './sheet.js';
import skill from './SKILL.md?raw';
import { topicOf } from './topics.js';
import { GoThrough, UnderTopics } from './UnderTopics.jsx';

const { parts } = sheet.tables.topics;
const isNo = ({ needed }) => needed === 'no';
const isAsked = (row) => !isNo(row);
// After "No" the reason is what is asked. Words that are there already stay in view.
const isOnlyWhy = (row) => isNo(row) && row.what.trim() === '';

const TOPICS_TABLE = {
  table: 'topics',
  heading: 'What should happen',
  hints: [
    'If a topic doesn\'t matter here, choose "No" and say why. That\'s a good answer.',
  ],
  addWords: 'Add a topic of your own',
  newRow: () => ({ topic: 'own' }),
  addPasted: addPastedTopics,
  pasteHint:
    'One topic on each line. Or the columns from a sheet: topic, is it needed?, what should happen?, how do you measure it?, how is the number tested?, who, why.',
  columns: {
    topic: {
      label: 'Topic',
      size: 'longer',
      // A listed topic is there once. One never becomes one of your own, because there is no
      // way back from that.
      only: (value, row, { topics }) =>
        value !== 'own' && topics.every(({ topic }) => topic !== value),
      instead: {
        when: ({ topic }) => topic === 'own',
        column: {
          part: 'name',
          label: 'Topic',
          prompt: 'such as: in another language',
          limit: parts.name.limit,
        },
      },
    },
    needed: {
      label: 'Is it needed?',
      canEmpty: true,
      size: 'short',
      // Every feature needs somebody who can step in.
      only: (value, { topic }) => value === 'yes' || topic !== 'person',
    },
    what: {
      label: 'What should happen?',
      inShort: true,
      instead: {
        when: isOnlyWhy,
        column: {
          part: 'why',
          label: 'Why',
          prompt: 'such as: only eight people use it',
          limit: parts.why.limit,
        },
      },
    },
    measure: {
      label: 'How do you measure it?',
      prompt: 'such as: a test each month',
      applies: isAsked,
      below: true,
    },
    who: {
      label: 'Who',
      prompt: 'such as: support team',
      applies: isAsked,
      below: true,
    },
    test: {
      label: 'How is the number tested?',
      prompt: 'such as: 200 real questions, judged by two people',
      waits: true,
      applies: ({ topic, needed, what }) =>
        topic === 'good' && needed !== 'no' && hasShare(what),
    },
    why: {
      label: 'Why',
      prompt: 'such as: only eight people use it',
      waits: true,
      applies: (row, item) => isNo(row) || canBeKept(item, row),
      isElsewhere: isOnlyWhy,
    },
  },
  question: (row) => {
    const ask = topicOf(row.topic)?.asks;
    return ask
      ? [
          {
            part: 'what',
            ask,
            stays: true,
            onlyOpen: isNo(row) || row.what.trim() !== '',
          },
        ]
      : [];
  },
};

const NOTHING = { applies: '', what: '' };
const answered = (item) =>
  OWASP.risks.filter(({ code }) => {
    const row = item.risks.find(({ risk }) => risk === code);
    return riskOf(item, { ...NOTHING, ...row, risk: code }).applies !== '';
  }).length;

const VIEW = {
  name: 'AI feature requirements',
  titleLabel: 'Name of the feature',
  csvName: 'ai-features.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What happens when the AI is wrong?',
    text: 'Describe one feature with AI, and go through 13 things that people forget and 10 known risks. You get a list of requirements. These are written rules, not AI. Nothing here is sent anywhere.',
  },
  skill: {
    text: skill,
    task: 'write down what a feature with AI has to do when things go wrong',
    item: 'requirements for a feature with AI',
  },
  nextStep,
  counts,
  parts: {
    does: {
      label: 'What it does',
      prompt: 'such as: answers questions about returns',
    },
    who: { label: 'For whom', prompt: 'such as: customers of the web store' },
    material: {
      label: 'Where its material comes from',
      prompt: 'such as: the returns policy',
    },
    owner: { label: 'Who owns it', prompt: 'such as: head of support' },
  },
  exports: [
    {
      words: 'Copy the requirements',
      text: requirementsText,
      what: 'requirements',
    },
  ],
  layout: [
    {
      heading: 'The feature',
      rows: [['does'], ['who'], ['material'], ['owner']],
    },
    { Show: GoThrough, isShown: ({ topics }) => topics.length === 0 },
    TOPICS_TABLE,
    { Show: UnderTopics },
    {
      Show: Found,
      isShown: ({ topics }) => topics.some(({ what }) => what.trim() !== ''),
    },
    {
      fold: 'Known risks',
      place: 'risks',
      isEmptyAtFirst: true,
      summary: (item) => `${answered(item)} of ${OWASP.risks.length} answered`,
      parts: [{ Show: Risks }],
    },
    { Show: Requirements },
  ],
};

export default function AiRequirements(props) {
  return (
    <SheetTool toolId="ai-requirements" sheet={sheet} view={VIEW} {...props} />
  );
}
