import { useId, useState } from 'react';
import Button from '../../components/Button.jsx';
import Sign from '../../components/Sign.jsx';
import styles from './Explanation.module.css';
import Said from './Said.jsx';
import { holeOf } from './shown.js';

const MOST_STEPS = 12;
const MOST_STATEMENTS = 20;

const countSteps = (steps) =>
  steps.reduce((sum, { inside }) => sum + 1 + countSteps(inside), 0);
const hasHole = (steps) =>
  steps.some((step) => holeOf(step) !== undefined || hasHole(step.inside));

function Fold({ words, isOpen, controls, onToggle }) {
  return (
    <button
      type="button"
      className={styles.fold}
      aria-expanded={isOpen}
      aria-controls={controls}
      onClick={onToggle}
    >
      {words}
      <Sign name="arrow" isOpen={isOpen} />
    </button>
  );
}

// The steps of a query inside a step.
function Inside({ steps, mark, isLong, depth }) {
  const id = useId();
  const canFold = isLong || depth > 2;
  const [isOpen, setIsOpen] = useState(!canFold || hasHole(steps));
  const list = (
    <ol id={id} className={styles.inside} aria-label="Its steps">
      {steps.map((step, index) => (
        <Step
          key={index}
          step={step}
          mark={mark}
          isLong={isLong}
          depth={depth + 1}
        />
      ))}
    </ol>
  );
  if (!canFold) return list;
  return (
    <>
      <Fold
        words={steps.length === 1 ? 'Its step' : `Its ${steps.length} steps`}
        isOpen={isOpen}
        controls={id}
        onToggle={() => setIsOpen(!isOpen)}
      />
      {isOpen && list}
    </>
  );
}

function Step({ step, depth, ...how }) {
  return (
    <li>
      <Said said={step} mark={how.mark} />
      {step.inside.length > 0 && (
        <Inside steps={step.inside} depth={depth} {...how} />
      )}
    </li>
  );
}

// Why the sentence, or what one row is, isn't there.
function leftOut({ sentenceWhy, rowWhy, unread }) {
  const lines = [...new Set(unread.map(({ from }) => from))];
  if (!sentenceWhy || lines.length === 0) return null;
  const where =
    lines.length === 1 ? `line ${lines[0]}` : `lines ${lines.join(', ')}`;
  return rowWhy
    ? `The one sentence and "One row is" are left out, because ${where} could change them.`
    : `The one sentence is left out, because ${where} could change it.`;
}

// Rule R9, for one statement. number and count: when there are several.
function Statement({ of, mark, number, count, isFirst }) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(isFirst || of.unread.length > 0);
  const isAlone = count === 1;
  const { sentence, row, steps, easy } = of;
  const why = leftOut(of);
  const isLong = countSteps(steps) > MOST_STEPS;
  return (
    <section
      className={styles.statement}
      aria-label={isAlone ? 'What it does' : `Statement ${number}`}
    >
      {!isAlone && (
        <h3 className={styles.title}>
          <Fold
            words={`Statement ${number} of ${count}`}
            isOpen={isOpen}
            controls={id}
            onToggle={() => setIsOpen(!isOpen)}
          />
        </h3>
      )}
      <div>
        {isAlone && (sentence || row) && (
          <h3 className={styles.label}>In one sentence</h3>
        )}
        {sentence && <Said said={sentence} mark={mark} />}
        {why && <p className={styles.quiet}>{why}</p>}
        {row && (isAlone || isOpen) && <Said said={row} mark={mark} />}
      </div>
      {(isAlone || isOpen) && (
        <div id={id} className={styles.parts}>
          <div>
            <h3 className={styles.label}>Step by step</h3>
            <ol className={styles.steps}>
              {steps.map((step, index) => (
                <Step
                  key={index}
                  step={step}
                  mark={mark}
                  isLong={isLong}
                  depth={1}
                />
              ))}
            </ol>
          </div>
          {easy.length > 0 && (
            <div>
              <h3 className={styles.label}>Easy to miss</h3>
              <ul className={styles.list}>
                {easy.map((one) => (
                  <li key={one.text}>
                    <Said said={one} mark={mark} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// of: what explain() found. mark: see useMark.js.
export default function Explanation({ of, mark }) {
  const [shown, setShown] = useState(MOST_STATEMENTS);
  const { isEmpty, isSql, open, closed, statements } = of;
  if (isEmpty) {
    return (
      <p className={styles.quiet}>Paste a query, and read here what it does.</p>
    );
  }
  if (open.length > 0) {
    const [{ what, line }] = open;
    return (
      <p className={styles.quiet}>
        Nothing can be explained until the {what} on line {line} is closed.
      </p>
    );
  }
  if (closed.length > 0) {
    return (
      <p className={styles.quiet}>
        Nothing can be explained, because line {closed[0]} closes a parenthesis
        that was never opened.
      </p>
    );
  }
  if (!isSql) {
    return (
      <p className={styles.quiet}>
        Nothing can be explained, because this doesn&apos;t look like SQL.
      </p>
    );
  }
  const dangers = statements.flatMap(({ danger }) => danger ?? []);
  return (
    <>
      {dangers.length > 0 && (
        <div>
          {dangers.map((danger, index) => (
            <Said key={index} said={danger} mark={mark} isStop />
          ))}
        </div>
      )}
      {statements.slice(0, shown).map((one, index) => (
        <Statement
          key={index}
          of={one}
          mark={mark}
          number={index + 1}
          count={statements.length}
          isFirst={index === 0}
        />
      ))}
      {statements.length > shown && (
        <div className={styles.more}>
          <Button
            variant="quiet"
            onClick={() => setShown(shown + MOST_STATEMENTS)}
          >
            Show {Math.min(MOST_STATEMENTS, statements.length - shown)} more
          </Button>
        </div>
      )}
    </>
  );
}
