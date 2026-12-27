import { useRef, useState } from 'react';
import AddSeveral from '../../components/AddSeveral.jsx';
import Button from '../../components/Button.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import styles from '../../components/SheetTool.module.css';
import { LIMITS } from './logic.js';

const WORDS = {
  requirement: {
    heading: 'Requirements',
    label: 'Requirement',
    prompt: 'what was asked for?',
    extra: {
      part: 'leftOut',
      label: 'Left out because',
      prompt: 'optional',
      waits: true,
    },
  },
  story: {
    heading: 'Stories',
    label: 'Story',
    prompt: 'what will be built?',
    extra: { part: 'links', label: 'For requirement', prompt: 'such as R1' },
  },
  test: {
    heading: 'Tests',
    label: 'Test',
    prompt: 'what is tested?',
    extra: { part: 'links', label: 'Checks', prompt: 'such as S1' },
  },
};

// One of the three lists. pasted: the text in the box for adding several, or
// undefined while it is closed. onPaste gets each change to it.
// onAddSeveral gets the pasted text, and returns a problem in words or null.
export default function RowList({
  kind,
  rows,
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
  const { heading, label, prompt, extra } = WORDS[kind];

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
    <section ref={listRef} className={styles.section} aria-label={heading}>
      <h2 className={styles.heading}>{heading}</h2>
      <ChecksTable
        name={heading}
        item={kind}
        checks={rows}
        columns={[
          {
            part: 'reference',
            label: 'Reference',
            prompt: 'reference?',
            limit: LIMITS.reference,
            narrow: true,
            onLeave: true,
          },
          { part: 'text', label, prompt, limit: LIMITS.text },
          {
            ...extra,
            limit: LIMITS[extra.part],
            // As long as what it replaces, so nothing is cut off at the limit.
            lineBreak: extra.part === 'links' ? ',' : ' ',
          },
        ]}
        newId={newId}
        focusPart="text"
        onAdd={onAdd}
        onChange={onChange}
        onDelete={onDelete}
      >
        <Button
          ref={pasteButton}
          variant="quiet"
          aria-label={`Add several at once, ${heading.toLowerCase()}`}
          aria-expanded={isOpen}
          onClick={openPaste}
        >
          Add several at once
        </Button>
      </ChecksTable>
      {isOpen && (
        <AddSeveral
          items={heading.toLowerCase()}
          text={pasted}
          takeFocus={opened}
          onChange={onPaste}
          hint={`From a spreadsheet, copy up to three columns in this order: reference, ${kind}, ${extra.label.toLowerCase()}.`}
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
