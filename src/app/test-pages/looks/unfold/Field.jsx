import GrowingField from '../../../../components/GrowingField.jsx';
import styles from './Field.module.css';

// A dropdown that shows its words as the row does while it is closed, so nothing
// moves when the row opens. The words lie under the dropdown, whose own are clear.
// face: other words to show, such as only the number of a score.
function Choice({ fieldId, cell, face, onChange }) {
  const { part, label, value, words, choices, canEmpty } = cell;
  return (
    <span className={styles.choice}>
      <span
        className={`${styles.face} ${value === '' ? styles.empty : ''}`}
        data-words={part}
        data-own={value === '' ? undefined : true}
        aria-hidden="true"
      >
        {face ?? (words || 'Choose')}
      </span>
      <select
        className={styles.select}
        data-field-id={fieldId}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {(canEmpty || value === '') && (
          <option value="" disabled={!canEmpty}>
            Choose
          </option>
        )}
        {choices.map(([one, text]) => (
          <option key={one} value={one}>
            {text}
          </option>
        ))}
      </select>
    </span>
  );
}

// One field, for text or a choice. cell: a cell or a field from useLookWork.
export default function Field({ fieldId, cell, face, onChange }) {
  if (cell.choices) return <Choice {...{ fieldId, cell, face, onChange }} />;
  return (
    <GrowingField
      fieldId={fieldId}
      className={styles.text}
      label={cell.label}
      value={cell.value}
      prompt={cell.prompt}
      limit={cell.limit}
      onChange={onChange}
    />
  );
}

// With its label above it. The field says the label itself.
export function LabeledField({ className = '', ...field }) {
  return (
    <div className={`${styles.labeled} ${className}`}>
      <span className={styles.label} aria-hidden="true">
        {field.cell.label}
      </span>
      <Field {...field} />
    </div>
  );
}
