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
    const column = { part, limit, start, ...looks };
    if (looks.applies) column.applies = (row) => looks.applies(row, item);
    if (choices) {
      // Without a first value it says "Choose", which goes out of sight after
      // a choice that can't be emptied again.
      const words = Object.entries(choices);
      column.options = (row) =>
        start
          ? words
          : [
              ['', empty, row[part] !== '' && !looks.canEmpty],
              ...words.filter(
                ([value]) =>
                  value === row[part] ||
                  (looks.only?.(value, row, item) ?? true),
              ),
            ];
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

// One table of an item. view: { heading, hints, columns: { [part]: how it looks,
// see ChecksTable }, in the order they show, or a function that gets the item and
// returns that. applies also gets the item. pasteHint, inOrder and main: see
// ChecksTable. addWords too. only(value, row, item): whether a row may have that choice.
// ChecksTable also has question, which gets the item and its rows too, and onAct.
// covered: see ChecksTable. place: a name that "Go to" finds the heading by.
// rowActions: see ChecksTable, but isShown also gets the item, and run(item, id) gives
// { item, message, goTo }, or { problem } in words. more: { words, isShown(item), change(item),
// message } for one more button, that changes many rows at once }. newPart: the part to go on with in a new row, or its first.
// pasted: the text in the box for adding several, or undefined while it is closed.
export default function SheetTable({
  sheet,
  item,
  table,
  view,
  newId,
  newPart,
  pasted,
  onPaste,
  onAdd,
  onAddSeveral,
  onChangeAll,
  onChange,
  onMove,
  onAct,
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
      <h2
        className={styles.heading}
        data-place={view.place}
        tabIndex={view.place && -1}
      >
        {view.heading}
      </h2>
      {view.hints?.map((hint) => (
        <p key={hint} className={styles.hint}>
          {hint}
        </p>
      ))}
      <ChecksTable
        main={view.main}
        covered={view.covered}
        name={view.heading}
        item={names.item}
        checks={places.placed}
        columns={columnsFor(sheet, item, table, view)}
        focusPart={newPart ?? Object.keys(names.parts)[0]}
        newId={newId}
        full={
          isFull(sheet, item, table) &&
          `This is full. The limit is ${names.limit} ${names.items}.`
        }
        question={
          view.question && ((row) => view.question(row, item, places.placed))
        }
        addWords={view.addWords}
        rowActions={view.rowActions?.map(({ words, isShown, run }) => ({
          words,
          isShown: (row, index) => isShown(row, index, item),
          run: (id) => onAct((own) => run(own, id)),
        }))}
        onAct={view.onAct}
        onAdd={onAdd}
        onChange={(id, part, value, isAnswer) =>
          part === PLACE
            ? places.choose(id, value)
            : onChange(id, part, value, isAnswer)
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
        {view.more?.isShown(item) && (
          <Button
            variant="quiet"
            once
            onClick={() => {
              // The pressed button is about to go.
              pasteButton.current.focus();
              onChangeAll(view.more.change, view.more.message);
            }}
          >
            {view.more.words}
          </Button>
        )}
      </ChecksTable>
      {isOpen && (
        <AddSeveral
          items={names.items}
          hint={view.pasteHint}
          text={pasted}
          takeFocus={opened}
          isPrivate={columnsFor(sheet, item, table, view).some(
            (column) => column.isPrivate,
          )}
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
