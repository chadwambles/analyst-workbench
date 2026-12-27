import ResultBox from '../../components/ResultBox.jsx';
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

// Whether a column has numbers in it, which line up on the right.
const isNumber = (name) => ['Rank', 'Score', 'Effort', 'Share'].includes(name);

function Cell({ name, children }) {
  return (
    <td className={isNumber(name) ? styles.number : undefined}>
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
  const names = HEADINGS[ranking.method];
  const isGrouped = ranking.method === 'moscow';
  const divided = isGrouped && divideEffort(ranking.options);
  return (
    <ResultBox heading="The order" actions={children}>
      {divided && <p>{sharesLine(divided)}</p>}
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
              {names.map((name) => (
                <th
                  key={name}
                  scope="col"
                  className={isNumber(name) ? styles.number : undefined}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsOf(ranking).map(({ id, name, before, after }) => (
              <tr key={id}>
                <Cell name={names[0]}>{before}</Cell>
                <th scope="row">{name}</th>
                {after.map((cell, index) => (
                  <Cell key={index} name={names[index + 2]}>
                    {cell}
                  </Cell>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ResultBox>
  );
}
