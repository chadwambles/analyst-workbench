import { useEffect, useRef, useState } from 'react';
import AddSeveral from '../../components/AddSeveral.jsx';
import Button from '../../components/Button.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import { isFull, LIMITS, PEOPLE_LIMIT } from './logic.js';
import styles from './PersonList.module.css';
import { CHOICES } from './values.js';

const typed = (part, label, prompt, below) => ({
  part,
  below,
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
  typed('belief', 'What you believe', 'what do you think is true?', true),
  typed('test', 'How to test it', 'what would show you are wrong?', true),
  { part: 'result', label: 'Result', options: CHOICES.result, below: true },
  typed('found', 'What you found', 'what showed it?', true),
];

// On a phone the click comes this long after the touch at most.
const TOUCH_DELAY = 300;

// Calls back once a press outside the list is over. What the callback shows can
// move the page below the list, and a press would then miss its button.
function useAfterPress(listRef) {
  const isPressed = useRef(false);
  const waiting = useRef([]);
  useEffect(() => {
    const start = ({ target }) => {
      if (!listRef.current?.contains(target)) isPressed.current = true;
    };
    const end = ({ pointerType }) =>
      setTimeout(
        () => {
          isPressed.current = false;
          waiting.current.splice(0).forEach((call) => call());
        },
        pointerType === 'touch' ? TOUCH_DELAY : 0,
      );
    const events = [
      ['pointerdown', start],
      ['pointerup', end],
      ['pointercancel', end],
    ];
    events.forEach(([name, handle]) =>
      document.addEventListener(name, handle, true),
    );
    return () =>
      events.forEach(([name, handle]) =>
        document.removeEventListener(name, handle, true),
      );
  }, [listRef]);
  return (call) => {
    if (isPressed.current) waiting.current.push(call);
    else call();
  };
}

// The people on a map. pasted: the text in the box for adding several, or
// undefined while it is closed. onPaste gets each change to it.
// onLeaveBelief gets the id of a person when the visitor leaves their belief.
// onAddSeveral gets the pasted text, and returns a problem in words or null.
export default function PersonList({
  map,
  newId,
  pasted,
  onPaste,
  onAdd,
  onAddSeveral,
  onChange,
  onLeaveBelief,
  onDelete,
}) {
  const isOpen = pasted !== undefined;
  const listRef = useRef(null);
  const afterPress = useAfterPress(listRef);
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

  function handleBlur({ target }) {
    const id = target.dataset.fieldId?.match(/^(.*)-belief$/)?.[1];
    if (id) afterPress(() => onLeaveBelief(id));
  }

  return (
    <section
      ref={listRef}
      className={styles.list}
      aria-label="People"
      onBlur={handleBlur}
    >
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
