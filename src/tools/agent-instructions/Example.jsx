import { useId, useState } from 'react';
import FormulaBox from '../../components/FormulaBox.jsx';
import styles from './AgentInstructions.module.css';
import { sheet } from './logic.js';

const { limit } = sheet.fields.example;

// The example keeps its line breaks, so it has a box of its own.
export default function Example({ item, change }) {
  const id = useId();
  const hintId = useId();
  const [isTooLong, setIsTooLong] = useState(false);
  return (
    <section className={styles.example} aria-label="One example">
      <label htmlFor={id} className={styles.hint}>
        One example
      </label>
      <FormulaBox
        isText
        id={id}
        fieldId={`${item.id}-example`}
        value={item.example}
        limit={limit}
        example="optional"
        describedBy={hintId}
        onTooLong={setIsTooLong}
        onChange={(example) => change((own) => ({ ...own, example }))}
      />
      {isTooLong && (
        <p role="alert" className={styles.problem}>
          That&apos;s too long. An example has up to{' '}
          {limit.toLocaleString('en-US')} characters.
        </p>
      )}
      <p id={hintId} className={styles.hint}>
        Read it once more. An agent often follows an example closely.
      </p>
    </section>
  );
}
