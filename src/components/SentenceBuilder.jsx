import { useRef } from 'react';
import styles from './SentenceBuilder.module.css';

// segments: plain text, or an editable part:
// { id, label, value, prompt, limit, after }. after is the punctuation that
// stays with the part.
export default function SentenceBuilder({
  label,
  segments,
  onChange,
  autoFocus = false,
}) {
  const groupRef = useRef(null);
  const valueOnFocus = useRef('');
  const firstId = segments.find((segment) => segment.id)?.id;

  function handleKeyDown(event, id) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') onChange(id, valueOnFocus.current);
    if (event.key === 'Enter') {
      event.preventDefault();
      const fields = [...groupRef.current.querySelectorAll('textarea')];
      fields[fields.indexOf(event.target) + 1]?.focus();
    }
  }

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={label}
      className={styles.sentence}
    >
      {segments.map((segment) =>
        typeof segment === 'string' ? (
          segment
        ) : (
          <span key={segment.id} className={styles.unit}>
            <span className={styles.part}>
              {/* Same text behind the field, so the box grows to fit it. */}
              <span className={styles.size} aria-hidden="true">
                {segment.value || segment.prompt}
              </span>
              <textarea
                className={styles.field}
                aria-label={segment.label}
                placeholder={segment.prompt}
                maxLength={segment.limit}
                rows={1}
                autoComplete="off"
                enterKeyHint="next"
                autoFocus={autoFocus && segment.id === firstId}
                value={segment.value}
                onFocus={() => {
                  valueOnFocus.current = segment.value;
                }}
                onChange={(event) =>
                  onChange(
                    segment.id,
                    event.target.value.replace(/\s*[\r\n]+\s*/g, ' '),
                  )
                }
                onKeyDown={(event) => handleKeyDown(event, segment.id)}
              />
            </span>
            {segment.after}
          </span>
        ),
      )}
    </div>
  );
}
