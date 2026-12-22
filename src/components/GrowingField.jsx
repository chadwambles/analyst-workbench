import { useRef } from 'react';
import styles from './GrowingField.module.css';

// A text field that grows to fit its text. Enter goes to the next field inside
// the nearest element marked data-fields. Escape puts back what was there.
// fieldId lets a tool find the field to put the cursor in it.
export default function GrowingField({
  fieldId,
  label,
  value,
  prompt,
  limit,
  onChange,
  autoFocus,
  className,
}) {
  const valueOnFocus = useRef(value);

  function handleKeyDown(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') onChange(valueOnFocus.current);
    if (event.key === 'Enter') {
      event.preventDefault();
      const group = event.target.closest('[data-fields]');
      const fields = [...group.querySelectorAll('textarea')];
      fields[fields.indexOf(event.target) + 1]?.focus();
    }
  }

  return (
    <span className={`${styles.box} ${className}`}>
      {/* Same text behind the field, so the box grows to fit it. */}
      <span className={styles.size} aria-hidden="true">
        {value || prompt}
      </span>
      <textarea
        className={styles.field}
        data-field-id={fieldId}
        aria-label={label}
        placeholder={prompt}
        maxLength={limit}
        rows={1}
        autoComplete="off"
        enterKeyHint="next"
        autoFocus={autoFocus}
        value={value}
        onFocus={() => {
          valueOnFocus.current = value;
        }}
        onChange={(event) =>
          onChange(event.target.value.replace(/\s*[\r\n]+\s*/g, ' '))
        }
        onKeyDown={handleKeyDown}
      />
    </span>
  );
}
