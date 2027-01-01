import { useId, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from './Button.jsx';
import { ChoiceField, TextField } from './FormField.jsx';
import Sign from './Sign.jsx';
import styles from './SheetTool.module.css';

// A group of fields of an item. view: { heading, hint, rows: [[part, ...]] }, where
// a row of two sits side by side when there is room. parts: { [part]: { label,
// hint, prompt, problem(item), settle(text), isShown(item),
// applies(item) } }. isShown hides a field with what is in it, and applies only an empty one.
// hint can be a function of the item. offer(item): { words, value } or null, a button under the field that fills it. A choice can have
// empty, the words for nothing chosen, canEmpty to go back to that, and choices, for
// longer words than the files have. view.folds: once all is filled in but what is optional,
// the section is one line that opens. When something else is needed later, it stays folded,
// so nothing moves under the pointer, and the NextBar opens it. A field that is being typed in stays, also when it
// would not show any more, and a row of two stays a row. The field goes at the first change
// after that, and not at once, because then a press would miss the button that moves.
export default function SheetFields({ sheet, item, view, parts, onChange }) {
  // The field that had the focus last: { id, item }, with item as it was when the
  // focus left, or null while it is there.
  const [last, setLast] = useState(null);
  const isFilled = (part) => item[part].trim() !== '';
  const show = (part) => {
    const { choices, start, limit } = sheet.fields[part];
    const { problem, settle, hint, label, prompt, empty, canEmpty } =
      parts[part];
    const shared = {
      label,
      value: item[part],
      fieldId: `${item.id}-${part}`,
      onChange: (value) => onChange(part, value),
    };
    if (choices)
      return (
        <ChoiceField
          key={part}
          {...shared}
          choices={parts[part].choices ?? choices}
          // One that starts with a choice is never empty.
          empty={start ? null : empty}
          canEmpty={canEmpty}
          hint={typeof hint === 'function' ? hint(item) : hint}
        />
      );
    const offer = parts[part].offer?.(item);
    const field = (
      <TextField
        key={part}
        {...shared}
        limit={limit}
        prompt={prompt}
        hint={typeof hint === 'function' ? hint(item) : hint}
        problem={problem?.(item)}
        lineBreak=" "
        onSettle={() => {
          const settled = settle?.(item[part]) ?? item[part];
          if (settled !== item[part]) onChange(part, settled);
        }}
      />
    );
    if (!parts[part].offer) return field;
    return (
      <div key={part} className={styles.offers}>
        {field}
        {offer && (
          <Button
            variant="small"
            onClick={({ currentTarget }) => {
              const input =
                currentTarget.parentElement.querySelector('textarea');
              flushSync(() => onChange(part, offer.value));
              input.focus();
              input.setSelectionRange(offer.value.length, offer.value.length);
            }}
          >
            {offer.words}
          </Button>
        )}
      </div>
    );
  };
  const rows = view.rows
    .map((row) => ({
      isPair: row.length > 1,
      row: row.filter(
        (part) =>
          (last?.id === `${item.id}-${part}` &&
            [null, item].includes(last.item)) ||
          ((parts[part].isShown?.(item) ?? true) &&
            (isFilled(part) || (parts[part].applies?.(item) ?? true))),
      ),
      key: row.join(),
    }))
    .filter(({ row }) => row.length > 0);
  // With folds, a section with nothing left to fill in is a line of its words.
  const needed = rows.flatMap(({ row }) =>
    row.filter((part) => !parts[part].optional),
  );
  const isDone = needed.every(isFilled);
  const [asked, setAsked] = useState(() => !isDone);
  const isOpen = !view.folds || asked;
  const bodyId = useId();
  if (rows.length === 0) return null;
  const summary = rows
    .flatMap(({ row }) => row)
    .filter(isFilled)
    .map((part) => sheet.fields[part].choices?.[item[part]] ?? item[part])
    .join(', ');
  return (
    <section
      className={styles.section}
      aria-label={view.heading}
      data-fields
      onFocus={({ target }) =>
        setLast({ id: target.dataset.fieldId, item: null })
      }
      onBlur={() => setLast((left) => left && { ...left, item })}
      // What was just finished stays open until the visitor folds it.
      onChange={() => setAsked(true)}
    >
      <h2 className={styles.heading}>
        {view.folds ? (
          <button
            type="button"
            className={styles.fold}
            data-fold
            aria-expanded={isOpen}
            aria-controls={isOpen ? undefined : bodyId}
            disabled={isOpen && !isDone}
            onClick={(event) => {
              const section = event.currentTarget.closest('section');
              // At once, so goToField can go on to a field in it.
              flushSync(() => setAsked(!isOpen));
              // The button can't be pressed while something is missing here.
              if (isOpen || isDone) return;
              const missing = needed.find((part) => !isFilled(part));
              section
                .querySelector(`[data-field-id="${item.id}-${missing}"]`)
                .focus();
            }}
          >
            {view.heading}
            {(isDone || !isOpen) && <Sign name="arrow" isOpen={isOpen} />}
          </button>
        ) : (
          view.heading
        )}
      </h2>
      {!isOpen && <p id={bodyId}>{summary}</p>}
      {isOpen && view.hint && <p className={styles.hint}>{view.hint}</p>}
      {isOpen &&
        rows.map(({ row, isPair, key }) =>
          isPair ? (
            <div key={key} className={styles.pair}>
              {row.map(show)}
            </div>
          ) : (
            show(row[0])
          ),
        )}
    </section>
  );
}
