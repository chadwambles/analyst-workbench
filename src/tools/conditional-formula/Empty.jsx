import { useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { TextField } from '../../components/FormField.jsx';
import Sign from '../../components/Sign.jsx';
import { newId } from '../../lib/ids.js';
import { isFilled, isFull, newRow } from '../../lib/sheet/work.js';
import styles from './ConditionalFormula.module.css';
import { emptyGets } from './cover.js';
import { sheet } from './logic.js';

const { keep } = sheet.fields;

// R11: an empty cell counts as 0, and gets an answer that nobody meant.
export default function Empty({ item, done, set, change }) {
  const found =
    done.rules.length === item.rules.length ? emptyGets(done) : null;
  const isAsked = Boolean(found?.isSize);
  const hasRoom = !isFull(sheet, item, 'rules');
  // Nothing moves while somebody types a reason, so it counts once they leave the field.
  const [atFocus, setAtFocus] = useState(null);
  const isKept = atFocus ?? isFilled(item.keep);
  if (!found && !isKept && atFocus === null) return null;

  function handleAdd() {
    const id = newId();
    const row = newRow(sheet, 'rules', id, { [`op${found.at + 1}`]: 'blank' });
    flushSync(() => change((own) => ({ ...own, rules: [row, ...own.rules] })));
    const find = () => document.querySelector(`[data-field-id="${id}-answer"]`);
    if (!find())
      document.querySelector(`[data-row="${id}"] [data-number]`)?.click();
    find()?.focus();
  }

  if (!isAsked && !isKept && atFocus === null)
    return <p className={styles.small}>{found.words}</p>;
  return (
    <section className={styles.empty} aria-label="Empty cells" data-fields>
      <h3 className={styles.name}>Empty cells</h3>
      {found && (
        <p className={`${styles.found} ${isKept ? styles.kept : ''}`}>
          <Sign name="found" />
          <span>{found.words}</span>
        </p>
      )}
      {isAsked && !isKept && hasRoom && (
        <div className={styles.under}>
          <Button variant="quiet" once data-place="empty" onClick={handleAdd}>
            Add a rule for empty cells
          </Button>
        </div>
      )}
      <div
        className={styles.reason}
        onFocus={() => setAtFocus(isFilled(item.keep))}
        onBlur={() => setAtFocus(null)}
      >
        <TextField
          label="That's fine because"
          fieldId={`${item.id}-keep`}
          prompt="such as: nothing filled in means none in stock"
          limit={keep.limit}
          value={item.keep}
          onChange={(value) => set({ keep: value })}
        />
      </div>
    </section>
  );
}
