import { useState } from 'react';
import Button from '../../components/Button.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import styles from './ColumnFixer.module.css';
import { asTable, asText } from './copy.js';
import { count } from './words.js';

const SHOW = { iso: '2027-03-04', mdy: '3/4/2027', dmy: '4/3/2027' };
const OTHER_ORDER =
  'A sheet that writes dates in the other order will swap day and month again.';

function lineFor({ values, clean, left }, isOpen) {
  if (left === 0)
    return values === 1
      ? 'The value is clean.'
      : `All ${count(values)} are clean.`;
  const as = left === 1 ? 'is copied as it is' : 'are copied as they are';
  const until = isOpen ? ', until you answer' : '';
  if (clean === 0)
    return isOpen
      ? `Nothing is clean yet. ${values === 1 ? 'The value' : `All ${count(values)}`} ${as}${until}.`
      : `Nothing is clean. ${values === 1 ? 'The value' : `All ${count(values)}`} ${as}.`;
  return `${count(clean)} ${clean === 1 ? 'is' : 'are'} clean. The other ${left === 1 ? 'one' : count(left)} ${as}${until}.`;
}

// What to know at the moment before pasting.
function afterCopy(isDate, left) {
  const first = `Copied. Paste in a column that isn't set to Text, or the ${isDate ? 'dates' : 'numbers'} stay text.`;
  if (left === 0) return [first];
  const goes =
    left === 1
      ? "The one that is left goes along as text, so your sheet doesn't change it."
      : `The ${count(left)} that are left go along as text, so your sheet doesn't change them.`;
  return [
    first,
    `${goes} Excel follows that.`,
    'In another program than Excel: Set the empty column to Text first. Then paste, and change only the clean ones back.',
  ];
}

// R11.
// goPaste opens the place where the values can be pasted again.
export default function Clean(props) {
  const { item, found, question, isPasted, copy, say, goPaste } = props;
  const [show, setShow] = useState('iso');
  const [comma, setComma] = useState(false);
  // What was copied, to say what to do with it until something changes.
  const [copied, setCopied] = useState(null);
  if (!found)
    return (
      <ResultBox heading="The clean values">
        <p className={styles.quiet}>
          {!isPasted
            ? 'Paste a column, and get the clean values here.'
            : item.kind
              ? 'Paste the column again to copy the clean values.'
              : 'They come once you say if these are dates or numbers.'}
        </p>
        {isPasted && item.kind && (
          <div>
            <Button variant="small" onClick={goPaste}>
              Paste them here again
            </Button>
          </div>
        )}
      </ResultBox>
    );
  const { counts, rows } = found;
  const isDate = item.kind === 'date';
  const lines = afterCopy(isDate, counts.left);
  const looks = isDate ? { show } : { comma };
  const now = `${show} ${comma}`;
  const isCopied = copied?.rows === rows && copied.now === now;
  const clean = isDate ? [] : rows.filter(({ becomes }) => becomes);
  const hasDecimals = clean.some(({ becomes }) => becomes.includes('.'));
  const hasPercent = clean.some(({ value }) => value.includes('%'));
  return (
    <ResultBox
      heading="The clean values"
      actions={
        <Button
          variant="quiet"
          onClick={async () => {
            const text = asText(rows, looks);
            const html = asTable(rows, looks);
            if (!(await copy(text, 'column', '', html))) return;
            setCopied({ rows, now });
            say(lines.join(' '));
          }}
        >
          Copy the clean values
        </Button>
      }
    >
      <p>{lineFor(counts, Boolean(question))}</p>
      {isCopied && (
        <div className={styles.lines}>
          {lines.map((words) => (
            <p key={words} className={styles.small}>
              {words}
            </p>
          ))}
        </div>
      )}
      {counts.clean > 0 && isDate && (
        <div className={styles.two}>
          <ChoiceField
            label="Show as"
            fieldId={`${item.id}-show`}
            empty={null}
            choices={SHOW}
            value={show}
            hint={show === 'iso' ? undefined : OTHER_ORDER}
            onChange={setShow}
          />
        </div>
      )}
      {counts.clean > 0 && !isDate && (
        <div>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={comma}
              onChange={({ target }) => setComma(target.checked)}
            />
            <span>My sheet writes 1,5</span>
          </label>
          {hasDecimals && !comma && (
            <p className={styles.small}>
              A sheet with a decimal comma doesn&apos;t read 1234.56 as a
              number, and can read 1.234 as 1234.
            </p>
          )}
          {hasPercent && !found.finds.includes('percent') && (
            <p className={styles.small}>
              12% is copied as {comma ? '0,12' : '0.12'}. Set the cells to
              percent, and the sheet shows 12%.
            </p>
          )}
        </div>
      )}
    </ResultBox>
  );
}
