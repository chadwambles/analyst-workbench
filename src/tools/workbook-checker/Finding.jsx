import Button from '../../components/Button.jsx';
import CodeBox from '../../components/CodeBox.jsx';
import { TextField } from '../../components/FormField.jsx';
import Menu from '../../components/Menu.jsx';
import { KINDS } from './find.js';
import { othersLike, sheet } from './logic.js';
import {
  addressOf,
  capital,
  formulasOf,
  sayFinding,
  titleOf,
  whatToDo,
} from './say.js';
import styles from './WorkbookChecker.module.css';

const { why } = sheet.tables.findings.parts;
const CUT = 'Only a part of this formula is kept. The cell has all of it.';
const LOST =
  ' It was not found again in the newer version, and nobody can be sure that it was fixed.';

// The open finding. together: the ids of the ones that get the same reason.
export default function Finding(props) {
  const { item, finding, together, hiddenSheet, hasOpen } = props;
  const { answer, answerLike, change, goNext, isFixed, copy } = props;
  const title = titleOf(finding);
  const said = sayFinding(finding);
  const address = addressOf(finding);
  const like = othersLike(item, finding);
  const many = like.length + 1;
  const isBoth = many === 2;
  const name = `${title}: ${said}`;
  const isFine = finding.answer === 'fine';
  const count = together.length;
  const label =
    count > 2
      ? `Why are all ${count} fine?`
      : count === 2
        ? 'Why are both fine?'
        : 'Why is it fine?';

  return (
    <div
      className={styles.open}
      role="group"
      tabIndex={-1}
      data-finding
      aria-label={`${title}. ${KINDS[finding.kind].name}`}
    >
      <div className={styles.about}>
        <h4 className={styles.title} data-own>
          {title}
        </h4>
        <div className={styles.what}>
          <p>
            {capital(said)}
            {/[!?]$/.test(said) ? '' : '.'}
            {finding.gone === 'lost' && LOST}
          </p>
          <p>{KINDS[finding.kind].why}</p>
        </div>
        {formulasOf(finding).map(({ heading, formula, isCut }) => (
          <CodeBox
            key={heading}
            heading={heading}
            about={isCut ? CUT : undefined}
            action="Copy"
            actionName={`Copy, ${heading}, ${title}`}
            wraps
            isRepeated
            text={formula}
            // Half a formula is no use.
            onCopy={isCut ? undefined : () => copy(formula, 'formula')}
          />
        ))}
        {finding.value !== '' && (
          <p>
            In the file: <span data-own>{finding.value}</span>
          </p>
        )}
        <div className={styles.way}>
          <p>{whatToDo(finding, { isHiddenSheet: hiddenSheet })}</p>
          {address && (
            <Button
              variant="small"
              aria-label={`Copy ${address}`}
              onClick={() => copy(address, 'cell')}
            >
              Copy the cell
            </Button>
          )}
        </div>
      </div>
      <div className={styles.press} data-press-row>
        <Button
          variant="quiet"
          data-answer="fine"
          aria-pressed={isFine}
          aria-label={`It's fine, ${name}`}
          onClick={() => answer('fine')}
        >
          It&apos;s fine
        </Button>
        <Button
          variant="quiet"
          data-answer="fix"
          aria-pressed={finding.answer === 'fix'}
          aria-label={`Has to be fixed, ${name}`}
          onClick={() => answer('fix')}
        >
          Has to be fixed
        </Button>
        {finding.gone === 'lost' && (
          <Button variant="quiet" once onClick={isFixed}>
            It was fixed
          </Button>
        )}
        {finding.answer === '' && like.length > 0 && (
          <Menu
            label={isBoth ? 'Both like this' : `All ${many} like this`}
            choices={[
              {
                words: isBoth
                  ? "It's fine for both"
                  : `It's fine for all ${many} like this`,
                hint: 'You give one reason.',
                onPick: () => answerLike('fine'),
              },
              {
                words: isBoth
                  ? 'Both have to be fixed'
                  : `All ${many} have to be fixed`,
                onPick: () => answerLike('fix'),
              },
            ]}
          />
        )}
      </div>
      {isFine && (
        <div
          data-fields
          onKeyDown={(event) => {
            // The Enter that ends a word in Japanese or Chinese is a part of that word.
            if (event.nativeEvent.isComposing) return;
            if (event.key !== 'Enter' || event.repeat) return;
            event.preventDefault();
            if (finding.why.trim() && hasOpen) goNext();
          }}
        >
          <TextField
            label={label}
            name={`${label} ${title}`}
            fieldId={`${finding.id}-why`}
            prompt="such as: the owner typed it on purpose"
            limit={why.limit}
            value={finding.why}
            onChange={(text) => change(text)}
          />
        </div>
      )}
      {finding.answer !== '' && hasOpen && (
        <div className={styles.press} data-press-row>
          <Button variant="quiet" once onClick={goNext}>
            Next finding
          </Button>
        </div>
      )}
    </div>
  );
}
