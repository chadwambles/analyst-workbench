import { useLayoutEffect, useRef } from 'react';
import Button from './Button.jsx';
import styles from './ChecksTable.module.css';
import GrowingField from './GrowingField.jsx';
import { KINDS } from './kinds.js';
import pillStyles from './Pill.module.css';

const COLUMNS = [
  { part: 'given', label: 'Given', prompt: 'the starting point' },
  { part: 'when', label: 'When', prompt: 'what happens' },
  { part: 'then', label: 'Then', prompt: 'what should follow' },
];

// checks: [{ id, kind, given, when, then }]. onChange gets the check's id, the
// part that changed and its new value. newId is a check just added, so its
// Given cell is ready to type in.
export default function ChecksTable({
  checks,
  limit,
  newId,
  onAdd,
  onChange,
  onDelete,
}) {
  const bodyRef = useRef(null);
  const addRef = useRef(null);
  const deletedRow = useRef(null);
  const pressing = useRef(false);

  // The pressed button is gone after a delete, so focus moves to a neighbor.
  useLayoutEffect(() => {
    if (deletedRow.current === null) return;
    const buttons = bodyRef.current?.querySelectorAll('button') ?? [];
    const next = buttons[Math.min(deletedRow.current, buttons.length - 1)];
    deletedRow.current = null;
    (next ?? addRef.current).focus();
  }, [checks]);

  // Browsers may leave part of a focused cell out of view. Not during a press,
  // because moving the table then would make the press miss.
  function showWholeCell(event) {
    if (pressing.current) return;
    event.target
      .closest('td')
      .scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  const release = () => {
    pressing.current = false;
  };

  return (
    <div className={styles.checks}>
      {checks.length > 0 && (
        <div
          className={styles.scroll}
          onFocus={showWholeCell}
          onPointerDown={() => {
            pressing.current = true;
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
        >
          <table className={styles.table} aria-label="Checks" data-fields>
            <thead>
              <tr>
                <th scope="col" className={styles.kindColumn}>
                  Kind
                </th>
                {COLUMNS.map(({ part, label }) => (
                  <th key={part} scope="col" className={styles.textColumn}>
                    {label}
                  </th>
                ))}
                <th
                  scope="col"
                  className={styles.deleteColumn}
                  aria-label="Delete"
                />
              </tr>
            </thead>
            <tbody ref={bodyRef}>
              {checks.map((check, index) => (
                <tr key={check.id}>
                  <td>
                    <span
                      className={`${pillStyles.pill} ${pillStyles[check.kind]} ${styles.kind}`}
                    >
                      <select
                        className={styles.select}
                        aria-label={`Kind, check ${index + 1}`}
                        value={check.kind}
                        onChange={(event) =>
                          onChange(check.id, 'kind', event.target.value)
                        }
                      >
                        {Object.entries(KINDS).map(([kind, words]) => (
                          <option key={kind} value={kind}>
                            {words}
                          </option>
                        ))}
                      </select>
                    </span>
                  </td>
                  {COLUMNS.map(({ part, label, prompt }) => (
                    <td key={part}>
                      <GrowingField
                        fieldId={`${check.id}-${part}`}
                        className={styles.cell}
                        label={`${label}, check ${index + 1}`}
                        value={check[part]}
                        prompt={prompt}
                        limit={limit}
                        autoFocus={part === 'given' && check.id === newId}
                        onChange={(text) => onChange(check.id, part, text)}
                      />
                    </td>
                  ))}
                  <td className={styles.deleteCell}>
                    <Button
                      variant="quiet"
                      aria-label={`Delete check ${index + 1}`}
                      onClick={() => {
                        deletedRow.current = index;
                        onDelete(check.id);
                      }}
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div>
        <Button ref={addRef} variant="quiet" onClick={onAdd}>
          Add a check
        </Button>
      </div>
    </div>
  );
}
