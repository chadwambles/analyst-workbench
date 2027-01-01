import { use, useState } from 'react';
import Button from '../../components/Button.jsx';
import CodeBox from '../../components/CodeBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import styles from './AnswerChecker.module.css';
import { ChangedContext } from './changed.js';
import {
  addClaims,
  checkedCopy,
  copyNote,
  findingsOf,
  sheet,
  whyItCameUp,
  withoutChanged,
} from './logic.js';

const MOST = 30;
const NOTE =
  "These are written rules, not AI. Nothing here is sent anywhere. It doesn't know if a claim is right.";

// R8: what there was no room for.
export function LeftOut({ item }) {
  if (item.claims.length < sheet.tables.claims.limit) return null;
  const { more, moreFrom } = addClaims(item, () => '');
  if (more === 0) return null;
  return (
    <p className={styles.hint}>
      {more === 1
        ? '1 more sentence was left out'
        : `${more.toLocaleString('en-US')} more sentences were left out`}
      , from &quot;{moreFrom}&quot;. An answer holds {sheet.tables.claims.limit}{' '}
      claims.
    </p>
  );
}

// R11: a line for each open finding, which leads to its claim.
export function Found({ item, goTo }) {
  const [showsAll, setShowsAll] = useState(false);
  const open = findingsOf(item).filter(({ isKept }) => !isKept);
  const shown = showsAll ? open : open.slice(0, MOST);
  const hasLink = item.claims.some(({ claim }) =>
    whyItCameUp(claim).includes('link'),
  );
  return (
    <ResultBox heading="What was found" place="found" note={NOTE}>
      {open.length === 0 ? (
        <p>
          These rules found nothing. That doesn&apos;t make the answer right.
        </p>
      ) : (
        <ul className={styles.list} aria-label="What to look at">
          {shown.map(({ row, nr, number, name, part }) => (
            <li key={`${row}-${nr}`}>
              <button
                type="button"
                className={styles.line}
                onClick={() => goTo({ row, part })}
              >
                <span className={styles.claim}>Claim {number}</span>
                <span>{name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open.length > shown.length && (
        <div>
          <Button variant="quiet" onClick={() => setShowsAll(true)}>
            Show the other {open.length - shown.length} findings
          </Button>
        </div>
      )}
      {hasLink && (
        <p className={styles.hint}>
          A link is never opened here. Open it yourself. The address stands in
          the claim.
        </p>
      )}
    </ResultBox>
  );
}

// R13
export function ToCopy({ item: whole, copy }) {
  const item = withoutChanged(whole, use(ChangedContext));
  const { text, line } = checkedCopy(item);
  const note = copyNote(item);
  return (
    <ResultBox
      heading="What you can copy"
      hint={line}
      actions={
        <Button variant="quiet" onClick={() => copy(text, 'check')}>
          Copy what was checked
        </Button>
      }
    >
      <CodeBox
        wraps
        isWords
        heading="The note"
        about={
          'Read it first. Change "we" and the first sentence if they don\'t fit.'
        }
        action="Copy the note"
        text={note}
        onCopy={() => copy(note, 'note')}
      />
    </ResultBox>
  );
}
