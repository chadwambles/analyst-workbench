import styles from './CaseList.module.css';
import { casePrompt, KIND_NAMES } from './logic.js';

const COLUMNS = [
  ['setup', 'Set up'],
  ['steps', 'Steps'],
  ['data', 'Test data'],
  ['expected', 'Expected result'],
];

// The cases, to read. Step 4.5 makes them editable.
export default function CaseList({ cases }) {
  return (
    <div
      role="region"
      aria-label="Test cases, scrolls sideways"
      tabIndex={0}
      className={styles.scroll}
    >
      <table className={styles.table} aria-label="Test cases">
        <thead>
          <tr>
            <th scope="col">Kind</th>
            {COLUMNS.map(([part, label]) => (
              <th key={part} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cases.map((item) => (
            <tr key={item.id}>
              <td className={styles.kind}>{KIND_NAMES[item.kind]}</td>
              {COLUMNS.map(([part]) => (
                <td key={part}>
                  {item[part].trim() || part === 'data' ? (
                    item[part]
                  ) : (
                    <span className={styles.prompt}>
                      {casePrompt(item.kind, part)}
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
