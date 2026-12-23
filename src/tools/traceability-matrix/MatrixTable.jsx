import styles from './MatrixTable.module.css';

// R5. What the links make. table comes from trace(). children: a button for it.
export default function MatrixTable({ table, children }) {
  return (
    <div className={styles.matrix}>
      <div className={styles.top}>
        <h2 className={styles.heading}>The matrix</h2>
        {children}
      </div>
      {/* Nothing in here takes focus, so the box does, to scroll by keyboard. */}
      <div
        className={styles.scroll}
        role="group"
        aria-label="The matrix"
        tabIndex={0}
      >
        <table className={styles.table} aria-label="The matrix">
          <thead>
            <tr>
              {['Requirement', 'Stories', 'Tests', 'Gap'].map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.map(({ id, requirement, stories, tests, leftOut, gaps }) => (
              <tr key={id}>
                <th scope="row">
                  {requirement ? (
                    <>
                      <strong>{requirement.reference}</strong>{' '}
                      {requirement.text}
                    </>
                  ) : (
                    <span className={styles.missing}>No requirement</span>
                  )}
                </th>
                <td>{stories.join(', ')}</td>
                <td>{tests.join(', ')}</td>
                <td>
                  {leftOut && <p>Left out: {leftOut}</p>}
                  {gaps.map((gap) => (
                    <p key={gap} className={styles.missing}>
                      {gap}
                    </p>
                  ))}
                  {!leftOut && gaps.length === 0 && (
                    <span className={styles.none}>None</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
