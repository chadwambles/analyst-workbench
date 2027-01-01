import { useId, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import FormulaBox from '../../components/FormulaBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { readFormula, sayProblem } from '../../lib/formula/read.js';
import { isFilled } from '../../lib/sheet/work.js';
import { useAfterPress } from '../../lib/useAfterPress.js';
import { useFormulaMark } from '../../lib/useFormulaMark.js';
import { useRest } from '../../lib/useRest.js';
import { explain } from './explain.js';
import Found from './Found.jsx';
import styles from './FormulaExplainer.module.css';
import { sheet } from './logic.js';
import Steps from './Steps.jsx';

const { formula: box, program, version, copied } = sheet.fields;
const EXAMPLE = '=IFERROR(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),"not found")';
const TOO_LONG =
  "That's too long. The tool reads up to 8,192 characters, as Excel does.";
const REST = 400;

// The formula at the left, and what it does and what was found at the right.
export default function Explainer({ item, change, copy, sayFailed, went }) {
  const formulaId = useId();
  const noteId = useId();
  const [isTooLong, setIsTooLong] = useState(false);
  const mark = useFormulaMark(went, item.formula);
  // The words follow when the typing rests.
  const rested = useRest(item, REST);
  const isRested = rested.formula === item.formula;
  // The box stays in its place while somebody types in it. See .typing.
  const formulaRef = useRef(null);
  const [isTyping, setIsTyping] = useState(false);
  const afterPress = useAfterPress(formulaRef);
  const { problem, note, sentence, steps } = explain(rested.formula, rested);
  // A "=" by itself is nothing yet.
  const isEmpty = problem?.kind === 'empty';
  const own = readFormula(rested.formula, rested).problem;
  const wrong = isRested && !isEmpty && own ? own : null;
  const isSeveral = problem?.kind === 'several';

  const set = (part) => (value) => {
    mark.clear();
    change((one) => ({ ...one, [part]: value }));
  };
  const choice = (part, label, choices, empty = null) => (
    <ChoiceField
      label={label}
      fieldId={`${item.id}-${part}`}
      choices={choices}
      empty={empty}
      value={item[part]}
      onChange={set(part)}
    />
  );
  const line = isTooLong ? TOO_LONG : isSeveral && sayProblem(problem);
  return (
    <div className={styles.frame}>
      <div className={`${styles.sides} ${isTyping ? styles.typing : ''}`}>
        <div className={styles.reading}>
          <section className={styles.formula} aria-label="The formula">
            <div className={styles.head}>
              <h2 className={styles.heading}>The formula</h2>
              {isFilled(item.formula) && (
                <Button
                  variant="small"
                  aria-label="Copy the formula"
                  onClick={() => copy(item.formula, 'formula')}
                >
                  Copy
                </Button>
              )}
            </div>
            <label htmlFor={formulaId} className={styles.hint}>
              Formula
            </label>
            <div
              ref={formulaRef}
              className={styles.stays}
              data-stays
              onFocus={() => setIsTyping(true)}
              onBlur={() => afterPress(() => setIsTyping(false))}
            >
              <FormulaBox
                id={formulaId}
                fieldId={`${item.id}-formula`}
                value={item.formula}
                limit={box.limit}
                example={EXAMPLE}
                marks={mark.marks}
                wrong={
                  wrong && {
                    from: wrong.at,
                    to: Math.min(
                      wrong.at + Math.max(1, wrong.sign?.length ?? 1),
                      item.formula.length,
                    ),
                    words: sayProblem(wrong),
                  }
                }
                show={mark.show}
                describedBy={noteId}
                onTooLong={setIsTooLong}
                onChange={set('formula')}
              />
            </div>
            <p id={noteId} className={styles.hint}>
              It stays in this browser, and is never calculated.
            </p>
            {line && (
              <p role="alert" className={styles.problem}>
                {line}
              </p>
            )}
            {!line && note && <p className={styles.hint}>{note}</p>}
            <div className={styles.options}>
              <div className={styles.two}>
                {choice('program', 'For', program.choices)}
                {item.program === 'excel' &&
                  choice('version', 'Version', version.choices)}
              </div>
              {choice(
                'copied',
                'Will you copy it to other cells?',
                copied.choices,
                'Choose',
              )}
            </div>
            <p aria-live="polite" className={styles.unseen}>
              {mark.said}
            </p>
          </section>
          <div className={styles.does}>
            <ResultBox heading="What it does">
              {isEmpty || problem ? (
                <p className={styles.quiet}>
                  {isEmpty
                    ? 'Paste a formula, and read here what it does.'
                    : 'Nothing is explained until the formula can be read.'}
                </p>
              ) : (
                <>
                  <p className={styles.sentence}>{sentence}</p>
                  {steps.length > 0 && (
                    <Steps steps={steps} mark={mark} isRested={isRested} />
                  )}
                </>
              )}
            </ResultBox>
          </div>
        </div>
        {!isEmpty && !problem && (
          <div className={styles.found}>
            <Found
              item={{ ...rested, keeps: item.keeps }}
              change={change}
              sayFailed={sayFailed}
            />
          </div>
        )}
      </div>
    </div>
  );
}
