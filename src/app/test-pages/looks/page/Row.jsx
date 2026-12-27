import { Fragment } from 'react';
import { isQuestion } from '../../../../tools/process-map/flow.js';
import Cell, { Named } from './Cell.jsx';
import Menu from './Menu.jsx';
import styles from './Row.module.css';
import { useStay } from './useStay.js';

// What the rows of the three tools share: the number, the "..." at the end, and the
// lines under the fields of the row that the visitor is in.
function useRow({ row, item, onChange, onLeave }) {
  const [isIn, stay] = useStay(onLeave);
  const cells = Object.fromEntries(row.cells.map((cell) => [cell.part, cell]));
  const nameOf = (cell) => `${cell.label}, ${item} ${row.number}`;
  const show = (part, more) => (
    <Cell
      owner={row.id}
      cell={cells[part]}
      label={nameOf(cells[part])}
      onChange={onChange}
      {...more}
    />
  );
  return { isIn, stay, cells, show, inside: isIn ? styles.in : '' };
}

const Number = ({ children }) => (
  <span className={styles.number}>{children}</span>
);

function More({ item, row, items = [], first, onDelete }) {
  return (
    <div className={styles.more}>
      <Menu
        name={`More for ${item} ${row.number}`}
        first={first}
        items={[...items, { words: 'Delete', onPick: onDelete }]}
      />
    </div>
  );
}

export function RiskRow(props) {
  const { row, item, isHigh, onDelete } = props;
  const { isIn, stay, cells, show, inside } = useRow(props);
  const named = (part, more) => (
    <Named name={cells[part].label} {...more}>
      {show(part)}
    </Named>
  );
  // An empty next step only asks for something when the risk is high, or once the
  // visitor is in the row. Its line stays free.
  const isWaiting = cells.next.value === '' && !isHigh && !isIn;
  const foundId = `${row.id}-found`;
  const hasFound = row.findings.length > 0;
  return (
    <li {...stay} className={`${styles.row} ${styles.risk} ${inside}`}>
      <Number>{row.number}</Number>
      <div className={styles.half}>
        {['cause', 'event', 'effect'].map((part) => (
          <Fragment key={part}>{named(part, { isAbove: true })}</Fragment>
        ))}
        {cells.keep.isShown && (
          <>
            <Named name={cells.keep.label} isAbove>
              {show('keep', { describedBy: hasFound ? foundId : undefined })}
            </Named>
            {hasFound && (
              <p id={foundId} className={styles.found}>
                {row.findings.join(' ')}
              </p>
            )}
          </>
        )}
      </div>
      <div className={styles.half}>
        <div className={styles.pair}>
          {named('chance')}
          {named('impact')}
        </div>
        {named('owner')}
        {named('trigger', { isAbove: true })}
        {named('next', {
          isAbove: true,
          className: isWaiting ? styles.waiting : '',
        })}
      </div>
      <More
        item={item}
        row={row}
        items={
          isWaiting || (isIn && cells.next.value === '' && !isHigh)
            ? [
                {
                  words: 'Add next step',
                  onPick: () =>
                    document
                      .querySelector(`[data-field-id="${row.id}-next"]`)
                      .focus(),
                },
              ]
            : []
        }
        onDelete={onDelete}
      />
    </li>
  );
}

export function NeedRow(props) {
  const { row, item, grid, onDelete } = props;
  const { stay, cells, show, inside } = useRow(props);
  const products = row.cells.filter(({ part }) => part.startsWith('score'));
  return (
    <li {...stay} className={`${styles.row} ${inside}`}>
      <div className={grid}>
        <Number>{row.number}</Number>
        {show('need')}
        <div className={styles.second}>
          <Named name={cells.weight.label} className={styles.onlyPhone}>
            {show('weight')}
          </Named>
        </div>
        <More item={item} row={row} onDelete={onDelete} />
      </div>
      {products.map(({ part, product }) => (
        <div key={part} className={styles.product}>
          <span data-own className={styles.productName}>
            {product}
          </span>
          {show(part)}
          {show(part.replace('score', 'proof'))}
        </div>
      ))}
    </li>
  );
}

export function StepRow(props) {
  const { row, item, grid, place, count, onPlace, onDelete } = props;
  const { stay, cells, show, inside } = useRow(props);
  const asks = isQuestion({ name: cells.name.value });
  return (
    <li {...stay} className={`${styles.row} ${styles.step} ${grid} ${inside}`}>
      <Number>{row.number}</Number>
      {show('name')}
      <div className={styles.second}>{show('who')}</div>
      <div className={styles.where}>
        <Named name={asks ? 'if yes' : 'then'}>{show('next')}</Named>
        {cells.ifNo.isShown && (
          <Named name="if no">
            {show('ifNo', { emptyWords: asks ? 'Choose' : 'Not a question' })}
          </Named>
        )}
      </div>
      <More
        item={item}
        row={row}
        first={
          <label className={styles.place}>
            Place
            <select
              className={styles.placeField}
              data-field-id={`${row.id}-place`}
              value={place}
              onChange={(event) => onPlace(event.target.value)}
            >
              {Array.from({ length: count }, (_, index) => (
                <option key={index}>{index + 1}</option>
              ))}
            </select>
          </label>
        }
        onDelete={onDelete}
      />
    </li>
  );
}
