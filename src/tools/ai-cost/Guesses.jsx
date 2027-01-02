import { useState } from 'react';
import ChecksTable from '../../components/ChecksTable.jsx';
import { useAfterPress } from '../../lib/useAfterPress.js';
import { changeRow } from '../../lib/sheet/work.js';
import styles from './AiCost.module.css';
import { GUESSES, isAsNew, isCounted, rowOf, WHATS } from './guesses.js';
import { problemOfGuess, sheet } from './logic.js';

const { limit: NUMBER } = sheet.tables.amounts.parts.low;
const { limit: FROM } = sheet.tables.amounts.parts.from;
const HEADING = 'Your guesses';

// R7. each: what one of it is, with the unit that was chosen.
const UNITS = {
  people: 'who use the AI, in a month',
  uses: 'for each person in a month: 30 a day for 20 days is 600',
  in: '{words} for each use: the question and the material',
  out: '{words} for each use, with what the model thinks',
  instructions:
    '{words} that are sent each time, with the descriptions of tools',
  per100: 'for your language and your kind of text',
  cached: 'percent of everything that goes in, in all steps together',
  again: 'percent of the uses that are done once more',
  steps: 'for each use',
  added: '{words}: each next question, or what a tool gives back',
  minutes: "of somebody's time",
};
// The first question goes along with every step, so the next ones are not in it.
const WITH_STEPS = {
  in: '{words}: the first question and the material, which go along with every step',
  out: '{words} for each step, with what the model thinks',
};
const unitOf = ({ pay, several, unit }, what) =>
  (
    (what === 'people' && pay === 'person' && 'who have an account') ||
    (several === 'yes' && WITH_STEPS[what]) ||
    UNITS[what]
  ).replace('{words}', unit);
const SAYS = {
  out: 'Many models think before they answer. You pay for that as what comes out, also when you don\'t see it, and it can be many times longer than the answer. Don\'t know if yours does? Type the length of the answer, and ask the supplier. With the count of a real try, choose "Tokens" under "Counted in".',
  per100:
    'A token is a piece of a word. This is a guess for plain English. Other languages take more, often half as much again, and some many times more. For Chinese, Japanese or Thai, or for code and tables, choose "Tokens" and use the counter of the supplier.',
  cached:
    "The share that the supplier reads from its cache. Don't know? Type 0. Short texts aren't kept, and what is kept is often gone after some minutes. The bill or the usage page shows the real share.",
  again:
    "For when an answer failed, or wasn't good enough. Don't know? Type 0.",
  steps:
    'For a conversation: how many questions one person asks in a row. If a few uses take many more steps, put that in "High".',
};

function Guess({ row: { name, unit } }) {
  return (
    <span className={styles.guess}>
      <span className={styles.name}>{name}</span>
      <span className={styles.unit}>{unit}</span>
    </span>
  );
}
const FIXED = {
  heading: 'Guess',
  name: ({ name }) => name,
  Show: Guess,
  isDone: ({ likely }) => likely.trim() !== '',
  details: ({ low, likely, high }) =>
    Object.entries({ Low: low, Likely: likely, High: high })
      .filter(([, typed]) => typed.trim() !== '')
      .map(([label, typed]) => `${label}: ${typed.trim()}`)
      .join(', ') || 'No number yet',
};
const amount = (part, label) => ({
  part,
  label,
  size: 'amount',
  limit: NUMBER,
});
const TABLE = [
  amount('low', 'Low'),
  amount('likely', 'Likely'),
  amount('high', 'High'),
  {
    part: 'from',
    label: 'Where it comes from',
    prompt: 'such as: a count of last week',
    limit: FROM,
  },
];

// Why a guess that has something in it is left out.
function whyNot(item, what) {
  if (item.pay === '') return "you haven't said how you pay";
  if (item.pay === 'person')
    return what === 'uses'
      ? 'nobody checks the answers'
      : 'you pay for each person';
  return what === 'per100' ? 'you count in tokens' : 'one use has one step';
}
const question = ({ what, problem, reason }) => [
  ...(reason
    ? [
        {
          part: 'reason',
          ask: `This doesn't count now, because ${reason}.`,
          stays: true,
        },
      ]
    : []),
  ...(problem
    ? [{ part: problem.part, ask: problem.words, isWrong: true, waits: true }]
    : []),
  ...(SAYS[what] && !reason
    ? [{ part: 'says', ask: SAYS[what], stays: true, onlyOpen: true }]
    : []),
];

// For each person, "Uses" comes under the minutes that it waits for.
const inOrder = ({ pay }) =>
  pay === 'person'
    ? [
        'people',
        'minutes',
        ...WHATS.filter((what) => !['people', 'minutes'].includes(what)),
      ]
    : WHATS;

export default function Guesses({ item, change }) {
  // A row that somebody is emptying stays until they have left it.
  const [held, setHeld] = useState(null);
  const afterPress = useAfterPress();
  const rowAt = (element) => element?.closest('[data-row]')?.dataset.row;
  const rows = inOrder(item)
    .filter(
      (what) =>
        isCounted(item, what) ||
        !isAsNew(item, what) ||
        rowOf(item, what).id === held,
    )
    .map((what) => {
      const isIn = isCounted(item, what);
      return {
        ...rowOf(item, what),
        name: GUESSES[what].name,
        unit: unitOf(item, what),
        problem: isIn ? problemOfGuess(item, what) : null,
        reason: isIn ? '' : whyNot(item, what),
      };
    });
  return (
    <section
      className={styles.section}
      aria-label={HEADING}
      onFocus={({ target }) => setHeld(rowAt(target) ?? null)}
      onBlur={({ target, relatedTarget }) => {
        if (rowAt(target) === rowAt(relatedTarget)) return;
        // A row that goes moves the page, and a press would miss its button.
        afterPress(() => {
          // In another window, the field here still has the focus.
          if (document.activeElement === target) return;
          setHeld((id) => (id === rowAt(target) ? null : id));
        });
      }}
    >
      <h2 className={styles.heading}>{HEADING}</h2>
      <p className={styles.hint}>
        Empty low or high? Then the likely number counts.
      </p>
      <ChecksTable
        name={HEADING}
        item="guess"
        checks={rows}
        columns={TABLE}
        fixed={FIXED}
        question={question}
        onChange={(id, part, value) =>
          change((own) => changeRow(sheet, own, 'amounts', id, part, value))
        }
      />
    </section>
  );
}
