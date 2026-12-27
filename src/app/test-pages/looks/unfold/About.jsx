import { useRef, useState } from 'react';
import { useAfterPress } from '../../../../lib/useAfterPress.js';
import styles from './About.module.css';
import { LabeledField } from './Field.jsx';
import { Arrow } from './Marks.jsx';
import parts from './parts.module.css';
import { keepStill, letterAt, putCursor } from './useUnfold.js';

// The fields of the vendor scorecard, as one row that opens in place. It starts
// open while a field in it is empty. focus and asked: a field that has to show, from
// useLookWork and from the bar at the bottom: { part, id }.
export default function About({ work, focus, asked }) {
  const { tool, item, fields, offered } = work;
  const [isOpen, setIsOpen] = useState(() =>
    fields.some(({ value }) => value.trim() === ''),
  );
  const [seen, setSeen] = useState({});
  if (seen.focus !== focus?.id || seen.asked !== asked?.id) {
    setSeen({ focus: focus?.id, asked: asked?.id });
    setIsOpen(true);
  }
  const boxRef = useRef(null);
  const nowhere = useRef(null);
  const afterPress = useAfterPress(nowhere);
  const filled = fields.filter(({ words, value }) => (words ?? value).trim());
  const wordsOf = ({ value, choices }) =>
    choices?.find(([one]) => one === value)?.[1] ?? value;
  const products = filled.filter(({ part }) => part.startsWith('product'));
  const others = filled.filter(({ part }) => !part.startsWith('product'));

  const fieldOf = (part) =>
    boxRef.current.querySelector(`[data-field-id="${item.id}-${part}"]`);
  const find = (part) => () =>
    boxRef.current.querySelector(`[data-words="${part}"]`) ??
    fieldOf(part) ??
    boxRef.current;

  function open(event) {
    if (!window.getSelection().isCollapsed) return;
    const pressed = event.target.closest('[data-words]');
    const part = pressed?.dataset.words ?? fields[0].part;
    const letter = pressed ? letterAt(event, pressed) : null;
    keepStill(find(part), () => setIsOpen(true));
    putCursor(fieldOf(part), letter);
  }
  function close() {
    setIsOpen(false);
    boxRef.current.querySelector('button').focus();
  }

  const word = (field, index, all) => (
    <span key={field.part}>
      <span data-words={field.part} data-own>
        {wordsOf(field)}
      </span>
      {index < all.length - 1 ? ', ' : ''}
    </span>
  );

  return (
    <section aria-labelledby="unfold-about">
      <h2 id="unfold-about" className={styles.heading}>
        {tool.fieldsHeading}
      </h2>
      <div
        ref={boxRef}
        className={`${styles.row} ${isOpen ? styles.open : styles.closed}`}
        data-on-wash={isOpen || undefined}
        data-fields
        onClick={(event) => {
          if (!isOpen) open(event);
        }}
        onKeyDown={({ key, target, defaultPrevented }) => {
          if (key !== 'Escape' || defaultPrevented) return;
          // In a field, Escape puts back what was there, as it does today.
          if (!target.matches('textarea')) close();
        }}
        onBlur={({ currentTarget, relatedTarget }) => {
          if (currentTarget.contains(relatedTarget)) return;
          afterPress(() => {
            if (!currentTarget.contains(document.activeElement)) work.leave();
          });
        }}
      >
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={isOpen}
          aria-label={tool.fieldsHeading}
          onClick={(event) => {
            if (!isOpen) return;
            event.stopPropagation();
            close();
          }}
        >
          <Arrow isOpen={isOpen} />
        </button>
        {!isOpen && (
          <p className={styles.words}>
            {products.map(word)}
            {products.length > 0 && others.length > 0 && '. '}
            {others.map((field) => (
              <span key={field.part}>
                <span data-words={field.part} data-own>
                  {wordsOf(field)}
                </span>
                {'. '}
              </span>
            ))}
            {filled.length === 0 && fields.map(({ label }) => label).join(', ')}
          </p>
        )}
        {isOpen && (
          <div className={styles.fields}>
            {fields.map((field, index) => (
              <LabeledField
                key={field.part}
                fieldId={`${item.id}-${field.part}`}
                className={styles[field.part] ?? styles.product}
                cell={{ ...field, words: wordsOf(field) }}
                onChange={(value) => work.changeField(field.part, value)}
                data-index={index}
              />
            ))}
            {offered && (
              <div className={styles.offer}>
                <button
                  type="button"
                  className={parts.button}
                  onClick={() => work.openField(offered.part)}
                >
                  {offered.words}
                </button>
              </div>
            )}
            <div className={styles.end}>
              <button type="button" className={parts.button} onClick={close}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
