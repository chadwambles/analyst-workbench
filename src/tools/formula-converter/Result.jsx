import Button from '../../components/Button.jsx';
import CodeBox from '../../components/CodeBox.jsx';
import { TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import Sign from '../../components/Sign.jsx';
import { cutText } from '../../lib/cutText.js';
import { isFilled } from '../../lib/sheet/work.js';
import { isSheetProgram } from './cells.js';
import { convert } from './convert.js';
import styles from './FormulaConverter.module.css';
import { isStarted, NOT_RUN, openCells, sheet, TARGETS } from './logic.js';
import { WHY } from './refuse.js';

const TESTED = 'The rules were tested on PostgreSQL, SQL Server and MySQL.';
const NOBODY =
  "The tool's tests can't run DAX, so nobody ran this one. Try it in Power BI first.";
const BUILDER = [WHY.above, WHY.running];
const SHAPES = {
  total: 'One total.',
  row: 'A calculation for each row.',
  both: 'A calculation for each row.',
};

function waitsFor(item, isEmpty) {
  if (isEmpty)
    return 'Paste a formula, choose where it goes, and read the result here.';
  if (item.to === '') return 'Choose where it goes, and read the result here.';
  if (convert(item).problem)
    return 'Nothing is converted until the formula can be read.';
  const left = openCells(item);
  if (left === 0) return 'The result comes when each table has its name.';
  return `The result comes when each cell has its column and its kind. ${left} ${left === 1 ? 'is' : 'are'} left.`;
}

function Refused({ item }) {
  const { part, why } = convert(item).refused;
  const isAsked = !isSheetProgram(item.to) && isStarted(item);
  return (
    <>
      <p className={styles.stop}>
        <Sign name="found" />
        <span>
          <code>{cutText(part, 80)}</code> can&apos;t be converted to{' '}
          {TARGETS[item.to]}.
        </span>
      </p>
      <div className={styles.way}>
        <p>
          Change that part of the formula, or{' '}
          {isAsked
            ? 'say something else in "What each cell is".'
            : 'choose something else in "To".'}
        </p>
        {BUILDER.includes(why) && (
          <Button variant="quiet" to="/tools/window-function-builder">
            Open the window function builder
          </Button>
        )}
      </div>
      <p className={styles.hint}>
        There is no result for the rest either. Half of it would run, and give
        another number.
      </p>
    </>
  );
}

// R13. item: as it is now. rested: once the typing rests.
export default function Result({ item, rested, change, copy, isEmpty }) {
  const { result, refused, shape, where } = convert(rested);
  const isDatabase = !isSheetProgram(rested.to) && rested.to !== 'dax';
  const set = (part, value) => change((one) => ({ ...one, [part]: value }));
  const isTried = item.tested === 'yes';
  const how = sheet.fields.testedNote;
  return (
    <ResultBox heading="The result">
      {result === '' && !refused && (
        <p className={styles.quiet}>{waitsFor(rested, isEmpty)}</p>
      )}
      {refused && <Refused item={rested} />}
      {result !== '' && (
        <>
          <CodeBox
            heading={TARGETS[rested.to]}
            about={where || SHAPES[shape]}
            action="Copy"
            actionName="Copy the result"
            text={result}
            wraps
            onCopy={() => copy(result, 'result')}
          />
          <div className={styles.says}>
            {rested.to === 'dax' && <p>{NOBODY}</p>}
            <p className={styles.hint}>
              {NOT_RUN}
              {isDatabase && ` ${TESTED}`}
            </p>
          </div>
          <div className={styles.tried}>
            <label className={styles.check}>
              <input
                type="checkbox"
                data-field-id={`${item.id}-tested`}
                checked={isTried}
                onChange={({ target }) =>
                  set('tested', target.checked ? 'yes' : 'no')
                }
              />
              <span>I tried it</span>
            </label>
            {(isTried || isFilled(item.testedNote)) && (
              <TextField
                label="How"
                fieldId={`${item.id}-testedNote`}
                value={item.testedNote}
                prompt="such as: on the rows of March"
                limit={how.limit}
                onChange={(value) => set('testedNote', value)}
              />
            )}
          </div>
        </>
      )}
    </ResultBox>
  );
}
