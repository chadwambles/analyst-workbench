import { useRef, useState } from 'react';
import AddSeveral from '../../components/AddSeveral.jsx';
import Button from '../../components/Button.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import { PLACE, useRowPlaces } from '../../lib/useRowPlaces.js';
import { GOES_TO, KINDS } from './choices.js';
import styles from './FactList.module.css';
import { FACT_LIMIT, FACT_LIMITS, isFull } from './logic.js';
import { gets } from './versions.js';

const NOT_IN_VERSION = 'Not in this version';

// R3. The columns, for a list of this many facts.
const columnsFor = (count) => [
  {
    part: PLACE,
    label: 'Place',
    size: 'number',
    options: Array.from({ length: count }, (_, i) => [`${i + 1}`, `${i + 1}`]),
  },
  {
    part: 'text',
    label: 'Fact',
    prompt: 'what is true?',
    limit: FACT_LIMITS.text,
  },
  {
    part: 'kind',
    label: 'Kind',
    // It can be changed, and not emptied.
    options: ({ kind }) => [
      ['', 'Choose', Boolean(kind)],
      ...Object.entries(KINDS),
    ],
  },
  { part: 'goesTo', label: 'Who gets it', options: GOES_TO },
  {
    part: 'sponsor',
    label: 'What it means for the sponsor',
    below: true,
    prompt: (fact) =>
      gets(fact, 'sponsor')
        ? 'money, dates, customers or risk?'
        : NOT_IN_VERSION,
    limit: FACT_LIMITS.sponsor,
  },
  {
    part: 'team',
    label: 'What it means for the team',
    below: true,
    prompt: (fact) =>
      gets(fact, 'team') ? 'what do they do with it?' : NOT_IN_VERSION,
    limit: FACT_LIMITS.team,
  },
];

// The facts of a readout. pasted: the text in the box for adding several, or
// undefined while it is closed. onPaste gets each change to it.
// onMove gets the id of a fact and the number it should have.
// onAddSeveral gets the pasted text, and returns a problem in words or null.
export default function FactList({
  readout,
  newId,
  pasted,
  onPaste,
  onAdd,
  onAddSeveral,
  onChange,
  onMove,
  onDelete,
}) {
  const { facts } = readout;
  const isOpen = pasted !== undefined;
  const listRef = useRef(null);
  const places = useRowPlaces(facts, listRef, onMove);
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
    <section
      ref={listRef}
      className={styles.list}
      aria-label="The facts"
      onKeyDown={places.onKeyDown}
      onPointerDown={places.onPointerDown}
      onBlur={places.onBlur}
    >
      <h2 className={styles.heading}>The facts</h2>
      <p className={styles.hint}>
        Write what you can show, with a number if you have one. Put the most
        important fact first.
      </p>
      <p className={styles.hint}>
        Write a role, not a name. People forward readouts.
      </p>
      <ChecksTable
        wide
        name="The facts"
        item="fact"
        checks={places.placed}
        columns={columnsFor(facts.length)}
        focusPart="text"
        newId={newId}
        full={
          isFull(readout) &&
          `This readout is full. The limit is ${FACT_LIMIT} facts. Split it into two readouts.`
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
          onClick={openPaste}
        >
          Add several at once
        </Button>
      </ChecksTable>
      {isOpen && (
        <AddSeveral
          items="facts"
          hint="A plain list is fine. From a spreadsheet, copy up to five columns in this order: fact, kind, who gets it, what it means for the sponsor, what it means for the team."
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
