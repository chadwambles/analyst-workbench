import { useId, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import FormulaBox from '../../components/FormulaBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { useFormulaMark } from '../../lib/useFormulaMark.js';
import { useRest } from '../../lib/useRest.js';
import { complete, isSheetProgram, placesIn } from './cells.js';
import Cells from './Cells.jsx';
import { convert } from './convert.js';
import Differs from './Differs.jsx';
import styles from './FormulaConverter.module.css';
import {
  changed,
  isStarted,
  PROGRAMS,
  sheet,
  TARGETS,
  withFrom,
} from './logic.js';
import Result from './Result.jsx';
import { useSteadyHeight } from './useSteadyHeight.js';

const { limit } = sheet.fields.formula;
const EXAMPLE = '=SUMIFS(C2:C500,A2:A500,"North")';
const TOO_LONG =
  "That's too long. The tool reads up to 8,192 characters, as Excel does.";
const REST = 400;
const WORDS = { ...TARGETS, dax: 'DAX for Power BI' };

// What somebody gives is at the left, and what they get at the right.
export default function Converter({ item: saved, change, copy, went }) {
  const item = complete(saved);
  const formulaId = useId();
  const noteId = useId();
  const [isTooLong, setIsTooLong] = useState(false);
  const mark = useFormulaMark(went, item.formula);
  // The id of the cell that somebody is typing about.
  const [cellId, setCellId] = useState(null);
  // What was said about cells that fell out of the formula while somebody types in it.
  const lost = useRef([]);
  // The result follows when the typing rests.
  const late = useRest(saved, REST);
  const rested = late.id === item.id ? late : item;
  const now = convert(item);
  const isEmpty = !isFilled(item.formula) || item.formula.trim() === '=';
  const isSame =
    rested.formula === item.formula &&
    rested.from === item.from &&
    rested.to === item.to;

  const edit = (make) => {
    mark.clear();
    change(make);
  };
  const type = (formula) => {
    lost.current = [
      ...lost.current,
      ...item.refs.filter(({ column, value, kind }) =>
        [column, value, kind].some(isFilled),
      ),
    ].slice(-200);
    const before = lost.current;
    edit((one) => changed(one, { formula }, before));
  };
  const { problem, refused } = now;
  const wrong =
    isEmpty || !isSame
      ? null
      : problem
        ? {
            from: problem.at,
            to: Math.min(problem.at + 1, item.formula.length),
            words: problem.message,
          }
        : refused && {
            from: refused.from,
            to: refused.to,
            words: refused.why,
          };
  const cell = item.refs.find(({ id }) => id === cellId);
  const places = cell ? (placesIn(item)[cell.ref] ?? []) : [];
  const others = Object.fromEntries(
    Object.entries(WORDS).filter(([program]) => program !== item.from),
  );
  // Naming cells doesn't help when the formula itself has no equal.
  const showsCells =
    item.to !== '' &&
    !isSheetProgram(item.to) &&
    item.refs.length > 0 &&
    // It stays while somebody is in one of its rows.
    (!refused || isStarted(item) || cellId !== null);

  const { sidesRef, keep, letGo } = useSteadyHeight();
  return (
    <div className={styles.frame}>
      <div ref={sidesRef} className={styles.sides}>
        <div className={styles.side} onFocus={keep} onBlur={letGo}>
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
              onBlur={() => {
                lost.current = [];
              }}
            >
              <FormulaBox
                id={formulaId}
                fieldId={`${item.id}-formula`}
                value={item.formula}
                limit={limit}
                example={EXAMPLE}
                marks={places.length > 0 ? places : mark.marks}
                wrong={wrong}
                show={mark.show}
                describedBy={noteId}
                onTooLong={setIsTooLong}
                onChange={type}
              />
            </div>
            <p id={noteId} className={styles.hint}>
              It stays in this browser, and is never calculated.
            </p>
            {isTooLong && (
              <p role="alert" className={styles.problem}>
                {TOO_LONG}
              </p>
            )}
            <div className={styles.two}>
              <ChoiceField
                label="From"
                fieldId={`${item.id}-from`}
                choices={PROGRAMS}
                empty={null}
                value={item.from}
                onChange={(from) => edit((one) => withFrom(one, from))}
              />
              <ChoiceField
                label="To"
                fieldId={`${item.id}-to`}
                choices={others}
                value={item.to}
                onChange={(to) => edit((one) => changed(one, { to }))}
              />
            </div>
            {item.to === '' && (
              <p className={styles.hint}>
                It goes one way. From SQL or DAX to a formula isn&apos;t
                possible.
              </p>
            )}
          </section>
          {showsCells && (
            <Cells key={item.id} item={item} change={edit} onCell={setCellId} />
          )}
        </div>
        <div className={styles.side}>
          <Result
            item={item}
            rested={rested}
            change={change}
            copy={copy}
            isEmpty={isEmpty}
          />
          {convert(rested).result !== '' && (
            <Differs item={item} rested={rested} change={change} />
          )}
        </div>
      </div>
    </div>
  );
}
