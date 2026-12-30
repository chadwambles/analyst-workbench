import { TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { convert } from './convert.js';
import styles from './FormulaConverter.module.css';
import { sheet } from './logic.js';

// The names of a program are code.
const inCode = (words) =>
  words.split('`').map((piece, index) =>
    index % 2 === 1 ? (
      <code key={index} className={styles.ref}>
        {piece}
      </code>
    ) : (
      piece
    ),
  );

// R12. These are no mistakes, so nothing here warns, and nothing folds away: somebody who
// writes "I have looked at these" has to have seen them all.
export default function Differs({ item, rested, change }) {
  const { differs } = convert(rested);
  if (differs.length === 0)
    return (
      <ResultBox heading="What differs" place="differs">
        <p className={styles.quiet}>
          The tool knows no difference for this formula. Still try it on a few
          rows.
        </p>
      </ResultBox>
    );
  return (
    <ResultBox heading="What differs" place="differs">
      <ul
        className={`${styles.differs} ${isFilled(item.keep) ? styles.looked : ''}`}
      >
        {differs.map(({ id, name, words, example }) => (
          <li key={id}>
            <p>
              <strong>{name}.</strong> {inCode(words)}.
            </p>
            {example && <p className={styles.example}>{example}</p>}
          </li>
        ))}
      </ul>
      <TextField
        label="I have looked at these"
        fieldId={`${item.id}-keep`}
        value={item.keep}
        prompt="such as: agreed with the team"
        limit={sheet.fields.keep.limit}
        onChange={(keep) => change((one) => ({ ...one, keep }))}
      />
    </ResultBox>
  );
}
