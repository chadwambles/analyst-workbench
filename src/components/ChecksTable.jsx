import { memo, useLayoutEffect, useRef } from 'react';
import Button from './Button.jsx';
import styles from './ChecksTable.module.css';
import GrowingField from './GrowingField.jsx';
import pillStyles from './Pill.module.css';

// Whether two objects have the same values under the same names.
const isSame = (a, b) =>
  a === b ||
  (Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((name) => Object.is(a[name], b[name])));
// The choices of a dropdown are made again for each letter that is typed.
const isSameColumn = (a, b) =>
  isSame({ ...a, options: null }, { ...b, options: null }) &&
  (a.options === b.options ||
    (typeof a.options === 'object' &&
      JSON.stringify(a.options) === JSON.stringify(b.options)));

// A row is drawn again only when something in it changed, or typing gets slow in
// a table with hundreds of rows.
const areSameRow = (before, after) =>
  isSame(before.check, after.check) &&
  before.columns.length === after.columns.length &&
  before.columns.every((one, index) =>
    isSameColumn(one, after.columns[index]),
  ) &&
  isSame(
    { ...before, check: null, columns: null },
    { ...after, check: null, columns: null },
  );

// on: a ref with what to do for { change, choose, remove }, always the latest.
const Row = memo(function Row({
  check,
  index,
  item,
  kinds,
  columns,
  focusPart,
  isNew,
  canDelete,
  on,
}) {
  return (
    <tr role="row">
      {kinds && (
        <td role="cell" className={styles.kindColumn}>
          <span
            className={`${pillStyles.pill} ${pillStyles[kinds[check.kind].color]} ${styles.kind}`}
          >
            <select
              className={styles.select}
              aria-label={`Kind, ${item} ${index + 1}`}
              value={check.kind}
              onChange={(event) =>
                on.current.change(check.id, 'kind', event.target.value)
              }
            >
              {Object.entries(kinds).map(([kind, { words }]) => (
                <option key={kind} value={kind}>
                  {words}
                </option>
              ))}
            </select>
          </span>
        </td>
      )}
      {columns.map(
        ({
          part,
          label,
          prompt,
          limit,
          onLeave,
          lineBreak,
          options,
          exact,
          narrow,
          size,
          below,
        }) => {
          const cell = {
            role: 'cell',
            className: `${narrow ? styles.narrow : ''} ${options ? styles.choiceColumn : ''} ${size ? styles[size] : ''} ${below ? styles.below : ''}`,
            'data-label': below ? label : undefined,
          };
          const change = (text) => on.current.change(check.id, part, text);
          if (options) {
            const choices =
              typeof options === 'function' ? options(check) : options;
            return (
              <td key={part} {...cell}>
                <span className={`${styles.kind} ${styles.choice}`}>
                  <select
                    className={`${styles.select} ${check[part] === '' ? styles.empty : ''}`}
                    data-field-id={`${check.id}-${part}`}
                    autoFocus={part === focusPart && isNew}
                    aria-label={`${label}, ${item} ${index + 1}`}
                    value={check[part]}
                    onChange={(event) =>
                      on.current.choose(check.id, part, event.target)
                    }
                  >
                    {(Array.isArray(choices)
                      ? choices
                      : Object.entries(choices)
                    ).map(([value, words, isGone = false]) => (
                      <option
                        key={value}
                        value={value}
                        disabled={isGone}
                        hidden={isGone}
                      >
                        {words}
                      </option>
                    ))}
                  </select>
                </span>
              </td>
            );
          }
          return (
            <td key={part} {...cell}>
              <GrowingField
                fieldId={`${check.id}-${part}`}
                className={styles.cell}
                label={`${label}, ${item} ${index + 1}`}
                value={check[part]}
                prompt={typeof prompt === 'function' ? prompt(check) : prompt}
                limit={limit}
                autoFocus={part === focusPart && isNew}
                lineBreak={lineBreak}
                exact={exact}
                onChange={change}
                onLeave={onLeave && change}
              />
            </td>
          );
        },
      )}
      {canDelete && (
        <td role="cell" className={styles.deleteCell}>
          <Button
            variant="quiet"
            once
            aria-label={`Delete ${item} ${index + 1}`}
            onClick={() => on.current.remove(check.id, index)}
          >
            Delete
          </Button>
        </td>
      )}
    </tr>
  );
}, areSameRow);

// A table of checks or cases, in the tool's own words.
//
// name: what the table is called. item: one row in words, such as "check".
// checks: [{ id, kind, ...parts }].
// kinds: { [kind]: { words, color } }, in the order they are offered. Without
// it there is no Kind column.
// columns: [{ part, label, prompt, limit, narrow, size, below, onLeave, lineBreak, exact }].
// One with options, as { [value]: words }, or as [value, words] in the order to
// offer them, is a dropdown. options can also be a function that gets the row, for
// choices that differ from row to row. An empty value means nothing is chosen yet.
// [value, words, true] is out of sight. Use it for "Choose" once there is a choice,
// because Safari misses a choice when the others move up. See ChoiceField.
// below: true for a column that moves to a second line of the row when a wide
// screen has no room for all of them. The last ones, so that the order stays.
// size: of a dropdown, 'number' for a short one, 'long' for whole sentences, or
// 'line' for a dropdown with whole sentences, 'even' for as much room as a column of text gets.
// prompt is text, or a function that gets the row and returns it. narrow: for
// short text. onLeave: true for a cell that changes only when the visitor leaves it.
// lineBreak: what a pasted line break turns into.
// exact: see GrowingField. wide: 'one' for a table with one column, 'less' for one with short columns and dropdowns,
// true for one with more columns than most, or
// 'more' for one with four or more of text beside its dropdowns. 'few' for one with
// two columns or so. 'pairs' for one with more columns than fit, where those below
// are a dropdown of size 'longer' and its text, again and again: two pairs to a line.
// full: why no more rows can be added, or nothing.
// newId: a row just added, so a cell of it is ready to type in: the first one,
// or the one for focusPart.
// onChange gets the row's id, the part that changed and its new value.
// children: more buttons beside the one that adds a row.
// onDelete is optional. Without it there are no Delete buttons.
//
// The roles are written out because a browser no longer sees a table in rows
// that have two lines.
export default function ChecksTable({
  name,
  item,
  checks,
  kinds,
  columns,
  newId,
  focusPart = columns[0].part,
  wide,
  full,
  children,
  onAdd,
  onChange,
  onDelete,
}) {
  const hasBelow = columns.some(({ below }) => below);
  const bodyRef = useRef(null);
  const addRef = useRef(null);
  const deletedRow = useRef(null);
  const pressing = useRef(false);
  const chosen = useRef(null); // The last dropdown that was changed.
  const on = useRef(null);
  useLayoutEffect(() => {
    on.current = {
      change: onChange,
      choose(id, part, select) {
        chosen.current = { id, select };
        onChange(id, part, select.value);
      },
      remove(id, index) {
        deletedRow.current = index;
        onDelete(id);
      },
    };
  });

  // The pressed button is gone after a delete, so focus moves to a neighbor.
  useLayoutEffect(() => {
    if (deletedRow.current === null) return;
    const buttons = bodyRef.current?.querySelectorAll('button') ?? [];
    const next = buttons[Math.min(deletedRow.current, buttons.length - 1)];
    deletedRow.current = null;
    (next ?? addRef.current).focus();
  }, [checks]);

  // A choice can take its own column away, so focus moves to the next cell.
  useLayoutEffect(() => {
    const { id, select } = chosen.current ?? {};
    chosen.current = null;
    if (!select || select.isConnected) return;
    const index = checks.findIndex((check) => check.id === id);
    bodyRef.current?.rows[index]?.querySelector('select, textarea')?.focus();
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
          className={`${styles.scroll} ${wide === 'pairs' ? styles.twoLinesAlways : ''}`}
          onFocus={showWholeCell}
          onPointerDown={() => {
            pressing.current = true;
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
        >
          <table
            className={`${styles.table} ${wide === true || wide === 'more' ? styles.wide : ''} ${wide === 'more' ? styles.wider : ''} ${wide === 'pairs' ? styles.pairs : ''} ${wide === 'less' ? styles.snug : ''} ${wide === 'few' ? styles.few : ''} ${wide === 'one' ? styles.one : ''} ${hasBelow ? styles.twoLines : ''}`}
            role="table"
            aria-label={name}
            data-fields
          >
            <thead role="rowgroup">
              <tr role="row">
                {kinds && (
                  <th
                    scope="col"
                    role="columnheader"
                    className={styles.kindColumn}
                  >
                    Kind
                  </th>
                )}
                {columns.map(
                  ({ part, label, narrow, size, options, below }) => (
                    <th
                      key={part}
                      scope="col"
                      role="columnheader"
                      className={`${styles.textColumn} ${narrow ? styles.narrow : ''} ${options ? styles.choiceColumn : ''} ${size ? styles[size] : ''} ${below ? styles.below : ''}`}
                    >
                      {label}
                    </th>
                  ),
                )}
                {onDelete && (
                  <th
                    scope="col"
                    role="columnheader"
                    className={styles.deleteColumn}
                  >
                    <span className={styles.unseen}>Delete</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody ref={bodyRef} role="rowgroup">
              {checks.map((check, index) => (
                <Row
                  key={check.id}
                  check={check}
                  index={index}
                  item={item}
                  kinds={kinds}
                  columns={columns}
                  focusPart={focusPart}
                  isNew={check.id === newId}
                  canDelete={Boolean(onDelete)}
                  on={on}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={styles.buttons}>
        <Button
          ref={addRef}
          variant="quiet"
          disabled={Boolean(full)}
          onClick={onAdd}
        >
          Add {/^[aeiou]/.test(item) ? 'an' : 'a'} {item}
        </Button>
        {children}
      </div>
      {full && <p className={styles.full}>{full}</p>}
    </div>
  );
}
