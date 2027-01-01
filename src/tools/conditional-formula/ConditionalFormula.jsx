import { useMemo } from 'react';
import { ChoiceField, TextField } from '../../components/FormField.jsx';
import { useRest } from '../../lib/useRest.js';
import Columns from './Columns.jsx';
import styles from './ConditionalFormula.module.css';
import Empty from './Empty.jsx';
import Formula from './Formula.jsx';
import { columnsIn, sheet } from './logic.js';
import NotCovered from './NotCovered.jsx';
import { finished, isTotal } from './parts.js';
import Rules from './Rules.jsx';
import TryIt from './TryIt.jsx';

const { add, kind, program, total } = sheet.fields;
const REST = 400;

// What a visitor gives at the left, and what they get at the right. With more columns, the
// rules have the whole width, and what they get is under them.
export default function ConditionalFormula({
  item,
  change,
  changeAll,
  copy,
  rows,
}) {
  const isSum = isTotal(item);
  // The results follow when the typing rests. A rule that isn't finished waits.
  const rested = useRest(item, REST);
  const now = rested.id === item.id ? rested : item;
  const done = useMemo(
    () => finished({ ...now, columns: columnsIn(now) }),
    [now],
  );
  const set = (parts) => change((own) => ({ ...own, ...parts }));
  const choice = (part, label, { choices }) => (
    <ChoiceField
      label={label}
      fieldId={`${item.id}-${part}`}
      choices={choices}
      empty={null}
      value={item[part]}
      onChange={(value) => set({ [part]: value })}
    />
  );
  const hasRules = done.rules.length > 0;
  return (
    <div className={styles.frame}>
      <div
        className={`${styles.sides} ${columnsIn(item).length > 1 ? styles.wide : ''}`}
      >
        <div className={styles.side}>
          <div className={styles.want} data-fields>
            <div className={`${styles.two} ${styles.first}`}>
              {choice('kind', 'What do you want?', kind)}
              {choice('program', 'For', program)}
            </div>
            {isSum && (
              <div className={styles.two}>
                {choice('total', 'Which total', total)}
                {(item.total !== 'count' || item.add !== '') && (
                  <TextField
                    label={
                      item.total === 'average'
                        ? 'The numbers to average'
                        : 'The numbers to add up'
                    }
                    fieldId={`${item.id}-add`}
                    prompt="such as C2:C500"
                    limit={add.limit}
                    exact
                    value={item.add}
                    onChange={(value) => set({ add: value })}
                  />
                )}
              </div>
            )}
          </div>
          <Columns
            item={item}
            change={change}
            changeAll={changeAll}
            rows={rows}
          />
          <Rules item={item} done={done} change={change} rows={rows} />
          {!isSum && (
            <Empty item={item} done={done} set={set} change={change} />
          )}
          {!isSum && hasRules && <NotCovered item={now} done={done} />}
        </div>
        <div className={`${styles.side} ${styles.out}`}>
          {hasRules && <TryIt key={item.id} done={done} />}
          <Formula item={now} set={set} copy={copy} live={item} />
        </div>
      </div>
    </div>
  );
}
