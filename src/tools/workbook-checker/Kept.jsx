import ResultBox from '../../components/ResultBox.jsx';
import styles from './WorkbookChecker.module.css';

// R13.
export default function Kept({ item, isOpen, startsOpen, keep }) {
  const isOn = item.values === 'yes';
  const hasValues = item.findings.some(({ value }) => value !== '');
  return (
    <ResultBox
      heading="What is kept"
      startsOpen={startsOpen}
      summary="The file isn't saved. The formulas that were found are."
    >
      <p className={styles.small}>
        The file isn&apos;t saved. Kept are the names of the file, its sheets
        and the files it links to, the cells, and the formulas and names in the
        findings. A formula can have a name or a price in it. A folder is left
        out.
      </p>
      <div>
        <label className={styles.check}>
          <input
            type="checkbox"
            data-field-id={`${item.id}-values`}
            checked={isOn}
            onChange={({ target }) => keep(target.checked)}
          />
          <span>Keep the values of cells too</span>
        </label>
        {isOn && (
          <p className={styles.small}>
            {isOpen || hasValues
              ? 'They are saved and exported with the findings. Turn it off, and they are gone.'
              : item.findings.length > 0
                ? 'The values come when you open the file again.'
                : 'They will be saved and exported with the findings.'}
          </p>
        )}
      </div>
    </ResultBox>
  );
}
