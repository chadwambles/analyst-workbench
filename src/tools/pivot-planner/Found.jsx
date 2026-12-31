import { useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { copyFound } from '../../components/copyFound.jsx';
import { TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import Sign from '../../components/Sign.jsx';
import { focusField } from './focus.js';
import { NOTHING_FOUND, wordsWithoutRows } from './found.js';
import { foundIn, sheet } from './logic.js';
import styles from './PivotPlanner.module.css';

const LABEL = "That's fine because";
const NO_ROWS =
  'Most of what this tool looks for can only be seen with the rows. Open them again.';

function Finding({ keep, words, setWhy, countDifferent }) {
  const [isOpen, setIsOpen] = useState(false);
  const { id, why, finding } = keep;
  const isKept = why.trim() !== '';
  const hasField = isOpen || why !== '';
  const canCount = ['ids', 'twice'].includes(finding);
  const name = `${LABEL}, ${words}`;
  return (
    <li className={isKept ? styles.calm : ''}>
      <Sign name="found" />
      <div>
        <p>{words}</p>
        {hasField && (
          <TextField
            label={LABEL}
            name={name}
            fieldId={`${id}-why`}
            prompt="such as: I asked the owner of the file"
            limit={sheet.tables.keeps.parts.why.limit}
            value={why}
            onChange={(value) => setWhy(id, value)}
          />
        )}
        {!isKept && (canCount || !hasField) && (
          <div className={styles.press}>
            {canCount && (
              <Button variant="small" once onClick={() => countDifferent(keep)}>
                Count the different ones
              </Button>
            )}
            {!hasField && (
              <Button
                variant="small"
                aria-label={name}
                onClick={() => {
                  flushSync(() => setIsOpen(true));
                  focusField(id, 'why');
                }}
              >
                {LABEL}
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

// R11. findings: [{ finding, column, words }] with the rows, or null without them.
// copied: { text, line } for "Copy what was found".
export default function Found(props) {
  const { item, findings, copied, copy, setWhy, countDifferent } = props;
  const all = foundIn(item);
  const wordsOf = (keep) =>
    findings?.find(
      ({ finding, column }) =>
        finding === keep.finding && column === keep.column,
    )?.words ?? wordsWithoutRows(keep, item);
  return (
    <ResultBox
      heading="What was found"
      place="found"
      {...copyFound({ id: item.id, found: copied, copy })}
    >
      {all.length > 0 && (
        <ul className={styles.found} data-fields>
          {all.map((keep) => (
            <Finding
              key={keep.id}
              keep={keep}
              words={wordsOf(keep)}
              setWhy={setWhy}
              countDifferent={countDifferent}
            />
          ))}
        </ul>
      )}
      {!findings ? (
        <p className={styles.small}>{NO_ROWS}</p>
      ) : (
        all.length === 0 && <p className={styles.small}>{NOTHING_FOUND}</p>
      )}
    </ResultBox>
  );
}
