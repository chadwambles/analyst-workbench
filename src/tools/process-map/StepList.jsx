import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import AddSeveral from '../../components/AddSeveral.jsx';
import Button from '../../components/Button.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import { useAfterPress } from '../../lib/useAfterPress.js';
import { END, isFilled, isQuestion, NEXT } from './flow.js';
import { isFull, LIMITS, STEP_LIMIT } from './logic.js';
import { END_WORDS, NEXT_WORDS } from './places.js';
import styles from './StepList.module.css';

const PLACE = 'place';
// After this long without another digit, a typed place is finished.
const TYPING_PAUSE = 900;

const shorten = (text) => (text.length > 60 ? `${text.slice(0, 60)}...` : text);
const listed = ({ name }, index) =>
  `${index + 1}.${isFilled(name) ? ` ${shorten(name.trim())}` : ''}`;

// R3. The columns, with the places that each step can go to.
function columnsFor(steps) {
  const places = steps.map((step, index) => [step.id, listed(step, index)]);
  const others = (step) => [
    [NEXT, NEXT_WORDS],
    [END, END_WORDS],
    ...places.filter(([id]) => id !== step.id),
  ];
  const numbers = steps.map((_, index) => [`${index + 1}`, `${index + 1}`]);
  return [
    { part: PLACE, label: 'Place', size: 'number', options: numbers },
    {
      part: 'name',
      label: 'Step',
      prompt: 'what happens?',
      limit: LIMITS.name,
    },
    {
      part: 'who',
      label: 'Who does it',
      narrow: true,
      prompt: 'which role or team?',
      limit: LIMITS.who,
    },
    {
      part: 'next',
      label: 'Next, or if yes',
      size: 'long',
      // It can be changed, and not emptied.
      options: (step) => [
        ...(step.next ? [] : [['', 'Choose']]),
        ...others(step),
      ],
    },
    {
      part: 'ifNo',
      label: 'If no',
      size: 'long',
      options: (step) => [
        ['', isQuestion(step) ? 'Choose' : 'Not a question'],
        ...others(step),
      ],
    },
  ];
}

// The steps of a map. pasted: the text in the box for adding several, or
// undefined while it is closed. onPaste gets each change to it.
// onMove gets the id of a step and the number it should have.
// onTypeWho sets { id, who } when the visitor starts typing who does a step, and
// takes it away when they have left the field.
// onAddSeveral gets the pasted text, and returns a problem in words or null.
export default function StepList({
  map,
  newId,
  pasted,
  onPaste,
  onAdd,
  onAddSeveral,
  onChange,
  onMove,
  onTypeWho,
  onDelete,
}) {
  const { steps } = map;
  const isOpen = pasted !== undefined;
  const listRef = useRef(null);
  const afterPress = useAfterPress(listRef);
  // Whether the box was just opened here. One that is still open from before
  // must not take the focus.
  const [opened, setOpened] = useState(false);
  const pasteButton = useRef(null);

  // Moving a row can take the focus out of it.
  const movedId = useRef(null);
  useLayoutEffect(() => {
    if (!movedId.current) return;
    listRef.current
      .querySelector(`[data-field-id="${movedId.current}-${PLACE}"]`)
      ?.focus();
    movedId.current = null;
  }, [steps]);

  // Moving a row makes the browser forget the digits typed so far, and 12 would
  // become 1. So a typed place waits: { id, place }.
  const [typed, setTyped] = useState(null);
  const isTyping = useRef(false);

  function finishTyping() {
    isTyping.current = false;
    if (!typed) return;
    setTyped(null);
    move(typed.id, typed.place);
  }

  // Without a new timer for every other change.
  const finish = useRef(finishTyping);
  useEffect(() => {
    finish.current = finishTyping;
  });
  useEffect(() => {
    if (!typed) return undefined;
    const timer = setTimeout(() => finish.current(), TYPING_PAUSE);
    return () => clearTimeout(timer);
  }, [typed]);

  function move(id, place, keepFocus = true) {
    if (keepFocus) movedId.current = id;
    onMove(id, Number(place));
  }

  function handleKeyDown({ target, key }) {
    if (!target.dataset.fieldId?.endsWith(`-${PLACE}`)) return;
    isTyping.current = /^\d$/.test(key);
    if (key === 'Enter') finishTyping();
  }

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
      aria-label="Steps"
      onKeyDown={handleKeyDown}
      onPointerDown={() => {
        isTyping.current = false;
      }}
      onFocus={({ target }) => {
        const id = target.dataset.fieldId?.match(/^(.*)-who$/)?.[1];
        if (id) onTypeWho({ id, who: target.value });
      }}
      onBlur={({ target }) => {
        if (target.dataset.fieldId?.endsWith('-who')) {
          const id = target.dataset.fieldId.slice(0, -'-who'.length);
          afterPress(() => {
            // The press may have been on a button that leads back here.
            if (document.activeElement === target) return;
            onTypeWho((now) => (now?.id === id ? null : now));
          });
        }
        if (!typed) return;
        setTyped(null);
        move(typed.id, typed.place, false);
      }}
    >
      <h2 className={styles.heading}>Steps</h2>
      <p className={styles.hint}>
        End a step with a question mark to make it a question. Ask it so the
        answer is yes or no.
      </p>
      <p className={styles.hint}>Write a role, not a name.</p>
      <ChecksTable
        wide="less"
        name="Steps"
        item="step"
        checks={steps.map((step, index) => ({
          ...step,
          [PLACE]: typed?.id === step.id ? typed.place : `${index + 1}`,
        }))}
        columns={columnsFor(steps)}
        focusPart="name"
        newId={newId}
        full={
          isFull(map) &&
          `A map has ${STEP_LIMIT} steps at most, and this one is full. Split the process into two maps.`
        }
        onAdd={onAdd}
        onChange={(id, part, value) => {
          if (part !== PLACE) return onChange(id, part, value);
          if (isTyping.current) setTyped({ id, place: value });
          else {
            setTyped(null);
            move(id, value);
          }
        }}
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
          items="steps"
          hint="A plain list is fine. From a spreadsheet, copy up to four columns in this order: step, who does it, next, if no. A number means a line in this box, so 2 is the second step you paste. Empty lines don't count."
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
