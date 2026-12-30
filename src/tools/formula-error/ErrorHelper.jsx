import { useId, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import { ChoiceField, TextField } from '../../components/FormField.jsx';
import FormulaBox from '../../components/FormulaBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { readFormula, sayProblem } from '../../lib/formula/read.js';
import { isFilled } from '../../lib/sheet/work.js';
import { useAfterPress } from '../../lib/useAfterPress.js';
import { useFormulaMark } from '../../lib/useFormulaMark.js';
import { useRest } from '../../lib/useRest.js';
import Causes from './Causes.jsx';
import { aboutProgram, ERRORS } from './causes.js';
import { cellOf } from './facts.js';
import styles from './FormulaErrors.module.css';
import { expected, sheet } from './logic.js';
import { whereItStops } from './rows.js';
import Words from './Words.jsx';

const { formula: box, program, cell, cause, fix } = sheet.fields;
const EXAMPLE = '=VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE)';
const TOO_LONG =
  "That's too long. The tool reads up to 8,192 characters, as Excel does.";
const REST = 400;
const CHOICES = Object.fromEntries(
  Object.entries(ERRORS).map(([code, { shown, programs }]) => [
    code,
    programs.length > 1
      ? shown
      : `${shown}, in ${program.choices[programs[0]]}`,
  ]),
);

// The error and the formula at the left, and the likely causes and what it was at the
// right.
export default function ErrorHelper({ item, change, changeAll, copy, went }) {
  const formulaId = useId();
  const noteId = useId();
  const [isTooLong, setIsTooLong] = useState(false);
  const mark = useFormulaMark(went, item.formula);
  // It gives way to what is read out after "Go to that check".
  const [lastSaid, setLastSaid] = useState({ words: '', went });
  const said = lastSaid.went === went ? lastSaid.words : '';
  const setSaid = (words) => setLastSaid({ words, went });
  // The causes follow when the typing rests.
  const formula = useRest(item.formula, REST);
  const inCell = useRest(item.cell, REST);
  const rested = { ...item, formula, cell: inCell };
  const isRested = formula === item.formula;
  // The box stays in its place while somebody types in it. See .typing.
  const formulaRef = useRef(null);
  const [isTyping, setIsTyping] = useState(false);
  const afterPress = useAfterPress(formulaRef);

  const { problem } = readFormula(formula, rested);
  const isEmpty = !isFilled(formula);
  const wrong =
    isRested && problem && problem.kind !== 'empty' ? problem : null;
  // The first cause of these three says where it stops.
  const isSaidBelow =
    ['name', 'error', 'text'].includes(item.error) &&
    problem?.kind !== 'several';
  const line = isTooLong
    ? TOO_LONG
    : wrong &&
      !isSaidBelow &&
      (wrong.kind === 'several'
        ? sayProblem(wrong)
        : `${whereItStops(wrong)} The causes may not all fit.`);

  const set = (part) => (value) => {
    if (part !== 'cause' && part !== 'fix') mark.clear();
    setSaid('');
    change((one) => ({ ...one, [part]: value }));
  };
  const text = (part, label, prompt, { limit }, more) => (
    <TextField
      label={label}
      fieldId={`${item.id}-${part}`}
      prompt={prompt}
      limit={limit}
      value={item[part]}
      onChange={set(part)}
      {...more}
    />
  );
  const error = ERRORS[item.error];
  const elsewhere = error && aboutProgram(item);
  const waits = !error
    ? 'Choose the error you see, and read here what to check first.'
    : isEmpty && item.error !== 'hashes'
      ? 'Paste the formula, and read here what to check first.'
      : null;
  const ifExpected = expected(rested);
  return (
    <div className={styles.frame}>
      <div className={`${styles.sides} ${isTyping ? styles.typing : ''}`}>
        <div className={styles.reading}>
          <div className={styles.start}>
            <section className={styles.seen} aria-label="What you see">
              <h2 className={styles.heading}>What you see</h2>
              <ChoiceField
                label="Error"
                fieldId={`${item.id}-error`}
                choices={CHOICES}
                value={item.error}
                hint={error ? `${error.words}.` : 'As it shows in the cell.'}
                onChange={set('error')}
              />
              <div className={styles.two}>
                <ChoiceField
                  label="For"
                  fieldId={`${item.id}-program`}
                  choices={program.choices}
                  empty={null}
                  value={item.program}
                  onChange={set('program')}
                />
                {(item.error === 'circular' || item.cell !== '') &&
                  text('cell', 'In cell', 'such as: D10', cell, {
                    problem:
                      isFilled(item.cell) && !cellOf(item.cell)
                        ? 'Write one cell, such as D10.'
                        : null,
                  })}
              </div>
              {elsewhere && <p className={styles.elsewhere}>{elsewhere}</p>}
              <p className={styles.hint}>
                The tool can't see your cells. It only knows the formula, so it
                tells you where to look.
              </p>
            </section>
            <section className={styles.formula} aria-label="The formula">
              <div className={styles.head}>
                <h2 className={styles.title}>The formula</h2>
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
                className={`${styles.box} ${isFilled(item.formula) ? styles.stays : ''}`}
                data-stays={isFilled(item.formula) || undefined}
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
                      words:
                        wrong.kind === 'several'
                          ? sayProblem(wrong)
                          : whereItStops(wrong),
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
              {!line && item.error === 'hashes' && (
                <p className={styles.hint}>Not needed for #####.</p>
              )}
              <p aria-live="polite" className={styles.unseen}>
                {said || mark.said}
              </p>
            </section>
          </div>
          <div className={styles.does}>
            <ResultBox heading="Likely causes">
              {waits ? (
                <p className={styles.quiet}>{waits}</p>
              ) : (
                <Causes
                  // Another error starts with its own causes open.
                  key={item.error}
                  item={rested}
                  isRested={isRested}
                  change={change}
                  changeAll={changeAll}
                  mark={mark}
                  say={setSaid}
                />
              )}
            </ResultBox>
          </div>
        </div>
        {(!waits || isFilled(item.cause) || isFilled(item.fix)) && (
          <section className={styles.found} aria-label="What it was">
            <h2 className={styles.heading}>What it was</h2>
            <div className={styles.fields} data-fields>
              {text(
                'cause',
                'The cause',
                'such as: the IDs in the export are text',
                cause,
              )}
              {text(
                'fix',
                'What fixed it',
                'such as: made the IDs in the export numbers',
                fix,
              )}
            </div>
            {ifExpected && (
              <p className={styles.hint}>
                <Words>{ifExpected}</Words>
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
