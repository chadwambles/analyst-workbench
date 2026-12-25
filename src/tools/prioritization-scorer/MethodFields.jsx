import { useId } from 'react';
import GrowingField from '../../components/GrowingField.jsx';
import {
  hasTooManyMusts,
  MUST_REASON_LIMIT,
  REACH_UNIT_LIMIT,
} from './logic.js';
import styles from './MethodFields.module.css';
import { METHODS } from './values.js';

function TextField({ label, hint, ...field }) {
  const hintId = useId();
  return (
    <div className={`${styles.field} ${styles.beside}`}>
      <label className={styles.field}>
        <span className={styles.label}>{label}</span>
        <GrowingField
          label={label}
          describedBy={hint && hintId}
          className={styles.text}
          {...field}
        />
      </label>
      {hint && (
        <p id={hintId} className={styles.line}>
          {hint}
        </p>
      )}
    </div>
  );
}

// R3, R4 and R7. How the options are scored, and what is about all of them.
export default function MethodFields({
  ranking,
  onMethod,
  onReachUnit,
  onMustReason,
}) {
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
      {ranking.method === 'rice' && (
        <TextField
          label="Reach counts"
          fieldId={`${ranking.id}-reachUnit`}
          prompt="such as customers per quarter"
          value={ranking.reachUnit}
          limit={REACH_UNIT_LIMIT}
          onChange={onReachUnit}
        />
      )}
      {hasTooManyMusts(ranking) && (
        <TextField
          label="Why more than 60%"
          hint="Musts should leave room to give something up. If yours can't, say why."
          fieldId={`${ranking.id}-mustReason`}
          prompt="such as the law requires all of it"
          value={ranking.mustReason}
          limit={MUST_REASON_LIMIT}
          onChange={onMustReason}
        />
      )}
    </div>
  );
}
