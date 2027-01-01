import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { goToField, goToPlace } from '../../lib/goToField.js';
import { isFilled } from '../../lib/sheet/work.js';
import Cause from './Cause.jsx';
import styles from './FormulaErrors.module.css';
import { CAUSES } from './causes.js';
import {
  answer,
  causesFor,
  hides,
  nextCause,
  spareFor,
  whichProgram,
} from './logic.js';

const placeOf = (id) => `cause-${id}`;

// R9 and R10. item: with the formula as it was when the typing last rested. mark: see
// useFormulaMark.js. say: reads a text out.
export default function Causes({
  item,
  isRested,
  change,
  changeAll,
  mark,
  say,
}) {
  const listRef = useRef(null);
  // What the visitor opened or folded: { [id]: boolean }.
  const [opened, setOpened] = useState({});
  // A solved error starts with all of them folded.
  const [wasSolved] = useState(() => isFilled(item.fix));
  // The one that just got "Not this". Its field stays until the next answer.
  const [justNot, setJustNot] = useState(null);

  const causes = causesFor(item);
  const next = nextCause(item);
  const hidden = hides(item);

  const isOpen = ({ id, answer: own }) =>
    opened[id] ?? (id === next?.id || (own?.result === 'yes' && !wasSolved));
  const show = ({ id, marks }) => {
    if (isRested && marks.length > 0) mark.set(placeOf(id), marks);
    else mark.clear();
  };
  const hide = ({ id }) => {
    if (mark.id === placeOf(id)) mark.clear();
  };
  const open = (id, isIt) => setOpened((own) => ({ ...own, [id]: isIt }));
  const goTo = (id) => goToPlace(listRef.current, placeOf(id));

  function handleFold(cause) {
    const isIt = !isOpen(cause);
    say('');
    open(cause.id, isIt);
    if (isIt) show(cause);
    else hide(cause);
  }

  function handleAnswer(cause, result) {
    const { id } = cause;
    const changed = answer(item, id, result, '');
    const after = nextCause(changed);
    flushSync(() => {
      const spare = spareFor(item, id);
      const give = (own) => answer(own, id, result, '');
      if (spare)
        changeAll(
          give,
          `There is room for 20 answers. "${CAUSES[spare.cause]}" is taken away.`,
        );
      else change(give);
      setJustNot(result === 'no' ? id : null);
      open(id, result === 'yes');
      // The next one opens by itself, also when it was folded before.
      if (result === 'no' && after && id === next?.id) open(after.id, true);
    });
    if (result === 'yes') {
      say(
        `This was it.${isFilled(item.cause) ? '' : ' "The cause" is filled in.'}`,
      );
      return goTo(id);
    }
    if (after && id === next?.id) {
      say('');
      show(causes.find((one) => one.id === after.id));
      return goTo(after.id);
    }
    hide(cause);
    const isAll = causesFor(changed).every((one) => one.answer);
    say(isAll ? `All ${causes.length} causes are checked.` : '');
    // Folded, so goToPlace would open it.
    listRef.current
      .querySelector(`[data-place="${CSS.escape(placeOf(id))}"]`)
      .focus();
  }

  function handleUndo(cause) {
    const { id, answer: own } = cause;
    const undo = (one) => answer(one, id, '', '');
    flushSync(() => {
      if (own.note) changeAll(undo, 'Answer taken away.');
      else change(undo);
      setJustNot(null);
      open(id, true);
    });
    say('Not checked');
    goTo(id);
  }

  function handleNote(cause) {
    flushSync(() => open(cause.id, true));
    goToField(listRef.current, `${item.id}-note-${cause.id}`);
  }

  if (causes.length === 0)
    return (
      <p className={styles.quiet}>
        The tool knows no cause that fits this formula. Is it the formula of the
        cell with the error?
      </p>
    );
  return (
    <>
      {whichProgram(item) && <p>{whichProgram(item)}</p>}
      {hidden && <p>{hidden}</p>}
      <ol ref={listRef} className={styles.causes}>
        {causes.map((cause) => (
          <Cause
            key={cause.id}
            cause={cause}
            fieldId={`${item.id}-note-${cause.id}`}
            place={placeOf(cause.id)}
            isNext={cause.id === next?.id}
            isOpen={isOpen(cause)}
            isJustNot={cause.id === justNot}
            isMarked={mark.id === placeOf(cause.id)}
            onFold={() => handleFold(cause)}
            onMark={() => {
              if (!isRested) return;
              say('');
              mark.press(placeOf(cause.id), cause.marks);
            }}
            onAnswer={(result) => handleAnswer(cause, result)}
            onNote={(note) =>
              change((own) => answer(own, cause.id, cause.answer.result, note))
            }
            onUndo={() => handleUndo(cause)}
            onOpenNote={() => handleNote(cause)}
          />
        ))}
      </ol>
    </>
  );
}
