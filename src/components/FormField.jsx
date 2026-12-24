import { useId, useState } from 'react';
import styles from './FormField.module.css';
import GrowingField from './GrowingField.jsx';

// A label above a field to type in, with a hint and a problem under it.
// hint: a line that is always there. problem: what is wrong with the text, in
// words. It shows once the visitor leaves the field, and is hidden while the
// text changes. onSettle: when the visitor leaves the field.
// The rest goes to GrowingField.
export function TextField({ label, hint, problem, onSettle, ...field }) {
  const hintId = useId();
  const problemId = useId();
  // The text that the visitor last left here.
  const [settled, setSettled] = useState(field.value);
  const shownProblem = settled === field.value ? problem : null;
  return (
    <div
      className={styles.field}
      onBlur={() => {
        setSettled(field.value);
        onSettle?.();
      }}
    >
      <label className={styles.field}>
        <span className={styles.label}>{label}</span>
        <GrowingField
          label={label}
          describedBy={
            [shownProblem && problemId, hint && hintId]
              .filter(Boolean)
              .join(' ') || undefined
          }
          className={styles.text}
          {...field}
        />
      </label>
      {shownProblem && (
        <p id={problemId} className={styles.problem}>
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

// A label above a dropdown. choices: { [value]: words }. It says "Choose" until
// something is chosen, and can't be emptied again.
export function ChoiceField({ label, choices, value, fieldId, onChange }) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <span className={styles.choice}>
        <select
          id={id}
          data-field-id={fieldId}
          className={`${styles.select} ${value ? '' : styles.empty}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {!value && <option value="">Choose</option>}
          {Object.entries(choices).map(([choice, words]) => (
            <option key={choice} value={choice}>
              {words}
            </option>
          ))}
        </select>
      </span>
    </div>
  );
}
