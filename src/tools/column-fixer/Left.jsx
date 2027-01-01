import { TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import Sign from '../../components/Sign.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { REASONS } from './clean.js';
import styles from './ColumnFixer.module.css';
import { isMixed, needsValues, sheet } from './logic.js';
import { count, cut } from './words.js';

const SHOWN = 5;
const WHY = {
  [REASONS.id]:
    'It stays text. A sheet drops the zeros in front, and changes every digit after the 15th.',
  [REASONS.old]: "Excel can't keep it as a date.",
};

// [{ name, many, values }]. What only waits for the answer isn't in it.
function groupsIn({ item, found, question }) {
  if (!found)
    return item.reasons
      .filter(
        ({ reason }) =>
          !((question || needsValues(item)) && reason === REASONS.unclear),
      )
      .map((one) => ({ name: one.reason, many: one.count, values: [] }));
  const groups = new Map();
  for (const { line, value, reason } of found.rows) {
    const name = REASONS[reason];
    if (!name || question?.waits.has(line)) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({ line, value });
  }
  return [...groups]
    .toSorted(([, one], [, two]) => two.length - one.length)
    .map(([name, values]) => ({
      name,
      many: count(values.length),
      values,
    }));
}

export default function Left({ item, found, question, set }) {
  const groups = groupsIn({ item, found, question });
  const isKept = isFilled(item.keep);
  const hasBoth = isMixed(item);
  if (groups.length === 0 && !hasBoth && !isKept) return null;
  return (
    <ResultBox heading="Left as they are">
      {groups.length === 0 ? (
        <p>
          {hasBoth
            ? 'Nothing is left, but the column has both orders.'
            : 'Nothing is left.'}
        </p>
      ) : (
        <ul className={styles.groups}>
          {groups.map(({ name, many, values }) => (
            <li key={name} className={isKept ? styles.settled : ''}>
              <Sign name="found" />
              <div>
                <h3>
                  {name} <span>{many}</span>
                </h3>
                {values.length > 0 && (
                  <ul aria-label={name}>
                    {values.slice(0, SHOWN).map(({ line, value }) => (
                      <li key={line}>{cut(value.trim())}</li>
                    ))}
                    {values.length > SHOWN && (
                      <li className={styles.small}>
                        and {count(values.length - SHOWN)} more
                      </li>
                    )}
                  </ul>
                )}
                {WHY[name] && <p className={styles.small}>{WHY[name]}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {((!question && !needsValues(item)) || isKept) && (
        <div className={styles.reason} data-fields>
          <TextField
            label="Leave them because"
            fieldId={`${item.id}-keep`}
            prompt="such as: these orders were cancelled"
            limit={sheet.fields.keep.limit}
            hint={
              groups.length > 1 ? 'One reason closes all of them.' : undefined
            }
            value={item.keep}
            onChange={(value) => set('keep', value)}
          />
        </div>
      )}
    </ResultBox>
  );
}
