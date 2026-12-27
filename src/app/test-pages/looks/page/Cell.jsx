import GrowingField from '../../../../components/GrowingField.jsx';
import styles from './Cell.module.css';

// A dropdown that grows with the words in it, as a text field does.
function Choice({ id, label, value, choices, canEmpty, emptyWords, onChange }) {
  const isEmpty = value === '';
  const words = choices.find(([one]) => one === value)?.[1] ?? emptyWords;
  return (
    <span
      className={`${styles.field} ${styles.choice} ${isEmpty ? styles.empty : ''}`}
    >
      <span className={styles.size} aria-hidden="true">
        {words}
      </span>
      <select
        className={styles.select}
        data-field-id={id}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {/* Safari misses a choice when the others move up, so it only hides. */}
        <option value="" disabled={!canEmpty && !isEmpty} hidden={!canEmpty}>
          {emptyWords}
        </option>
        {choices.map(([one, text]) => (
          <option key={one} value={one}>
            {text}
          </option>
        ))}
      </select>
    </span>
  );
}

// One thing to fill in, as text or as a dropdown. owner: the id of the row or item.
// cell: from useLookWork. label: the whole name of it, for a screen reader.
export default function Cell({
  owner,
  cell,
  label,
  emptyWords = 'Choose',
  describedBy,
  onChange,
}) {
  const { part, value, prompt, limit, choices, canEmpty } = cell;
  const id = `${owner}-${part}`;
  const change = (now) => onChange(part, now);
  if (choices) {
    return (
      <Choice
        {...{ id, label, value, choices, canEmpty, emptyWords }}
        onChange={change}
      />
    );
  }
  return (
    <GrowingField
      fieldId={id}
      className={`${styles.field} ${value === '' ? styles.empty : ''}`}
      label={label}
      describedBy={describedBy}
      value={value}
      prompt={prompt}
      limit={limit}
      onChange={change}
    />
  );
}

// The title, which looks like one and is a field too.
export function TitleCell(props) {
  return (
    <GrowingField {...props} className={`${styles.field} ${styles.title}`} />
  );
}

// A cell with its name in front of it. A press on the name goes to the field.
export function Named({ name, isAbove = false, className = '', children }) {
  return (
    <label
      className={`${styles.named} ${isAbove ? styles.above : ''} ${className}`}
    >
      <span className={styles.name}>{name}</span>
      {children}
    </label>
  );
}
