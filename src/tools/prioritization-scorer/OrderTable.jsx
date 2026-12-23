import styles from './OrderTable.module.css';
import {
  divideEffort,
  groupOptions,
  rankOptions,
  sharesLine,
  showScore,
} from './scores.js';

// R6 and R7. One row for each option, in order, as
// { id, name, cells }. A cell is text, or { missing } in words.
function rowsOf(ranking) {
  if (ranking.method === 'moscow') {
    return groupOptions(ranking).map(
      ({ option, label, group, effort, share }) => ({
        id: option.id,
        name: label,
        before: option.group ? group : { missing: group },
        after: [
          option.work.trim() || option.group === 'wont'
            ? effort
            : { missing: effort },
          share,
        ],
      }),
    );
  }
  return rankOptions(ranking).map(({ option, label, rank, score, how }) => ({
    id: option.id,
    name: label,
    before: rank ?? '',
    after: score ? [showScore(score), how] : ['', { missing: how }],
  }));
}

const HEADINGS = {
  rice: ['Rank', 'Option', 'Score', 'How'],
  wsjf: ['Rank', 'Option', 'Score', 'How'],
  moscow: ['Group', 'Option', 'Effort', 'Share'],
};

function Cell({ children }) {
  return (
    <td>
      {children?.missing ? (
        <span className={styles.missing}>{children.missing}</span>
      ) : (
        children
      )}
    </td>
  );
}

// The options in order, worked out from their scores. children: a button for it.
export default function OrderTable({ ranking, children }) {
  const isGrouped = ranking.method === 'moscow';
  const divided = isGrouped && divideEffort(ranking.options);
  return (
    <section className={styles.order} aria-label="The order">
      <div className={styles.top}>
        <h2 className={styles.heading}>The order</h2>
        {children}
      </div>
      {divided && <p className={styles.shares}>{sharesLine(divided)}</p>}
      {/* Nothing in here takes focus, so the box does, to scroll by keyboard. */}
      <div
        className={styles.scroll}
        role="group"
        aria-label="Options in order"
        tabIndex={0}
      >
        <table
          className={`${styles.table} ${isGrouped ? styles.grouped : ''}`}
          aria-label="The order"
        >
          <thead>
            <tr>
              {HEADINGS[ranking.method].map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsOf(ranking).map(({ id, name, before, after }) => (
              <tr key={id}>
                <Cell>{before}</Cell>
                <th scope="row">{name}</th>
                {after.map((cell, index) => (
                  <Cell key={index}>{cell}</Cell>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
