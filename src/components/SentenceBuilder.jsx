import GrowingField from './GrowingField.jsx';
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
  const firstId = segments.find((segment) => segment.id)?.id;

  return (
    <div
      role="group"
      aria-label={label}
      className={styles.sentence}
      data-fields
    >
      {segments.map((segment) =>
        typeof segment === 'string' ? (
          segment
        ) : (
          <span key={segment.id} className={styles.unit}>
            <GrowingField
              fieldId={segment.id}
              className={styles.part}
              label={segment.label}
              value={segment.value}
              prompt={segment.prompt}
              limit={segment.limit}
              autoFocus={autoFocus && segment.id === firstId}
              onChange={(text) => onChange(segment.id, text)}
            />
            {segment.after}
          </span>
        ),
      )}
    </div>
  );
}
