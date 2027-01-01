import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useAfterPress } from '../lib/useAfterPress.js';
import Button from './Button.jsx';
import { TextField } from './FormField.jsx';

const LABEL = "That's fine, because";

// A button that turns into the field for a reason, in the same place. Enter or leaving the
// field keeps it, and Escape puts back what was there. about: which one it is, for who
// can't see that. onStart: when the field opens. onDone: after Enter, which gives true, or Escape.
// ready: a reason that one press fills in.
export default function FineBecause({
  about,
  fieldId,
  value,
  example,
  limit,
  ready,
  onStart,
  onChange,
  onDone,
}) {
  const [isOpen, setIsOpen] = useState(value !== '');
  const ref = useRef(null);
  const wasAtStart = useRef(value);
  const afterPress = useAfterPress(ref);
  const field = () => ref.current?.querySelector('textarea');

  function open(reason = value) {
    wasAtStart.current = value;
    onStart();
    flushSync(() => {
      setIsOpen(true);
      if (reason !== value) onChange(reason);
    });
    field().focus();
    field().setSelectionRange(reason.length, reason.length);
  }
  function close() {
    if (field()?.value.trim() === '') {
      if (field().value !== '') onChange('');
      setIsOpen(false);
    }
  }
  // relatedTarget is where the focus goes. It isn't there yet.
  function handleBlur({ relatedTarget }) {
    if (ref.current.contains(relatedTarget) || !document.hasFocus()) return;
    afterPress(() => {
      if (!ref.current?.contains(document.activeElement)) close();
    });
  }
  if (!isOpen)
    return (
      <span ref={ref}>
        <Button
          variant="quiet"
          aria-label={`${LABEL}: ${about}`}
          data-press={`fine-${fieldId}`}
          onClick={() => open()}
        >
          {LABEL}
        </Button>
      </span>
    );
  return (
    <div
      ref={ref}
      data-fields
      onBlur={handleBlur}
      onKeyDownCapture={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          close();
          onDone(true);
        }
        if (event.key === 'Escape' && wasAtStart.current.trim() === '') {
          event.stopPropagation();
          onChange('');
          flushSync(() => setIsOpen(false));
          onDone(false);
          ref.current.querySelector('button').focus();
        }
      }}
    >
      <TextField
        fieldId={fieldId}
        label={LABEL}
        name={`${LABEL}: ${about}`}
        prompt={example}
        limit={limit}
        value={value}
        onChange={onChange}
      />
      {ready && value === '' && (
        <Button variant="small" onClick={() => open(ready)}>
          {ready}
        </Button>
      )}
    </div>
  );
}
