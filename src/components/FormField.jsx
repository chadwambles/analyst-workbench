import { useId, useRef, useState } from 'react';
import { useAfterPress } from '../lib/useAfterPress.js';
import styles from './FormField.module.css';
import GrowingField from './GrowingField.jsx';

// A label above a field to type in, with a hint and a problem under it.
// hint: a line that is always there. problem: what is wrong with the text, in
// words. It shows once the visitor leaves the field, and is hidden while the
// text changes. onSettle: when the visitor leaves the field.
// name: the name of the field, where the page has the same label more than once.
// The rest goes to GrowingField.
export function TextField({
  label,
  name = label,
  hint,
  problem,
  onSettle,
  ...field
}) {
  const hintId = useId();
  const problemId = useId();
  const boxRef = useRef(null);
  // The problem moves the page below it, and a button there would be missed.
  const afterPress = useAfterPress(boxRef);
  // The text that the visitor last left here.
  const [settled, setSettled] = useState(field.value);
  const shownProblem = settled === field.value ? problem : null;
  return (
    <div
      className={styles.field}
      ref={boxRef}
      onBlur={() =>
        afterPress(() => {
          setSettled(field.value);
          onSettle?.();
        })
      }
    >
      <label className={styles.field}>
        <span className={styles.label}>{label}</span>
        <GrowingField
          label={name}
          describedBy={
            [shownProblem && problemId, hint && hintId]
              .filter(Boolean)
              .join(' ') || undefined
          }
          invalid={Boolean(shownProblem)}
          className={styles.text}
          {...field}
        />
      </label>
      {shownProblem && (
        <p id={problemId} role="alert" className={styles.problem}>
          {shownProblem}
        </p>
      )}
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}

// A label above a dropdown. choices: { [value]: words }. empty: what it says until
// something is chosen. It can go back to that only with canEmpty. Without it, that
// line stays, out of sight. name: as in TextField.
// Safari goes by the place of an option, so if the others moved up, it would take
// the next choice for the last one and not tell the page.
export function ChoiceField({
  label,
  name,
  choices,
  value,
  fieldId,
  empty = 'Choose',
  canEmpty = false,
  hint,
  onChange,
}) {
  const hintId = useId();
  const isGone = Boolean(value) && !canEmpty;
  const id = useId();
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <span className={`${styles.choice} ${value ? '' : styles.empty}`}>
        <span
          className={styles.words}
          aria-hidden="true"
          data-words={choices[value] ?? empty}
        />
        <select
          id={id}
          data-field-id={fieldId}
          className={styles.select}
          aria-label={name}
          value={value}
          aria-describedby={hint ? hintId : undefined}
          onChange={(event) => onChange(event.target.value)}
        >
          {empty !== null && (
            <option value="" disabled={isGone} hidden={isGone}>
              {empty}
            </option>
          )}
          {Object.entries(choices).map(([choice, words]) => (
            <option key={choice} value={choice}>
              {words}
            </option>
          ))}
        </select>
      </span>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
