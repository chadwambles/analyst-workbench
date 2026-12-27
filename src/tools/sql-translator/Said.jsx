import { useId } from 'react';
import Button from '../../components/Button.jsx';
import Sign from '../../components/Sign.jsx';
import styles from './Explanation.module.css';
import { holeOf, linesWords } from './shown.js';

// What a function was called in the query is in backticks.
const withCode = (text) =>
  text
    .split('`')
    .map((part, index) => (index % 2 ? <code key={index}>{part}</code> : part));

// One thing that is said about the query, with the lines it came from at the end.
// mark: { marked, onMark }, see useMark.js. tone: hole for what can't be explained,
// stop for a change without WHERE.
export default function Said({ said, mark, isStop = false }) {
  const id = useId();
  const { text } = said;
  const lines = linesWords(said);
  const isOn = mark.marked?.id === id;
  const hole = holeOf(said);
  return (
    <div className={styles.said}>
      {hole === undefined ? (
        <p className={isStop ? `${styles.wrong} ${styles.stop}` : undefined}>
          {isStop && <Sign name="found" />}
          <span>{withCode(text)}</span>
        </p>
      ) : (
        <div className={styles.hole}>
          <code>{hole}</code>
          <p className={styles.wrong}>
            <Sign name="found" />I can&apos;t explain this part.
          </p>
        </div>
      )}
      <Button
        variant="small"
        id={id}
        aria-pressed={isOn}
        aria-label={`Show ${lines.toLowerCase()} in the query`}
        onClick={() =>
          mark.onMark(isOn ? null : { id, from: said.from, to: said.to })
        }
      >
        {lines}
      </Button>
    </div>
  );
}
