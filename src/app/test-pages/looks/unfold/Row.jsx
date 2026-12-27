import { useRef } from 'react';
import Field, { LabeledField } from './Field.jsx';
import { Arrow } from './Marks.jsx';
import parts from './parts.module.css';
import styles from './Row.module.css';
import { toolWords } from './words.js';

const isScore = ({ part }) => part.startsWith('score');
// "3, does it well" as "does it well".
const afterNumber = (words) => words.replace(/^\d, /, '');

// A cell of a closed row. Its words are cut after two lines.
function Words({ cell, children }) {
  // Most steps go to the next one. Those that go elsewhere stand out.
  const isUsual = cell.choices && cell.value === 'next';
  return (
    <span
      className={`${styles.words} ${cell.choices ? styles.chosen : ''} ${isUsual ? styles.usual : ''}`}
      data-part={cell.part}
    >
      <span
        className={styles.clamp}
        data-words={cell.part}
        data-own={cell.value && !isUsual ? true : undefined}
      >
        {children ?? cell.words}
      </span>
    </span>
  );
}

// The score and the proof of one product.
const pairsOf = (cells) =>
  cells
    .filter(isScore)
    .map((score) => [
      score,
      cells.find(({ part }) => part === score.part.replace('score', 'proof')),
    ]);

function ClosedCells({ cells }) {
  return (
    <>
      {cells
        .filter(({ product }) => !product)
        .map((cell) => (
          <div key={cell.part} role="cell" className={styles.cell}>
            {cell.isShown && <Words cell={cell} />}
          </div>
        ))}
      {pairsOf(cells).map(([score, proof]) => (
        <div
          key={score.part}
          role="cell"
          className={`${styles.cell} ${styles.pair}`}
        >
          <Words cell={score}>{score.value}</Words>
          <Words cell={proof} />
        </div>
      ))}
    </>
  );
}

function OpenCells({ cells, toField }) {
  return (
    <>
      {cells
        .filter(({ product }) => !product)
        .map((cell) => (
          <div key={cell.part} role="cell" className={styles.cell}>
            {cell.isShown && <Field {...toField(cell)} />}
          </div>
        ))}
      {pairsOf(cells).map(([score, proof]) => (
        <div
          key={score.part}
          role="cell"
          className={`${styles.cell} ${styles.pair}`}
        >
          <Field {...toField(score)} face={score.value || ' '} />
          <Field {...toField(proof)} />
          <span className={styles.scoreWords} aria-hidden="true">
            {score.words ? afterNumber(score.words) : 'Choose a score'}
          </span>
        </div>
      ))}
    </>
  );
}

// On a phone a closed row is its main words and one short line.
function PhoneCells({ row, item, words }) {
  const { cells } = row;
  const choices = words.main.map((part) =>
    cells.find((cell) => cell.part === part),
  );
  const main = choices.find(({ value }) => value.trim()) ?? choices[0];
  const short = words.short(row, item).filter((one) => one.words);
  return (
    <div role="cell" className={styles.cell}>
      {main.value.trim() ? (
        <Words cell={main} />
      ) : (
        <span className={styles.words} data-part={main.part}>
          <span className={parts.small} data-words={main.part}>
            {main.prompt}
          </span>
        </span>
      )}
      {short.length > 0 && (
        <span className={`${styles.short} ${parts.small}`}>
          {short.map(({ part, before, words: said }, index) => (
            <span
              key={part}
              data-part={part}
              className={before ? styles.named : undefined}
            >
              {before && `${before} `}
              <span data-words={part} data-own>
                {said}
              </span>
              {!before && index < short.length - 1 && !short[index + 1].before
                ? ', '
                : ' '}
            </span>
          ))}
        </span>
      )}
    </div>
  );
}

// One row of the work, closed or open. isLeft: the visitor has gone on to another
// row, and this one closes when there is room, see useUnfold.js. onOpen gets the
// part that was pressed and the press. place: the cell with the number of the row
// for a tool where rows can move.
export default function Row({
  row,
  item,
  toolId,
  name,
  place,
  isOpen,
  isLeft,
  isPhone,
  onOpen,
  onClose,
  onChange,
  onPlace,
  onDelete,
  onLeave,
}) {
  // What a field said when the cursor came. Escape puts that back first.
  const before = useRef('');
  const words = toolWords[toolId];
  const { id, number, cells } = row;
  const isUnfolded = isOpen || isLeft;
  const label = `${name} ${number}`;
  const details = cells.filter(
    ({ part, isShown }) => isShown && words.details.includes(part),
  );
  const main = cells.filter(({ part }) => !words.details.includes(part));
  const hidden = details.filter(({ value }) => value.trim()).length;
  const more = `${hidden} more ${hidden === 1 ? 'detail' : 'details'}`;
  const toField = (cell) => ({
    fieldId: `${id}-${cell.part}`,
    cell,
    onChange: (value) => onChange(id, cell.part, value),
  });

  const closed = {
    onClick(event) {
      // Words that were selected to copy them are no press.
      if (!window.getSelection().isCollapsed) return;
      const part = event.target.closest('[data-part]')?.dataset.part;
      onOpen(part ?? main[0].part, event);
    },
  };
  const open = {
    'data-fields': true,
    onFocus({ target }) {
      if (target.matches('textarea')) before.current = target.value;
      if (isLeft) onOpen(null);
    },
    onKeyDown({ key, target, nativeEvent }) {
      if (key !== 'Escape' || nativeEvent.isComposing) return;
      if (target.matches('textarea') && target.value !== before.current) {
        // GrowingField has just put it back.
        return;
      }
      onClose();
    },
    onBlur({ currentTarget, relatedTarget }) {
      if (!currentTarget.contains(relatedTarget)) onLeave(currentTarget);
    },
  };

  return (
    <div
      role="row"
      data-row={id}
      data-tool={toolId}
      className={`${styles.row} ${isOpen ? styles.open : ''} ${isUnfolded ? '' : styles.closed}`}
      data-on-wash={isOpen || undefined}
      data-left={isLeft || undefined}
      {...(isUnfolded ? open : closed)}
    >
      <div role="rowheader" className={styles.numberCell}>
        <button
          type="button"
          className={styles.number}
          data-words="number"
          aria-expanded={isUnfolded}
          aria-label={hidden > 0 && !isUnfolded ? `${label}, ${more}` : label}
          title={hidden > 0 && !isUnfolded ? more : undefined}
          onClick={(event) => {
            // What was pressed in here may be gone by the time the row hears it.
            event.stopPropagation();
            if (isUnfolded) onClose();
            else onOpen(null, event);
          }}
        >
          {number}
          {isUnfolded && <Arrow isOpen />}
          {!isUnfolded && hidden > 0 && (
            <span className={parts.small}>+{hidden}</span>
          )}
        </button>
      </div>
      {isUnfolded && isPhone && (
        <div role="cell" className={styles.stack}>
          {cells
            .filter(({ isShown }) => isShown)
            .map((cell) => (
              <LabeledField
                key={cell.part}
                {...toField(cell)}
                className={
                  ['chance', 'impact'].includes(cell.part) ? styles.half : ''
                }
              />
            ))}
        </div>
      )}
      {isUnfolded && !isPhone && <OpenCells cells={main} toField={toField} />}
      {!isUnfolded && !isPhone && <ClosedCells cells={main} />}
      {!isUnfolded && isPhone && <PhoneCells {...{ row, item, words }} />}
      {isUnfolded && (
        <div role="cell" className={styles.more}>
          {!isPhone &&
            details.map((cell) => (
              <LabeledField
                key={cell.part}
                {...toField(cell)}
                className={styles.detail}
              />
            ))}
          <div className={styles.actions}>
            {place && (
              <label className={styles.place}>
                <span className={parts.small}>Place</span>
                <Field
                  fieldId={`${id}-place`}
                  cell={place}
                  onChange={(value) => onPlace(id, value)}
                />
              </label>
            )}
            <button
              type="button"
              className={parts.button}
              aria-label={`Delete ${label.toLowerCase()}`}
              onClick={({ detail }) => detail <= 1 && onDelete()}
            >
              Delete
            </button>
            <button
              type="button"
              className={parts.button}
              aria-label={`Close ${label.toLowerCase()}`}
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
