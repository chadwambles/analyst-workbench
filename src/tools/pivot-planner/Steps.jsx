import Button from '../../components/Button.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { sheet } from './logic.js';
import { isModel } from './pivot.js';
import styles from './PivotPlanner.module.css';
import { Named } from './Question.jsx';
import { markedSteps, stepsFor } from './steps.js';

const MODEL =
  'Excel can only do this when you check "Add this data to the Data Model" at the start. Excel on a Mac or in the browser may not have it.';
const MENUS =
  'These are the menus of Excel on Windows. They have other names on a Mac and in the browser. When your rows change later, right-click the table and choose Refresh.';

// R12.
export default function Steps({ item, result, set, copy }) {
  const text = () =>
    stepsFor(item, result)
      .map((step, index) => `${index + 1}. ${step}`)
      .join('\n');
  return (
    <ResultBox
      heading="How to make it"
      actions={
        <Button variant="quiet" onClick={() => copy(text(), 'steps')}>
          Copy the steps
        </Button>
      }
    >
      <div className={styles.half} data-fields>
        <ChoiceField
          label="For"
          fieldId={`${item.id}-program`}
          empty={null}
          choices={sheet.fields.program.choices}
          value={item.program}
          onChange={(program) => set({ program })}
        />
      </div>
      {isModel(item) && <p className={styles.small}>{MODEL}</p>}
      <ol className={styles.steps}>
        {markedSteps(item, result).map((step) => (
          <li key={step}>
            <Named words={step} />
          </li>
        ))}
      </ol>
      {item.program === 'excel' && <p className={styles.small}>{MENUS}</p>}
    </ResultBox>
  );
}
