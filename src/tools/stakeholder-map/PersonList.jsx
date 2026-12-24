import { useRef, useState } from 'react';
import AddSeveral from '../../components/AddSeveral.jsx';
import Button from '../../components/Button.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import { isFull, LIMITS, PEOPLE_LIMIT } from './logic.js';
import styles from './PersonList.module.css';
import { CHOICES } from './values.js';

const typed = (part, label, prompt) => ({
  part,
  label,
  prompt,
  limit: LIMITS[part],
});
const level = (part, label) => ({
  part,
  label,
  narrow: true,
  options: [['', 'Choose'], ...CHOICES[part]],
});

const COLUMNS = [
  typed('name', 'Person', 'who does this touch?'),
  level('influence', 'Influence'),
  level('interest', 'Interest'),
  typed('belief', 'What you believe', 'what do you think is true?'),
  typed('test', 'How to test it', 'what would show you are wrong?'),
  { part: 'result', label: 'Result', options: CHOICES.result },
  typed('found', 'What you found', 'what showed it?'),
];

// The people on a map. pasted: the text in the box for adding several, or
// undefined while it is closed. onPaste gets each change to it.
// onAddSeveral gets the pasted text, and returns a problem in words or null.
export default function PersonList({
  map,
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
    <section ref={listRef} className={styles.list} aria-label="People">
      <h2 className={styles.heading}>People</h2>
      <p className={styles.hint}>
        Influence: can they stop this, or make it happen? Interest: how much do
        they care, or how much does it change for them?
      </p>
      <p className={styles.hint}>
        Write a role, not a name, and nothing you would not say to them. Notes
        like these get passed on.
      </p>
      <ChecksTable
        wide="more"
        name="People"
        item="person"
        checks={map.people}
        columns={COLUMNS}
        newId={newId}
        full={
          isFull(map) &&
          `A map has ${PEOPLE_LIMIT} people at most, and this one is full.`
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
          items="people"
          hint="A plain list is fine. From a spreadsheet, copy up to seven columns in this order: person, influence, interest, belief, test, result, found."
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
