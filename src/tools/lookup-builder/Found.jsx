import { copyFound } from '../../components/copyFound.jsx';
import { TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import Sign from '../../components/Sign.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { foundCopy } from './foundText.js';
import { isBrought } from './formulas.js';
import { askedOf, foundWords, isChecked, sheet } from './logic.js';
import styles from './LookupBuilder.module.css';

const { keep } = sheet.fields;

// R11. Without the rows there are only numbers, because no value is saved.
export default function Found({ item, result, set, copy }) {
  const findings = result
    ? result.findings.filter(({ id }) => id !== 'left')
    : isChecked(item)
      ? foundWords(item)
      : [];
  const isWaiting =
    !isChecked(item) &&
    isFilled(item.find) &&
    isFilled(item.match) &&
    item.columns.some(isBrought) &&
    askedOf(item).every(({ answer }) => answer);
  const isKept = isFilled(item.keep);
  const hasReason = findings.some(({ needsReason }) => needsReason);
  const line =
    result?.good ??
    (isWaiting
      ? 'Not checked yet.'
      : findings.length === 0 && isChecked(item) && !result
        ? 'Nothing was found, the last time you pasted the rows.'
        : null);
  if (findings.length === 0 && !line && !isKept) return null;
  return (
    <ResultBox
      heading="What was found"
      place="found"
      {...copyFound({ id: item.id, found: foundCopy(item, result), copy })}
    >
      {line && <p>{line}</p>}
      {findings.length > 0 && (
        <ul className={`${styles.found} ${isKept ? styles.kept : ''}`}>
          {findings.map(({ id, words, needsReason }) => (
            <li
              key={`${id} ${words}`}
              className={needsReason ? '' : styles.calm}
            >
              <Sign name="found" />
              <span>{words}</span>
            </li>
          ))}
        </ul>
      )}
      {(hasReason || isKept) && (
        <div className={styles.reason} data-fields>
          <TextField
            label="Keep it because"
            fieldId={`${item.id}-keep`}
            prompt="such as: these are gift cards, without a price"
            limit={keep.limit}
            hint={
              findings.filter(({ needsReason }) => needsReason).length > 1
                ? 'One reason closes all of them.'
                : undefined
            }
            value={item.keep}
            onChange={(value) => set('keep', value)}
          />
        </div>
      )}
    </ResultBox>
  );
}
