import Button from '../../components/Button.jsx';
import { Picture } from '../../components/Drawing.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import {
  adviceText,
  avoidOf,
  choiceOf,
  inSentence,
  isCutLine,
  warningsOf,
} from './advice.js';
import styles from './Advice.module.css';
import { exampleOf } from './example.js';
import { missingIn } from './needs.js';

const NOTE =
  'The rules follow published advice. They can\'t see your data. If they are wrong this time, write why under "Keep it because".';

// Rules R10 to R15 in specs/chart-chooser.md.
export default function Advice({ item: chart, copy }) {
  if (missingIn(chart)) return null;
  const { name, reason } = choiceOf(chart);
  const warnings = warningsOf(chart);
  const isKept = warnings.length > 0 && isFilled(chart.keep);
  return (
    <ResultBox
      heading="Use this chart"
      note={NOTE}
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(adviceText(chart), 'advice')}
        >
          Copy advice
        </Button>
      }
    >
      <div className={styles.advice}>
        <p className={styles.choice}>{`Use ${inSentence(name)}`}</p>
        <p>{reason}</p>
        <div className={styles.example}>
          <Picture
            label={`Example of ${inSentence(name)}`}
            {...exampleOf(name)}
          />
        </div>
        <h3 className={styles.heading}>What not to use</h3>
        <dl className={styles.avoid}>
          {avoidOf(chart).map((one) => (
            <div key={one.name}>
              <dt>{one.name}</dt>
              <dd>{one.reason}</dd>
            </div>
          ))}
        </dl>
        {isCutLine(chart) && (
          <p>
            The axis doesn&apos;t start at zero. That is fine for lines, but say
            so in the text.
          </p>
        )}
        {warnings.length > 0 && (
          <>
            <h3 className={styles.heading}>Warnings</h3>
            <ul className={isKept ? styles.kept : styles.open}>
              {warnings.map(({ kind, line }) => (
                <li key={kind}>{line}</li>
              ))}
            </ul>
            {isKept && (
              <p
                className={styles.reason}
              >{`Kept because: ${chart.keep.trim()}`}</p>
            )}
          </>
        )}
      </div>
    </ResultBox>
  );
}
