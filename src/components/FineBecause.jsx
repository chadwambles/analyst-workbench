import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from './Button.jsx';
import { TextField } from './FormField.jsx';

const LABEL = "That's fine, because";

// A button that turns into the field for a reason, in the same place. Enter or leaving the
// field keeps it, and Escape puts back what was there. about: which one it is, for who
// can't see that. onStart: when the field opens. onDone: gets whether Enter was pressed.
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
  const field = () => ref.current.querySelector('textarea');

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
  function close(isEnter) {
    if (field()?.value.trim() === '') {
      if (field().value !== '') onChange('');
      setIsOpen(false);
    }
    onDone(isEnter);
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
      onKeyDownCapture={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          close(true);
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
        onSettle={() => {
          if (ref.current && !ref.current.contains(document.activeElement))
            close(false);
        }}
      />
      {ready && value === '' && (
        <Button variant="small" onClick={() => open(ready)}>
          {ready}
        </Button>
      )}
    </div>
  );
}
