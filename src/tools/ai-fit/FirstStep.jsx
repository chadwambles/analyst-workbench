import { useId, useRef } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { TextField } from '../../components/FormField.jsx';
import { skipSecondClick } from '../../components/skipSecondClick.js';
import { isSameText } from '../../lib/sheet/work.js';
import styles from './AiFit.module.css';
import { sheet } from './logic.js';
import { firstSteps, isAllAnswered, isNew } from './weigh.js';

// R10: a smaller first step, to write or to take from the suggestions under the field. They
// are under it, so the field never moves.
export default function FirstStep({ item, change, changeAll }) {
  const id = useId();
  const fieldRef = useRef(null);
  const steps = firstSteps(item);
  const use = (first, event) => {
    // Another suggestion can move under the pointer.
    skipSecondClick(event.nativeEvent);
    flushSync(() =>
      changeAll(
        (own) => ({ ...own, first }),
        item.first.trim() === ''
          ? 'First step filled in.'
          : 'First step replaced.',
        'first-step',
        true,
      ),
    );
    const field = fieldRef.current.querySelector('textarea');
    field.focus();
    field.setSelectionRange(first.length, first.length);
  };
  return (
    <section className={styles.first} aria-labelledby={id}>
      <h2
        id={id}
        className={styles.title}
        data-place="first-step"
        tabIndex={-1}
      >
        A smaller first step
      </h2>
      <div ref={fieldRef}>
        <TextField
          key={item.id}
          label="First step"
          prompt="such as: try it with 20 made-up emails"
          fieldId={`${item.id}-first`}
          value={item.first}
          limit={sheet.fields.first.limit}
          lineBreak=" "
          onChange={(first) => change((own) => ({ ...own, first }))}
        />
      </div>
      {steps.length === 0 ? (
        <p className={styles.small}>
          {isNew(item)
            ? 'Answer the questions, and suggestions come here.'
            : isAllAnswered(item)
              ? 'No suggestion fits these answers. Write your own.'
              : 'Answer the other questions, and suggestions come here.'}
        </p>
      ) : (
        <ul className={styles.steps} aria-label="Suggested first steps">
          {steps.map((text) => (
            <li key={text}>
              <span>{text}</span>
              {!isSameText(text, item.first) && (
                <Button
                  variant="small"
                  aria-label={`Use this: ${text}`}
                  onClick={(event) => use(text, event)}
                >
                  Use this
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
