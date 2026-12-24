import { useRef, useState } from 'react';
import AddSeveral from '../../components/AddSeveral.jsx';
import Button from '../../components/Button.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import styles from './ColumnList.module.css';
import { COLUMN_LIMIT, isFull, LIMITS, NEEDED, TYPES } from './logic.js';

const ALLOWED_PROMPTS = {
  text: 'such as new, paid',
  number: 'such as 0 to 100',
  date: 'such as up to today',
  datetime: 'such as up to today',
  yesno: 'none for this type',
  other: 'none for this type',
};

const COLUMNS = [
  {
    part: 'name',
    label: 'Column',
    prompt: 'name?',
    limit: LIMITS.name,
    exact: true,
  },
  { part: 'type', label: 'Type', options: TYPES },
  { part: 'needed', label: 'Needed', options: NEEDED },
  {
    part: 'allowed',
    label: 'Allowed values',
    below: true,
    prompt: ({ type }) => ALLOWED_PROMPTS[type],
    limit: LIMITS.allowed,
    // As long as what it replaces, so nothing is cut off at the limit.
    lineBreak: ',',
    exact: true,
  },
  {
    part: 'foundIn',
    label: 'Found in',
    below: true,
    prompt: 'such as customers.id',
    limit: LIMITS.foundIn,
    exact: true,
  },
  {
    part: 'notChecked',
    label: 'Not checked because',
    below: true,
    prompt: 'optional',
    limit: LIMITS.notChecked,
  },
];

// The columns of a table. pasted: the text in the box for adding several, or
// undefined while it is closed. onPaste gets each change to it.
// onAddSeveral gets the pasted text, and returns a problem in words or null.
export default function ColumnList({
  table,
  newId,
  pasted,
  onPaste,
  onAdd,
  onAddSeveral,
  onChange,
  onDelete,
}) {
  const isOpen = pasted !== undefined;
  const listRef = useRef(null);
  // Whether the box was just opened here. One that is still open from before
  // must not take the focus.
  const [opened, setOpened] = useState(false);
  const pasteButton = useRef(null);

  // Pressing it again goes back to the box, so what is in it stays.
  function openPaste() {
    if (isOpen) listRef.current.querySelector('[data-paste]').focus();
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
    <section ref={listRef} className={styles.list} aria-label="Columns">
      <h2 className={styles.heading}>Columns</h2>
      <p className={styles.hint}>
        A Key is never empty, and never the same in two rows.
      </p>
      <ChecksTable
        wide
        name="Columns"
        item="column"
        checks={table.columns}
        columns={COLUMNS}
        newId={newId}
        full={
          isFull(table) &&
          `A table has ${COLUMN_LIMIT} columns at most, and this one is full.`
        }
        onAdd={onAdd}
        onChange={onChange}
        onDelete={onDelete}
      >
        <Button
          ref={pasteButton}
          variant="quiet"
          aria-expanded={isOpen}
          onClick={openPaste}
        >
          Add several at once
        </Button>
      </ChecksTable>
      {isOpen && (
        <AddSeveral
          items="columns"
          hint="From a spreadsheet, copy up to six columns in this order: name, type, needed, allowed values, found in, not checked because. Or paste a CREATE TABLE statement."
          text={pasted}
          takeFocus={opened}
          onChange={onPaste}
          onAdd={(text) => {
            const reason = onAddSeveral(text);
            if (!reason) closePaste();
            return reason;
          }}
          onCancel={closePaste}
        />
      )}
    </section>
  );
}
