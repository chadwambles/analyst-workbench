import { useRef } from 'react';
import { useAfterPress } from '../../../../lib/useAfterPress.js';
import { PLACE, useRowPlaces } from '../../../../lib/useRowPlaces.js';
import AddSeveral from './AddSeveral.jsx';
import { flushSync } from 'react-dom';
import parts from './parts.module.css';
import Row from './Row.jsx';
import styles from './Rows.module.css';
import rowStyles from './Row.module.css';
import { letterAt } from './useUnfold.js';
import { toolWords } from './words.js';

const upper = (text) => text[0].toUpperCase() + text.slice(1);

// The table: the headings, the rows, and what adds more. unfold: from useUnfold.
export default function Rows({ work, toolId, unfold, listRef, isPhone }) {
  const { tool, item, rows, columns } = work;
  const { words } = tool;
  const { details, full } = toolWords[toolId];
  const nowhere = useRef(null);
  // What goes when the visitor leaves a row must not move what they press.
  const afterPress = useAfterPress(nowhere);
  const lastPress = useRef('');
  const places = useRowPlaces(rows, listRef, work.moveRow);
  const numbers = rows.map((_, index) => [`${index + 1}`, `${index + 1}`]);
  const heads = columns.filter(
    ({ part, product }) => !details.includes(part) && !product,
  );
  const products = columns.filter(({ part }) => part.startsWith('score'));

  function open(row, part, event) {
    // The visitor came back to a row that had not closed yet.
    if (!event) return unfold.openRow(row.id, null, { toField: false });
    const isKey = event.detail === 0;
    if (part) {
      const pressed = event.target.closest('[data-part]');
      const own = pressed?.querySelector('[data-words]');
      const cell = row.cells.find((one) => one.part === part);
      const letter = cell.choices ? null : letterAt(event, own);
      unfold.openRow(row.id, part, { letter });
      if (!cell.choices) return undefined;
      const field = listRef.current.querySelector(
        `[data-field-id="${row.id}-${part}"]`,
      );
      // One press shows the choices, as it does in an open row. Not every browser
      // can, and then the dropdown only has the focus.
      try {
        field.showPicker();
      } catch {
        return undefined;
      }
      return undefined;
    }
    // A finger on the number wants to read. The keyboard of a phone would cover
    // half of it.
    const isTouch = !isKey && lastPress.current === 'touch';
    return unfold.openRow(row.id, columns[0].part, {
      toField: !isTouch,
      isWhole: isKey,
    });
  }

  function remove(row, index) {
    flushSync(() => work.deleteRow(row.id));
    const left = [...listRef.current.querySelectorAll('[data-row]')];
    const next = left[index] ?? left.at(-1);
    (
      next?.querySelector('[data-words="number"]') ??
      listRef.current.querySelector('[data-add]')
    )?.focus();
  }

  return (
    <section
      ref={listRef}
      aria-labelledby="unfold-rows"
      data-products={
        toolId === 'vendor-scorecard' ? products.length : undefined
      }
      onPointerDownCapture={({ pointerType }) => {
        lastPress.current = pointerType;
      }}
      onKeyDown={places.onKeyDown}
      onPointerDown={places.onPointerDown}
      onBlur={places.onBlur}
    >
      <h2 id="unfold-rows" className={styles.heading}>
        {tool.heading}
      </h2>
      {tool.hints.map((hint) => (
        <p key={hint} className={parts.small}>
          {hint}
        </p>
      ))}
      {rows.length > 0 && (
        <div role="table" aria-label={tool.heading} className={styles.table}>
          <div
            role="row"
            data-tool={toolId}
            className={isPhone ? parts.unseen : rowStyles.head}
          >
            <span role="columnheader" aria-label="Number" />
            {heads.map(({ part, label }) => (
              <span key={part} role="columnheader">
                {label}
              </span>
            ))}
            {products.map(({ part, product }) => (
              <span key={part} role="columnheader" data-own>
                {product}
              </span>
            ))}
          </div>
          {rows.map((row, index) => (
            <Row
              key={row.id}
              row={row}
              item={item}
              toolId={toolId}
              name={upper(words.row)}
              isPhone={isPhone}
              isOpen={unfold.open === row.id}
              isLeft={unfold.left.includes(row.id)}
              place={
                work.moveRow && {
                  part: PLACE,
                  label: `Place of ${words.row} ${row.number}`,
                  value: places.placed[index][PLACE],
                  words: places.placed[index][PLACE],
                  choices: numbers,
                }
              }
              onPlace={places.choose}
              onOpen={(part, event) => open(row, part, event)}
              onClose={() => unfold.closeRow(row.id)}
              onChange={work.changeRow}
              onDelete={() => remove(row, index)}
              onLeave={(element) =>
                afterPress(() => {
                  // They may be back, or only in another program.
                  if (!element.contains(document.activeElement)) work.leave();
                })
              }
            />
          ))}
        </div>
      )}
      <AddSeveral
        words={words}
        hint={tool.pasteHint}
        isFirst={rows.length === 0}
        problem={
          work.isFull &&
          (full ?? `This is full. The limit is ${tool.limit} ${words.rows}.`)
        }
        onAddOne={work.addRow}
        onAdd={work.addSeveral}
      />
    </section>
  );
}
