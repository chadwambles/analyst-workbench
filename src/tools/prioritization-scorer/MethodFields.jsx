import { useId } from 'react';
import styles from './MethodFields.module.css';
import { METHODS } from './values.js';

// R3. How the options are scored.
export default function MethodFields({ ranking, onMethod }) {
  const methodId = useId();
  const lineId = useId();
  return (
    <div className={styles.fields} data-fields>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={methodId}>
          Method
        </label>
        <span className={styles.choice}>
          <select
            id={methodId}
            aria-describedby={lineId}
            className={styles.select}
            value={ranking.method}
            onChange={(event) => onMethod(event.target.value)}
          >
            {Object.entries(METHODS).map(([method, { words }]) => (
              <option key={method} value={method}>
                {words}
              </option>
            ))}
          </select>
        </span>
      </div>
      <p id={lineId} className={styles.line}>
        {METHODS[ranking.method].line}
      </p>
    </div>
  );
}
