import Button from '../../components/Button.jsx';
import styles from './OldResults.module.css';

// R3. Asks what to do with a result that is about an earlier belief.
// people: [{ id, label }]. onClear and onKeep get the id.
export default function OldResults({ people, onClear, onKeep }) {
  return (
    <div className={styles.list} aria-live="polite">
      {people.map(({ id, label }) => (
        <div
          key={id}
          className={styles.box}
          data-on-ground
          role="group"
          aria-label={`The result for ${label}`}
        >
          <p>The result for {label} is about what you believed before.</p>
          <div className={styles.buttons}>
            <Button variant="quiet" onClick={() => onClear(id)}>
              Clear the result
            </Button>
            <Button variant="quiet" onClick={() => onKeep(id)}>
              Keep the result
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
