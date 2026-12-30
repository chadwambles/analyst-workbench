import { useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { ChoiceField, TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { columnsOf, isBrought } from './formulas.js';
import { askedOf, MOST_BROUGHT, sheet } from './logic.js';
import styles from './LookupBuilder.module.css';
import { suggested } from './match.js';

const { none, program } = sheet.fields;
const SHOWN = 8;
const MOST_SUGGESTED = 3;
const MODES = {
  exact: 'Only an exact match',
  steps: 'Steps, such as tax bands',
};
const QUESTIONS = {
  number: {
    label: 'Is it a number or text in your sheet?',
    choices: { number: 'Number', text: 'Text' },
  },
  date: {
    label: 'Are these real dates in your sheet?',
    choices: { date: 'Real dates', text: 'Text' },
  },
  order: {
    label: 'Which comes first in 3/4/2027?',
    choices: { day: 'Day', month: 'Month' },
  },
};
const FULL = `${MOST_BROUGHT} is the most. Take one off to choose another.`;

// A dropdown of columns. A heading such as "2027" would move to the front of an object
// with names, so the choices go by their place.
function Column({ label, columns, value, fieldId, onChange }) {
  const place = columns.findIndex(({ name }) => name === value);
  return (
    <ChoiceField
      label={label}
      fieldId={fieldId}
      choices={Object.fromEntries(
        columns.map(({ name }, index) => [`c${index}`, name]),
      )}
      value={place === -1 ? '' : `c${place}`}
      onChange={(choice) => onChange(columns[choice.slice(1)].name)}
    />
  );
}

function Bring({ item, choose }) {
  const columns = columnsOf(item, 'second');
  const brought = columns.filter(isBrought);
  const [isAll, setIsAll] = useState(false);
  // One that is chosen never waits behind the button when the lookup opens.
  const [first] = useState(
    () =>
      new Set([
        ...columns.slice(0, SHOWN).map(({ id }) => id),
        ...brought.map(({ id }) => id),
      ]),
  );
  const isShown = ({ id, bring }, index) =>
    isAll || index < SHOWN || first.has(id) || bring === 'yes';
  const shown = columns.filter(isShown);
  const isFull = brought.length >= MOST_BROUGHT;
  const hidden = columns.length - shown.length;
  const change = (id) =>
    choose({
      columns: item.columns.map((column) =>
        column.id === id
          ? { ...column, bring: isBrought(column) ? 'no' : 'yes' }
          : column,
      ),
    });
  return (
    <fieldset className={styles.boxes}>
      <legend className={styles.small}>Bring back</legend>
      {shown.map((column, index) => {
        const isOff = isFull && !isBrought(column);
        return (
          <label
            key={column.id}
            className={`${styles.check} ${isOff ? styles.off : ''}`}
          >
            <input
              type="checkbox"
              data-field-id={index === 0 ? `${item.id}-bring` : undefined}
              data-column={column.id}
              checked={isBrought(column)}
              aria-disabled={isOff || undefined}
              aria-describedby={isFull ? `${item.id}-full` : undefined}
              onChange={() => !isOff && change(column.id)}
            />
            <span>{column.name}</span>
          </label>
        );
      })}
      {hidden > 0 && (
        <Button
          variant="small"
          onClick={(event) => {
            const box = event.currentTarget.closest('fieldset');
            const next = columns.find((column) => !shown.includes(column));
            flushSync(() => setIsAll(true));
            box.querySelector(`[data-column="${CSS.escape(next.id)}"]`).focus();
          }}
        >
          {hidden === 1
            ? 'Show the other column'
            : `Show the other ${hidden} columns`}
        </Button>
      )}
      <p id={`${item.id}-full`} aria-live="polite" className={styles.full}>
        {isFull && columns.length > MOST_BROUGHT ? FULL : ''}
      </p>
    </fieldset>
  );
}

const short = (name) => (name.length > 40 ? `${name.slice(0, 40)}...` : name);
// R8 and R9.
export default function Matching({
  item,
  set,
  choose,
  result,
  startsOpen,
  onSuggested,
}) {
  const asked = askedOf(item);
  const both =
    isFilled(item.find) || isFilled(item.match)
      ? []
      : suggested(item).slice(0, MOST_SUGGESTED);
  const half = (table, part, words) => (
    <div className={styles.half} role="group" aria-label={words}>
      <Column
        label={`Match, ${words}`}
        columns={columnsOf(item, table)}
        value={item[part]}
        fieldId={`${item.id}-${part}`}
        onChange={(name) =>
          choose({ [part]: name, [`${part}Kind`]: '', [`${part}Order`]: '' })
        }
      />
      {asked
        .filter((one) => one.table === table)
        .map(({ kind, part: own, answer }) => (
          <ChoiceField
            key={kind}
            {...QUESTIONS[kind]}
            fieldId={`${item.id}-${own}`}
            value={answer}
            onChange={(value) => choose({ [own]: value })}
          />
        ))}
    </div>
  );
  const [about] = asked.filter(({ kind }) => kind !== 'order');
  const names = columnsOf(item, 'second').filter(isBrought);
  const example = item.mode === 'steps' && result?.example;
  return (
    <ResultBox
      heading="What to match"
      startsOpen={startsOpen}
      summary={`${short(item.find)} with ${short(item.match)}, to bring back ${names.map(({ name }) => short(name)).join(', ')}`}
    >
      <div className={styles.tables} data-fields>
        <div className={styles.group}>
          <div className={styles.two}>
            {half('first', 'find', 'in the first table')}
            {half('second', 'match', 'in the second table')}
          </div>
          {about && (
            <p className={styles.small}>
              =ISNUMBER({about.cell}) says TRUE for a{' '}
              {about.kind === 'date' ? 'real date' : 'number'}.
            </p>
          )}
          {both.length > 0 && (
            <div className={styles.suggest}>
              <span className={styles.small}>In both tables:</span>
              {both.map((pair) => (
                <Button
                  key={pair.first}
                  variant="quiet"
                  onClick={() => onSuggested(pair)}
                >
                  Match on {pair.first}
                </Button>
              ))}
            </div>
          )}
        </div>
        <Bring item={item} choose={choose} />
        <div className={styles.two}>
          <ChoiceField
            label="How"
            fieldId={`${item.id}-mode`}
            choices={MODES}
            empty={null}
            value={item.mode}
            hint={
              example
                ? `${example.value} gets the step ${example.step}.`
                : undefined
            }
            onChange={(mode) => choose({ mode })}
          />
          <ChoiceField
            label="For"
            fieldId={`${item.id}-program`}
            choices={program.choices}
            empty={null}
            value={item.program}
            onChange={(value) => choose({ program: value })}
          />
        </div>
        <TextField
          label="When nothing is found, show"
          fieldId={`${item.id}-none`}
          prompt="such as: not found"
          limit={none.limit}
          value={item.none}
          hint={
            isFilled(item.none)
              ? undefined
              : '#N/A shows that something is missing. An empty cell hides it.'
          }
          onChange={(value) => set('none', value)}
        />
      </div>
    </ResultBox>
  );
}
