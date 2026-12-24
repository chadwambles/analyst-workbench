import { useRef, useState } from 'react';
import AddSeveral from '../../components/AddSeveral.jsx';
import Button from '../../components/Button.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import { isFull, LIMITS, OPTION_LIMIT } from './logic.js';
import styles from './OptionList.module.css';
import { CHOICES, METHODS } from './values.js';

const NAME = {
  part: 'name',
  label: 'Option',
  prompt: 'what could you do?',
  limit: LIMITS.name,
};
const WHY = {
  part: 'why',
  label: 'Why these scores',
  prompt: 'such as 40 of 200 answers asked for it',
  limit: LIMITS.why,
};
const WHY_BELOW = { ...WHY, below: true };
const typed = (part, label, prompt) => ({
  part,
  label,
  prompt,
  limit: LIMITS[part],
  narrow: true,
});
const choice = (part, label, narrow) => ({
  part,
  label,
  narrow,
  options: [['', 'Choose'], ...CHOICES[part]],
});

const COLUMNS = {
  rice: [
    NAME,
    typed('reach', 'Reach', 'such as 1200'),
    choice('impact', 'Impact'),
    choice('confidence', 'Confidence'),
    typed('effort', 'Effort', 'such as 1.5'),
    WHY_BELOW,
  ],
  wsjf: [
    NAME,
    choice('value', 'Value', true),
    choice('urgency', 'Urgency', true),
    choice('risk', 'Risk', true),
    choice('size', 'Job size', true),
    WHY_BELOW,
  ],
  moscow: [
    NAME,
    choice('group', 'Group'),
    typed('work', 'Effort', 'such as 5'),
    WHY,
  ],
};

const HINTS = {
  rice: 'Impact is for each person or event you reach. Effort is in person-months.',
  wsjf: 'Score one column at a time. Give the smallest a 1, then compare the rest with it.',
  moscow:
    'Effort can be in any unit, as long as it is the same for every option.',
};

const PASTE_HINT = {
  rice: 'six columns in this order: option, reach, impact, confidence, effort, why',
  wsjf: 'six columns in this order: option, value, urgency, risk, job size, why',
  moscow: 'four columns in this order: option, group, effort, why',
};

// The options of a ranking. pasted: the text in the box for adding several, or
// undefined while it is closed. onPaste gets each change to it.
// onAddSeveral gets the pasted text, and returns a problem in words or null.
export default function OptionList({
  ranking,
  newId,
  pasted,
  onPaste,
  onAdd,
  onAddSeveral,
  onChange,
  onDelete,
}) {
  const { method } = ranking;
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
    <section ref={listRef} className={styles.list} aria-label="Options">
      <h2 className={styles.heading}>Options</h2>
      <p className={styles.hint}>{HINTS[method]}</p>
      <ChecksTable
        wide={METHODS[method].parts.length > 2}
        name="Options"
        item="option"
        checks={ranking.options}
        columns={COLUMNS[method]}
        newId={newId}
        full={
          isFull(ranking) &&
          `A ranking has ${OPTION_LIMIT} options at most, and this one is full.`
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
          items="options"
          hint={`A plain list is fine. From a spreadsheet, copy up to ${PASTE_HINT[method]}.`}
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
