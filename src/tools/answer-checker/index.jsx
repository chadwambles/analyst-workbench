import { useState } from 'react';
import SheetTool from '../../components/SheetTool.jsx';
import Answer from './Answer.jsx';
import { Found, LeftOut, ToCopy } from './Found.jsx';
import { importAsks, linesFor } from './lines.js';
import {
  counts,
  findingsOf,
  joinWithNext,
  needsDone,
  nextStep,
  settleClaim,
  sheet,
} from './logic.js';
import skill from './SKILL.md?raw';
import { hasQuote } from './split.js';

const hasClaims = ({ claims }) => claims.length > 0;
const characters = ({ text }) =>
  `${text.length.toLocaleString('en-US')} ${text.length === 1 ? 'character' : 'characters'}`;

const COLUMNS = {
  claim: {
    label: 'Claim',
    prompt: 'such as The first version came out in 2014',
    isPrivate: true,
  },
  matters: { label: "If it's wrong", isShort: true },
  how: { label: 'How you checked it', canEmpty: true },
  where: {
    label: 'Where you found it',
    prompt: 'such as page 12',
    narrow: true,
    isPrivate: true,
  },
  result: { label: 'Result', size: 'short', canEmpty: true },
  quote: {
    label: 'I compared it word for word',
    empty: 'Not yet',
    canEmpty: true,
    isQuiet: true,
    waits: true,
    applies: ({ claim }) => hasQuote(claim),
  },
  done: {
    label: 'What did you do with it?',
    canEmpty: true,
    waits: true,
    applies: needsDone,
  },
  keep: {
    label: "Why it's fine",
    prompt: 'such as the source rounds its numbers',
    waits: true,
    isPrivate: true,
    applies: (claim, item) =>
      (claim.done === 'left' && needsDone(claim)) ||
      findingsOf(item).some(
        ({ row, nr }) =>
          row === claim.id && !(nr === 2 && claim.matters === 'harm'),
      ),
  },
};

const VIEW = {
  name: 'AI answer checker',
  titleLabel: 'Name of the answer',
  csvName: 'answers.csv',
  pasteHint:
    'Import is for answers you saved from this tool. To check one answer, make a new one and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  importAsks,
  empty: {
    heading: 'What did you check in this answer?',
    text: 'Paste what an AI wrote, and see which sentences can be checked. You check them, and the tool keeps track of what you did. These are written rules, not AI. Nothing here is sent anywhere.',
  },
  skill: {
    text: skill,
    task: 'check what an AI wrote, claim by claim',
    item: 'a check of an answer',
  },
  nextStep,
};

export default function AnswerChecker(props) {
  // The claims whose words changed, as they were before that: { [id]: claim }. Only until a
  // refresh. What was said about the old words is gone from the work itself.
  const [before, setBefore] = useState({});
  const forget = (id) => setBefore((all) => ({ ...all, [id]: undefined }));
  const claims = {
    table: 'claims',
    heading: 'The claims',
    hints: [
      "These are sentences with something to check. A sentence that isn't here can be wrong too.",
      'Advice on health, law or safety often has no number or name. Add it yourself.',
      'If you checked a claim in two ways, choose the stronger one under "How you checked it".',
    ],
    pasteHint: 'One claim on each line.',
    columns: COLUMNS,
    question: (claim, item) => linesFor(claim, item, before[claim.id]),
    onChanged(item, id, part, value) {
      const row = item.claims.find((one) => one.id === id);
      if (part === 'claim') {
        if (!before[id]) setBefore((all) => ({ ...all, [id]: row }));
        else if (before[id].claim === value) forget(id);
      } else if (row.claim !== before[id]?.claim) {
        // Anything else that they say is about the new words.
        if (['result', 'how', 'keep', 'quote'].includes(part)) forget(id);
      }
    },
    settle(after, item, id, part) {
      if (part !== 'claim') return after;
      const was = before[id] ?? item.claims.find((one) => one.id === id);
      return {
        ...after,
        claims: after.claims.map((row) =>
          row.id === id ? settleClaim(row, was) : row,
        ),
      };
    },
    onAct: forget,
    rowActions: [
      {
        words: 'Join with the next',
        isShown: (_, index, { claims: all }) => index < all.length - 1,
        run(own, id) {
          const { item, says, problem } = joinWithNext(own, id);
          return {
            item,
            problem,
            message: says ? `Joined. ${says}` : 'Joined.',
            goTo: { row: id },
          };
        },
      },
    ],
  };
  const view = {
    ...VIEW,
    counts,
    layout: [
      {
        fold: 'The answer',
        place: 'answer',
        startsAgain: hasClaims,
        startsOpen: (item) => !hasClaims(item),
        summary: characters,
        parts: [{ Show: Answer }],
      },
      claims,
      { Show: LeftOut },
      { Show: Found, isShown: hasClaims },
      { Show: ToCopy, isShown: hasClaims },
    ],
  };
  return (
    <SheetTool toolId="answer-checker" sheet={sheet} view={view} {...props} />
  );
}
