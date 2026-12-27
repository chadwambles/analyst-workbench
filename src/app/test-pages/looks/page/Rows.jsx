import { useLayoutEffect, useRef } from 'react';
import { useAfterPress } from '../../../../lib/useAfterPress.js';
import { useRowPlaces } from '../../../../lib/useRowPlaces.js';
import { rankedRisks } from '../../../../tools/risk-log/logic.js';
import { NeedRow, RiskRow, StepRow } from './Row.jsx';
import Several from './Several.jsx';
import styles from './Rows.module.css';

const KINDS = {
  'risk-log': { Row: RiskRow },
  'vendor-scorecard': {
    Row: NeedRow,
    headings: ['Need', 'How much it matters'],
    grid: styles.needs,
  },
  'process-map': {
    Row: StepRow,
    headings: ['Step', 'Who does it', 'Next, or if yes'],
    grid: styles.steps,
  },
};

// The rows of an item, with the words above them and the buttons under them.
// onTypeWho sets { id, who } when the visitor starts typing who does a step, and
// takes it away when they have left the field. null for the other tools.
export default function Rows({
  toolId,
  work,
  isAddFilled,
  isPasting,
  onPasting,
  onTypeWho,
}) {
  const { tool, item, rows } = work;
  const { Row, headings, grid } = KINDS[toolId];
  const listRef = useRef(null);
  const afterPress = useAfterPress(listRef);
  const places = useRowPlaces(rows, listRef, work.moveRow ?? (() => {}));
  const high = new Set(
    toolId === 'risk-log'
      ? rankedRisks(item)
          .filter(({ level }) => level === 'High')
          .map(({ risk }) => risk.id)
      : [],
  );

  // The pressed button is gone after a delete, so the focus goes to its neighbor.
  const deleted = useRef(null);
  useLayoutEffect(() => {
    if (deleted.current === null) return;
    const buttons = listRef.current.querySelectorAll('[data-more]');
    const next = buttons[Math.min(deleted.current, buttons.length - 1)];
    deleted.current = null;
    (next ?? listRef.current.querySelector('[data-add]')).focus();
  }, [rows]);

  const typing = onTypeWho && {
    onFocus({ target }) {
      const id = target.dataset.fieldId?.match(/^(.*)-who$/)?.[1];
      if (id) onTypeWho({ id, who: target.value });
    },
  };

  return (
    <section
      ref={listRef}
      aria-labelledby="look-rows"
      {...typing}
      onKeyDown={places.onKeyDown}
      onPointerDown={places.onPointerDown}
      onBlur={(event) => {
        const { target } = event;
        const id = target.dataset.fieldId?.match(/^(.*)-who$/)?.[1];
        if (onTypeWho && id)
          afterPress(() => {
            if (document.activeElement === target) return;
            onTypeWho((now) => (now?.id === id ? null : now));
          });
        places.onBlur(event);
      }}
    >
      <h2 id="look-rows">{tool.heading}</h2>
      {tool.hints.map((hint) => (
        <p key={hint} className={styles.hint}>
          {hint}
        </p>
      ))}
      {headings && rows.length > 0 && (
        // Every field has its whole name of its own.
        <div className={`${styles.headings} ${grid}`} aria-hidden="true">
          {headings.map((words) => (
            <span key={words}>{words}</span>
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <ol className={styles.rows} data-fields>
          {rows.map((row, index) => (
            <Row
              key={row.id}
              row={row}
              grid={grid}
              item={tool.words.row}
              isHigh={high.has(row.id)}
              place={places.placed[index].place}
              count={rows.length}
              onPlace={(place) => places.choose(row.id, place)}
              onChange={(part, value) => work.changeRow(row.id, part, value)}
              onLeave={work.leave}
              onDelete={() => {
                deleted.current = index;
                work.deleteRow(row.id);
              }}
            />
          ))}
        </ol>
      )}
      <Several
        work={work}
        isAddFilled={isAddFilled}
        isOpen={isPasting}
        onOpen={onPasting}
      />
    </section>
  );
}
