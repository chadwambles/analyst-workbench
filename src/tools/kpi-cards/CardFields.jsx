import { ChoiceField, TextField } from '../../components/FormField.jsx';
import shared from '../../components/SheetTool.module.css';
import styles from './CardFields.module.css';
import { LIMITS, numberProblem, shownParts } from './logic.js';
import { CHOICES, KINDS } from './values.js';

const wordsOf = (choices) =>
  Object.fromEntries(
    Object.entries(choices).map(([value, { words }]) => [value, words]),
  );
const CHOICE_WORDS = Object.fromEntries(
  Object.entries(CHOICES).map(([part, choices]) => [part, wordsOf(choices)]),
);

function Group({ heading, children }) {
  return (
    <section className={shared.section} aria-label={heading}>
      <h2 className={shared.heading}>{heading}</h2>
      {children}
    </section>
  );
}

// R3. Everything a visitor fills in besides the title. onChange gets the part and
// its value. onSettle gets the part of a number that the visitor leaves.
export default function CardFields({ card, onChange, onSettle }) {
  const shown = shownParts(card);
  const kind = KINDS[card.kind];

  const text = (part, label, prompt, hint) => (
    <TextField
      label={label}
      hint={hint}
      fieldId={`${card.id}-${part}`}
      prompt={prompt}
      value={card[part]}
      limit={LIMITS[part]}
      onChange={(value) => onChange(part, value)}
    />
  );
  const choice = (part, label) => (
    <ChoiceField
      label={label}
      fieldId={`${card.id}-${part}`}
      choices={CHOICE_WORDS[part]}
      value={card[part]}
      onChange={(value) => onChange(part, value)}
    />
  );
  const number = (part, label, prompt) => (
    <TextField
      label={label}
      hint={card.every && `The number for one ${card.every}`}
      problem={numberProblem(card, part)}
      fieldId={`${card.id}-${part}`}
      prompt={prompt}
      value={card[part]}
      limit={LIMITS[part]}
      onChange={(value) => onChange(part, value)}
      onSettle={() => onSettle(part)}
    />
  );

  return (
    <div className={styles.fields} data-fields>
      <Group heading="How it is worked out">
        <div className={shared.pair}>{choice('kind', 'Kind of measure')}</div>
        {shown.includes('what') && text('what', kind.what, kind.prompt)}
        {shown.includes('outOf') && text('outOf', kind.outOf, kind.outOfPrompt)}
        {shown.includes('unit') && (
          <div className={shared.pair}>
            {text('unit', 'Unit', 'such as orders or minutes')}
          </div>
        )}
        {text(
          'leftOut',
          'What is left out',
          'such as canceled orders',
          'If nothing is left out, write Nothing.',
        )}
      </Group>
      <Group heading="Where it comes from">
        <div className={shared.pair}>
          {text('source', 'Source', 'a system, a report or a survey')}
          {choice('every', 'One number for each')}
        </div>
      </Group>
      <Group heading="Where it stands and where it should go">
        <div className={shared.pair}>
          {choice('better', 'Which way is better')}
        </div>
        <div className={shared.pair}>
          {number('baseline', 'Baseline', 'the number today')}
          {text('baselineFrom', 'Baseline from', 'such as March 2027')}
        </div>
        <div className={shared.pair}>
          {number('target', 'Target', 'the number to reach')}
          {text('targetBy', 'Reach it by', 'such as December 2027')}
        </div>
      </Group>
      <Group heading="Who and what else">
        {text(
          'owner',
          'Owner',
          'such as delivery manager',
          'Write a role, not a name.',
        )}
        {text(
          'watch',
          'What could get worse',
          'what suffers if people only chase this number, and how you would notice',
          "If you can't think of anything, ask someone who does the work.",
        )}
      </Group>
    </div>
  );
}
