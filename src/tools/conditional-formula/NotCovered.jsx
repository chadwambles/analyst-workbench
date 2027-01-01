import ResultBox from '../../components/ResultBox.jsx';
import Sign from '../../components/Sign.jsx';
import styles from './ConditionalFormula.module.css';
import { twoFit, uncovered, uncoveredCount } from './cover.js';
import { coveredWords } from './notes.js';
import { conditionAt, otherwiseOf } from './parts.js';

const SHOWN = 10;

const listed = (numbers) =>
  numbers.length === 1
    ? `Rule ${numbers[0]} isn't in this yet, because it isn't finished.`
    : `Rules ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)} aren't in this yet, because they aren't finished.`;

// R9 and R10.
export default function NotCovered({ item, done }) {
  const count = uncoveredCount(done);
  const isLeft = count > 0 && !otherwiseOf(done);
  const isDone = done.rules.length === item.rules.length;
  const isIn = new Set(done.rules.map(({ id }) => id));
  const waiting = item.rules.flatMap(({ id }, index) =>
    isIn.has(id) ? [] : [index + 1],
  );
  const [first, ...others] = isLeft ? uncovered(done, SHOWN) : [];
  // A rule for empty cells is above the others on purpose, so it is the last to name.
  const isPlanned = ({ cells, first }) => {
    const own = done.rules.find(({ number }) => number === first);
    return cells.some(
      (cell, at) => cell === null && conditionAt(own, at).op === 'blank',
    );
  };
  const pairs = twoFit(done).toSorted(
    (one, two) => isPlanned(one) - isPlanned(two),
  );
  return (
    <ResultBox heading="Not covered">
      {first ? (
        <>
          <p className={`${styles.found} ${isDone ? '' : styles.plain}`}>
            <Sign name="found" />
            <span>No rule covers {first.words}.</span>
          </p>
          {others.length > 0 && (
            <ul className={styles.gaps}>
              {others.map(({ words }) => (
                <li key={words}>{words[0].toUpperCase() + words.slice(1)}</li>
              ))}
              {count > SHOWN && (
                <li className={styles.small}>
                  and {(count - SHOWN).toLocaleString('en-US')} more
                </li>
              )}
            </ul>
          )}
        </>
      ) : (
        <p>{coveredWords(done)}</p>
      )}
      {!isDone && <p className={styles.small}>{listed(waiting)}</p>}
      {pairs.length > 0 && (
        <p className={styles.small}>
          {pairs[0].words}
          {pairs.length > 1 &&
            ` The same goes for ${pairs.length - 1} more ${pairs.length === 2 ? 'pair' : 'pairs'} of rules.`}
        </p>
      )}
    </ResultBox>
  );
}
