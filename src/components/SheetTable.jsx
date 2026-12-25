import { useRef, useState } from 'react';
import { cutText } from '../lib/cutText.js';
import { PLACE, useRowPlaces } from '../lib/useRowPlaces.js';
import { isFull } from '../lib/sheet/work.js';
import AddSeveral from './AddSeveral.jsx';
import Button from './Button.jsx';
import ChecksTable from './ChecksTable.jsx';
import styles from './SheetTool.module.css';

const inWords = (index, name) => {
  const words = `${index + 1}. ${name.trim()}`.trim();
  return words.length > 60 ? `${cutText(words, 60)}...` : words;
};

// The columns for ChecksTable: what the sheet holds, with how it looks.
function columnsFor(sheet, item, table, view) {
  const { parts } = sheet.tables[table];
  const shown =
    typeof view.columns === 'function' ? view.columns(item) : view.columns;
  const columns = Object.entries(shown).map(([part, look]) => {
    const { choices, rowOf, limit, start } = parts[part];
    const { empty = 'Choose', ...looks } = look;
    const column = { part, limit, ...looks };
    if (choices) {
      // Without a first value it says "Choose", which goes out of sight after
      // a choice that can't be emptied again.
      const words = Object.entries(choices);
      column.options = (row) =>
        start !== undefined
          ? words
          : [['', empty, row[part] !== '' && !looks.canEmpty], ...words];
    }
    if (rowOf) {
      const [name] = Object.keys(sheet.tables[rowOf].parts);
      column.options = [
        ['', empty],
        ...item[rowOf].map((row, index) => [row.id, inWords(index, row[name])]),
      ];
    }
    return column;
  });
  if (!view.inOrder) return columns;
  const numbers = item[table].map((_, index) => [
    `${index + 1}`,
    `${index + 1}`,
  ]);
  return [
    { part: PLACE, label: 'Place', size: 'number', options: numbers },
    ...columns,
  ];
}

// Where the work goes on in a new row: its text, or for a row that starts with
// dropdowns the first part that has nothing yet.
function focusIn(parts, rows, newId) {
  const row = rows.find(({ id }) => id === newId);
  const all = Object.keys(parts);
  if (!parts[all[0]].rowOf) return all[0];
  return all.find((part) => row?.[part] === '') ?? all[0];
}

// One table of an item. view: { heading, hints, columns: { [part]: how it looks,
// see ChecksTable }, in the order they show, or a function that gets the item and
// returns that, wide, pasteHint, inOrder, full }. pasted: the text in the box
// for adding several, or undefined while it is closed.
export default function SheetTable({
  sheet,
  item,
  table,
  view,
  newId,
  pasted,
  onPaste,
  onAdd,
  onAddSeveral,
  onChange,
  onMove,
  onDelete,
}) {
  const names = sheet.tables[table];
  const isOpen = pasted !== undefined;
  const boxRef = useRef(null);
  const places = useRowPlaces(item[table], boxRef, onMove);
  // Whether the box was just opened here. One that is still open from before
  // must not take the focus.
  const [opened, setOpened] = useState(false);
  const pasteButton = useRef(null);

  // Pressing it again goes back to the box, so what is in it stays.
  function openPaste() {
    if (isOpen) boxRef.current.querySelector('[data-paste]').focus();
    else {
      setOpened(true);
      onPaste('');
    }
  }

  function closePaste() {
    onPaste(undefined);
    pasteButton.current.focus();
  }

  return (
    <section
      ref={boxRef}
      className={styles.section}
      aria-label={view.heading}
      onKeyDown={places.onKeyDown}
      onPointerDown={places.onPointerDown}
      onBlur={places.onBlur}
    >
      <h2 className={styles.heading}>{view.heading}</h2>
      {view.hints?.map((hint) => (
        <p key={hint} className={styles.hint}>
          {hint}
        </p>
      ))}
      <ChecksTable
        wide={typeof view.wide === 'function' ? view.wide(item) : view.wide}
        name={view.heading}
        item={names.item}
        checks={places.placed}
        columns={columnsFor(sheet, item, table, view)}
        focusPart={focusIn(names.parts, item[table], newId)}
        newId={newId}
        full={
          isFull(sheet, item, table) &&
          `This is full: ${names.limit} ${names.items} is the most.`
        }
        onAdd={onAdd}
        onChange={(id, part, value) =>
          part === PLACE ? places.choose(id, value) : onChange(id, part, value)
        }
        onDelete={onDelete}
      >
        <Button
          ref={pasteButton}
          variant="quiet"
          aria-expanded={isOpen}
          aria-label={
            Object.keys(sheet.tables).length > 1
              ? `Add several at once, ${names.items}`
              : undefined
          }
          onClick={openPaste}
        >
          Add several at once
        </Button>
      </ChecksTable>
      {isOpen && (
        <AddSeveral
          items={names.items}
          hint={view.pasteHint}
          text={pasted}
          takeFocus={opened}
          onChange={onPaste}
          onAdd={(text) => {
            const problem = onAddSeveral(text);
            if (!problem) closePaste();
            return problem;
          }}
          onCancel={closePaste}
        />
      )}
    </section>
  );
}
