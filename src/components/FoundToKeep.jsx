import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useAfterPress } from '../lib/useAfterPress.js';
import { showWhole } from '../lib/useWholeFocus.js';
import Button from './Button.jsx';
import FineBecause from './FineBecause.jsx';
import Folded from './Folded.jsx';
import { TextField } from './FormField.jsx';
import styles from './FoundToKeep.module.css';
import OpenLines from './OpenLines.jsx';
import ResultBox from './ResultBox.jsx';

const WHY = "That's fine, because";

// "What was found", where each finding can be kept with a reason, and "What you kept" under
// it. findings: [{ key, name, words, end, says, action, goTo, canKeep, reason, isKept }]. says: what
// it is, in an open line. action and goTo: a button that goes to it, see nextStep in
// SheetTool. about: what a finding is called for who can't see which one it is. whenEmpty:
// what to say when nothing was found. example: a reason, to show in the empty field. onReason(finding, why).
// onForget: when the typing is over and the page opens, to drop the reasons for what isn't
// there any more.
export default function FoundToKeep({
  id,
  findings,
  whenEmpty,
  note,
  example,
  limit,
  goTo,
  onReason,
  onForget,
}) {
  const ref = useRef(null);
  const afterPress = useAfterPress();
  // The finding whose reason is being typed stays where it is, until the focus leaves it:
  // { key, place }.
  const [held, setHeld] = useState(null);
  const isHeld = (found, place) =>
    held?.key === found.key && held.place === place;
  const open = findings.filter(
    (found) => !found.isKept || isHeld(found, 'list'),
  );
  const kept = findings.filter(
    (found) =>
      (found.isKept && !isHeld(found, 'list')) || isHeld(found, 'kept'),
  );

  const forget = useEffectEvent(() => onForget?.());
  useEffect(() => {
    forget();
    const leave = () =>
      setTimeout(() => {
        const isInField = document.activeElement?.matches('textarea, input');
        if (document.hasFocus() && !isInField) forget();
      });
    document.addEventListener('focusout', leave);
    return () => document.removeEventListener('focusout', leave);
  }, [id]);

  function handleLeave({ target, relatedTarget }) {
    const line = target.closest('[data-whole]');
    if (!line || line.contains(relatedTarget) || !document.hasFocus()) return;
    const { place: key } = line.querySelector('[data-place]').dataset;
    afterPress(() => {
      if (line.contains(document.activeElement)) return;
      setHeld((now) => (now?.key === key && now.place === 'list' ? null : now));
    });
  }

  // The line that is now in the place of the one that went, or the heading.
  function goNext(index) {
    const lines = [...ref.current.querySelectorAll('li > [data-fold]')];
    const next = lines[Math.min(index, lines.length - 1)];
    if (next?.getAttribute('aria-expanded') === 'false') next.click();
    const target = next ?? ref.current.querySelector('[data-place="found"]');
    target.focus();
    showWhole(target);
  }

  const calledOf = ({ name, end }) => (end ? `${name}, ${end}` : name);
  const bodyOf = (found, index) => (
    <>
      <p>{found.says}</p>
      <div className={styles.buttons}>
        {found.action && (
          <Button variant="quiet" onClick={() => goTo(found.goTo)}>
            {found.action}
          </Button>
        )}
        {found.canKeep && (
          <FineBecause
            about={calledOf(found)}
            fieldId={`${id}-why-${found.key}`}
            value={found.reason}
            example={example}
            limit={limit}
            onStart={() => setHeld({ key: found.key, place: 'list' })}
            onChange={(why) => onReason(found, why)}
            onDone={(isEnter) => {
              flushSync(() => setHeld(null));
              if (isEnter) goNext(index);
            }}
          />
        )}
      </div>
    </>
  );

  return (
    <div ref={ref} className={styles.found}>
      <ResultBox heading="What was found" place="found" note={note}>
        {open.length > 0 && (
          <div onBlur={handleLeave}>
            <OpenLines
              name="What to look at"
              items="findings"
              lines={open.map((found, index) => ({
                ...found,
                body: bodyOf(found, index),
              }))}
            />
          </div>
        )}
        {open.length === 0 && (
          <p>{kept.length > 0 ? 'You kept all that was found.' : whenEmpty}</p>
        )}
      </ResultBox>
      {kept.length > 0 && (
        <Folded
          heading="What you kept"
          summary={String(kept.length)}
          place="kept"
        >
          <p className={styles.hint}>
            Empty a reason, and the finding comes back.
          </p>
          <ul className={styles.kept} data-fields>
            {kept.map((found) => (
              <li
                key={found.key}
                onFocus={() => setHeld({ key: found.key, place: 'kept' })}
              >
                <p>{calledOf(found)}</p>
                <TextField
                  fieldId={`${id}-kept-${found.key}`}
                  label={WHY}
                  name={`${WHY}: ${calledOf(found)}`}
                  limit={limit}
                  value={found.reason}
                  onChange={(why) => onReason(found, why)}
                  onSettle={() =>
                    setHeld((now) => (now?.key === found.key ? null : now))
                  }
                />
              </li>
            ))}
          </ul>
        </Folded>
      )}
    </div>
  );
}
