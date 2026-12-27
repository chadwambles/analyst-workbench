import GrowingField from '../../../../components/GrowingField.jsx';
import styles from './Field.module.css';

// One field of the panel. owner: the id of the row or item it belongs to.
// name: the words above it, when the label is longer than what shows. empty: what a
// dropdown says while nothing is chosen.
export default function Field({
  owner,
  field,
  name,
  empty = 'Choose',
  span,
  onChange,
  children,
}) {
  const { part, label, prompt, limit, value, choices, canEmpty } = field;
  const fieldId = `${owner}-${part}`;
  const noteId = children ? `${fieldId}-note` : undefined;
  return (
    <div className={`${styles.field} ${span ? styles[span] : ''}`}>
      <label className={styles.pair}>
        <span className={styles.label}>{name ?? label}</span>
        {choices ? (
          <select
            className={styles.choice}
            data-field-id={fieldId}
            data-empty={value === '' || undefined}
            aria-label={label}
            aria-describedby={noteId}
            value={value}
            onChange={(event) => onChange(part, event.target.value)}
          >
            {/* What can't be emptied has no empty choice to go back to. */}
            {(canEmpty || value === '') && <option value="">{empty}</option>}
            {choices.map(([one, words]) => (
              <option key={one} value={one}>
                {words}
              </option>
            ))}
          </select>
        ) : (
          <GrowingField
            fieldId={fieldId}
            label={label}
            describedBy={noteId}
            value={value}
            prompt={prompt}
            limit={limit}
            className={styles.text}
            onChange={(text) => onChange(part, text)}
          />
        )}
      </label>
      {children && (
        <div id={noteId} className={styles.note}>
          {children}
        </div>
      )}
    </div>
  );
}
