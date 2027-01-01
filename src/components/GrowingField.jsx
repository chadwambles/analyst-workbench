import { useEffect, useRef, useState } from 'react';
import styles from './GrowingField.module.css';

// A text field that grows to fit its text. Enter goes to the next field inside
// the nearest element marked data-fields. Escape puts back what was there.
// fieldId lets a tool find the field to put the cursor in it.
// lineBreak: what a pasted line break turns into.
// exact: for a name from another system. The phone's keyboard leaves it alone.
// isPrivate: the browser doesn't check the spelling, because that can send the text away.
// describedBy: the id of a hint for the field.
// invalid: whether something is wrong with the text.
// onLeave: for a field that changes only when the visitor leaves it or presses
// Enter. Use it instead of onChange.
export default function GrowingField({
  fieldId,
  label,
  describedBy,
  value,
  prompt,
  limit,
  onChange,
  onLeave,
  lineBreak = ' ',
  autoFocus,
  exact,
  isPrivate,
  invalid,
  className,
}) {
  const valueOnFocus = useRef(value);
  // With onLeave: what has been typed so far, or null.
  const [draft, setDraft] = useState(null);
  const shown = draft ?? value;
  const change = onLeave ? setDraft : onChange;

  function leave() {
    if (draft === null) return;
    setDraft(null);
    if (draft !== value) onLeave(draft);
  }

  // Turning a phone can take the field away while someone types in it.
  const unsaved = useRef(null);
  useEffect(() => {
    unsaved.current = draft === null || draft === value ? null : draft;
  });
  const last = useRef(onLeave);
  useEffect(() => {
    last.current = onLeave;
  });
  useEffect(
    () => () => {
      if (unsaved.current !== null) last.current(unsaved.current);
    },
    [],
  );

  function handleKeyDown(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') change(valueOnFocus.current);
    if (event.key === 'Enter') {
      event.preventDefault();
      const group = event.target.closest('[data-fields]');
      const fields = [...group.querySelectorAll('textarea')];
      const next = fields[fields.indexOf(event.target) + 1];
      if (next) next.focus();
      else leave();
    }
  }

  return (
    <span className={`${styles.box} ${className}`} data-ring>
      {/* Same text behind the field, so the box grows to fit it. */}
      <span className={styles.size} aria-hidden="true">
        {shown || prompt}
      </span>
      <textarea
        className={styles.field}
        data-field-id={fieldId}
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={invalid ? true : undefined}
        placeholder={prompt}
        maxLength={limit}
        rows={1}
        autoComplete="off"
        autoCapitalize={exact ? 'none' : undefined}
        autoCorrect={exact ? 'off' : undefined}
        spellCheck={exact || isPrivate ? false : undefined}
        enterKeyHint="next"
        autoFocus={autoFocus}
        value={shown}
        onFocus={() => {
          valueOnFocus.current = value;
        }}
        onBlur={leave}
        onChange={(event) =>
          change(event.target.value.replace(/\s*[\r\n]+\s*/g, lineBreak))
        }
        onKeyDown={handleKeyDown}
      />
    </span>
  );
}
