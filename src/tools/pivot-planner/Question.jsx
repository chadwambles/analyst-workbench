import { useId } from 'react';
import Button from '../../components/Button.jsx';
import { ChoiceField, TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { isOrderOpen, isPeriodOpen, sheet } from './logic.js';
import styles from './PivotPlanner.module.css';
import { valuesIn } from './pivot.js';
import {
  isCount,
  isOverTime,
  KINDS,
  missingIn,
  STEPS,
  usesAmounts,
} from './question.js';
import { inWords, markedWords, partsOf } from './steps.js';
import { examplesFor, orderQuestion, periodQuestion } from './words.js';

const MOST_VALUES = 200;
const SAVED =
  'This one value is saved with the question, and goes along when you copy or export it.';
const MEASURED = {
  sum: 'Total',
  count: 'Count of rows',
  average: 'Average',
  lowest: 'Lowest',
  highest: 'Highest',
};
const OF_SHARE = { sum: MEASURED.sum, count: MEASURED.count };

export const Named = ({ words }) =>
  partsOf(words).map(({ words: own, isNamed }, index) =>
    isNamed ? <strong key={index}>{own}</strong> : own,
  );

function Kinds({ item, table, choose }) {
  const id = useId();
  const examples = examplesFor(item, table);
  const hasDates = item.columns.some(({ kind }) => kind === 'date');
  return (
    <section
      className={styles.ask}
      tabIndex={-1}
      data-field-id={`${item.id}-ask`}
      aria-labelledby={id}
    >
      <h3 id={id}>What do you want to know?</h3>
      <ul className={styles.kinds}>
        {Object.entries(KINDS).map(([kind, words]) => {
          const isOff = kind === 'time' && !hasDates;
          return (
            <li key={kind}>
              <Button
                variant="quiet"
                once
                aria-disabled={isOff || undefined}
                onClick={() => !isOff && choose(kind)}
              >
                {words}
                <span>{examples[kind]}</span>
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// question: { words, answers: [[value, words]] }.
function OneQuestion({ item, question, answer }) {
  const id = useId();
  const { words, answers } = question;
  return (
    <section
      className={styles.ask}
      tabIndex={-1}
      data-field-id={`${item.id}-ask`}
      aria-labelledby={id}
    >
      <h3 id={id}>{words}</h3>
      <p className={styles.small}>Nothing in the column proves it.</p>
      <div>
        {answers.map(([value, own]) => (
          <Button
            key={value}
            variant="quiet"
            once
            onClick={() => answer(value)}
          >
            {own}
          </Button>
        ))}
      </div>
    </section>
  );
}

// A dropdown goes by place, or a column called "2027" would move to the front.
const placesOf = (names) =>
  Object.fromEntries(names.map((name, index) => [`p${index}`, name]));
const placeIn = (names, name) =>
  names.includes(name) ? `p${names.indexOf(name)}` : '';

// R8. set(parts) changes the question.
export default function Question(props) {
  const { item, table, set, choose, startsOpen } = props;
  const { answer, answerPeriod, setDecimals } = props;
  const isMissing = missingIn(item) !== null;
  const isAsked = isOrderOpen(item) || isPeriodOpen(item);
  const said = usesAmounts(item)
    ? item.columns.find(({ name }) => name === item.value)?.decimals
    : '';
  const columnNames = item.columns.map(({ name }) => name);
  const column = (part, label, more) => {
    const names = more?.names ?? columnNames;
    return (
      <ChoiceField
        key={part}
        label={label}
        name={more?.name}
        fieldId={`${item.id}-${part}`}
        empty={more?.empty}
        canEmpty={Boolean(more?.empty)}
        choices={placesOf(names)}
        value={placeIn(names, item[part])}
        onChange={(value) =>
          set({
            [part]: value ? names[Number(value.slice(1))] : '',
            ...(part === 'filter' && { keepOnly: '' }),
            ...(part === 'date' && { order: '' }),
          })
        }
      />
    );
  };
  const pick = (part, label, choices) => (
    <ChoiceField
      key={part}
      label={label}
      fieldId={`${item.id}-${part}`}
      empty={null}
      choices={choices}
      value={choices[item[part]] ? item[part] : Object.keys(choices)[0]}
      onChange={(value) => set({ [part]: value })}
    />
  );
  const gap = (key) => <span key={key} />;
  const amount = isCount(item)
    ? gap('value')
    : column('value', 'of', { name: 'of which column' });
  const across = column('across', 'side by side for', { empty: 'Nothing' });
  const dates = item.columns
    .filter(({ kind, name }) => kind === 'date' || name === item.date)
    .map(({ name }) => name);

  function fields() {
    if (item.kind === 'each')
      return [
        pick('measure', 'Show the', MEASURED),
        amount,
        column('by', 'for each'),
        across,
      ];
    if (item.kind === 'time')
      return [
        pick('measure', 'Show the', MEASURED),
        amount,
        pick('step', 'by', STEPS),
        column('date', 'of', { name: 'of which date', names: dates }),
      ];
    if (item.kind === 'share')
      return [
        pick('measure', 'Show the share of the', OF_SHARE),
        amount,
        column('by', 'for each'),
        gap('across'),
      ];
    return [
      column('value', 'Show how many different'),
      column('by', 'for each'),
    ];
  }
  function value() {
    if (!isFilled(item.filter)) return gap('keepOnly');
    const values =
      table && columnNames.includes(item.filter)
        ? valuesIn(table, item, item.filter, MOST_VALUES)
        : null;
    const about = {
      label: 'is',
      name: 'is which value',
      fieldId: `${item.id}-keepOnly`,
      hint: SAVED,
    };
    if (values === null)
      return (
        <TextField
          key="keepOnly"
          {...about}
          prompt="such as: Paid"
          limit={sheet.fields.keepOnly.limit}
          value={item.keepOnly}
          onChange={(keepOnly) => set({ keepOnly })}
        />
      );
    // One from other rows, or typed, stays in view.
    const all =
      !isFilled(item.keepOnly) || values.includes(item.keepOnly)
        ? values
        : [item.keepOnly, ...values];
    return (
      <ChoiceField
        key="keepOnly"
        {...about}
        choices={placesOf(all)}
        value={placeIn(all, item.keepOnly)}
        onChange={(own) => set({ keepOnly: all[Number(own.slice(1))] })}
      />
    );
  }
  const others = [
    // On a line of its own, because the name of the column can be long.
    ...(['period', 'comma'].includes(said)
      ? [
          <ChoiceField
            key="decimals"
            label={`The period in ${item.value} is for`}
            fieldId={`${item.id}-decimals`}
            empty={null}
            choices={{ comma: 'Thousands', period: 'Decimals' }}
            value={said}
            onChange={setDecimals}
          />,
          gap('decimals-gap'),
        ]
      : []),
    ...(isOverTime(item)
      ? [
          across,
          isFilled(item.order) && item.step !== 'year'
            ? pick('order', 'What comes first', {
                mdy: 'The month',
                dmy: 'The day',
              })
            : gap('order'),
        ]
      : []),
    column('filter', 'only where', { empty: 'All rows' }),
    value(),
  ];

  const isDone = Boolean(item.kind) && !isMissing;
  return (
    <ResultBox
      heading="Your question"
      startsOpen={startsOpen}
      summary={isDone ? inWords(item) : undefined}
    >
      {item.columns.length === 0 ? (
        <p className={styles.quiet}>
          Once your rows are here: how much for each, how it changes over time,
          which share, or how many different ones.
        </p>
      ) : !item.kind ? (
        <Kinds item={item} table={table} choose={choose} />
      ) : (
        <div className={styles.tables} data-fields>
          <ChoiceField
            label="What do you want to know?"
            fieldId={`${item.id}-kind`}
            empty={null}
            choices={KINDS}
            value={item.kind}
            onChange={(kind) => set({ kind })}
          />
          <div className={styles.two}>
            {fields()}
            {!isAsked && others}
          </div>
          {isAsked && (
            <>
              {isOrderOpen(item) ? (
                <OneQuestion
                  key="order"
                  item={item}
                  question={orderQuestion(item, table)}
                  answer={answer}
                />
              ) : (
                <OneQuestion
                  key="period"
                  item={item}
                  question={periodQuestion(item, table)}
                  answer={answerPeriod}
                />
              )}
              <div className={styles.two}>{others}</div>
            </>
          )}
          {isDone && (
            <div>
              <p className={styles.small}>In words</p>
              <p className={styles.read}>
                <Named words={markedWords(item)} />
              </p>
            </div>
          )}
        </div>
      )}
    </ResultBox>
  );
}
