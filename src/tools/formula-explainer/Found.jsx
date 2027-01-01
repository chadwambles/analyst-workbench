import { TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { cutText } from '../../lib/cutText.js';
import styles from './FormulaExplainer.module.css';
import { findingsOf, isAsked, setReason, sheet } from './logic.js';

const WHY = "Why that's fine";
const NOTE =
  "These are written rules, not AI. They look for 11 traps and nothing else. They can't see your cells, they can miss something, and they can be wrong.";
const MOST_SHOWN = 200;
const { limit: most, parts } = sheet.tables.keeps;
const { limit } = parts.why;

function Finding({ found, itemId, onChange }) {
  const { id, from, name, called, why, check, reason, isKept } = found;
  return (
    <div className={`${styles.finding} ${isKept ? styles.kept : ''}`}>
      <h3 className={styles.name}>{name}</h3>
      <p>{why}</p>
      <p>{check}</p>
      <div data-fields>
        <TextField
          fieldId={`${itemId}-why-${id}-${from}`}
          label={WHY}
          name={`${WHY}, ${name}, ${called}`}
          prompt="such as: agreed with the team"
          limit={limit}
          value={reason}
          onChange={onChange}
        />
      </div>
    </div>
  );
}

// R13.
export default function Found({ item, change, sayFailed }) {
  const findings = findingsOf(item);
  function handleReason(found, why) {
    if (setReason(item, found, why) === item && why !== '')
      return sayFailed(
        `No more can be added. The limit is ${most} reasons for one formula.`,
      );
    change((own) => setReason(own, found, why));
  }
  // Those on the same part are together.
  const places = Map.groupBy(findings, ({ from, to }) => `${from}-${to}`);
  return (
    <ResultBox heading="What was found" note={NOTE}>
      {findings.length === 0 ? (
        <p>
          {isAsked(item)
            ? 'Nothing was found so far. Answer "Will you copy it to other cells?" too, because a range can move then.'
            : "The tool found none of its 11 traps. That doesn't mean the formula is correct."}
        </p>
      ) : (
        <ul className={styles.list} aria-label="Parts to look at">
          {[...places].map(([place, mine]) => (
            <li key={place} className={styles.about}>
              <code
                className={`${styles.code} ${mine.every(({ isKept }) => isKept) ? styles.kept : ''}`}
              >
                {mine[0].part.length > MOST_SHOWN
                  ? `${cutText(mine[0].part, MOST_SHOWN)}...`
                  : mine[0].part}
              </code>
              {mine.map((found) => (
                <Finding
                  key={found.id}
                  found={found}
                  itemId={item.id}
                  onChange={(why) => handleReason(found, why)}
                />
              ))}
            </li>
          ))}
        </ul>
      )}
    </ResultBox>
  );
}
