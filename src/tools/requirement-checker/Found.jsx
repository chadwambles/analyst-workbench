import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { findingsOf, lineOf, markedPieces } from './findings.js';
import styles from './Found.module.css';

// What was found in each requirement, with its words marked. Rule R13 in
// specs/requirement-checker.md. It never suggests other words.
export default function Found({ item }) {
  const { requirements } = item;
  if (!requirements.some(({ text }) => isFilled(text))) return null;
  const found = requirements
    .map((one, index) => ({
      ...one,
      number: index + 1,
      findings: findingsOf(one.text),
    }))
    .filter(({ findings }) => findings.length > 0);
  return (
    <ResultBox
      heading="What was found"
      note="This is a list of words and rules, not AI. It can miss things, and it can be wrong. When it is, say why the requirement can stay."
    >
      {found.length === 0 ? (
        <p>
          Nothing was found. Ask the person who has to test it how they would do
          that.
        </p>
      ) : (
        <ul
          className={styles.list}
          aria-label="Requirements with something found"
        >
          {found.map(({ id, number, ref, text, keep, findings }) => (
            <li key={id} className={styles.requirement}>
              <span className={styles.number}>{number}</span>
              <div className={styles.about}>
                {isFilled(ref) && <p className={styles.reference}>{ref}</p>}
                <p>
                  {markedPieces(text).map((piece, index) =>
                    piece.isFound ? (
                      <mark key={index} className={styles.mark}>
                        {piece.text}
                      </mark>
                    ) : (
                      piece.text
                    ),
                  )}
                </p>
                {findings.map((finding, index) => (
                  <p
                    key={index}
                    className={isFilled(keep) ? styles.closed : styles.open}
                  >
                    {lineOf(finding)}
                  </p>
                ))}
                {isFilled(keep) && <p>Stays: {keep.trim()}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </ResultBox>
  );
}
