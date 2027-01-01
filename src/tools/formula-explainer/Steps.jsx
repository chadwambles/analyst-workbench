import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import FormulaPart from '../../components/FormulaPart.jsx';
import styles from './FormulaExplainer.module.css';

const MOST = 60;

const capital = (words) =>
  words.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());

// R11. mark: see useFormulaMark.js. isRested: false while the steps are still those of the
// formula before the last change, whose places mean nothing in this one.
export default function Steps({ steps, mark, isRested }) {
  const [showsAll, setShowsAll] = useState(false);
  const listRef = useRef(null);
  const others = steps.length - MOST;
  const shown = showsAll ? steps : steps.slice(0, MOST);
  return (
    <>
      <p className={styles.hint}>
        Press a step to see its part in the formula.
      </p>
      <ol ref={listRef} className={styles.steps}>
        {shown.map(({ nr, written, says, places }) => {
          const press = () => isRested && mark.press(nr, places);
          return (
            // The button does the same for the keyboard. Selected words stay selected.
            <li
              key={nr}
              className={styles.step}
              onClick={(event) => {
                if (event.target.closest('button')) return;
                if (String(window.getSelection()) === '') press();
              }}
            >
              <FormulaPart
                number={nr}
                code={written}
                isMarked={mark.id === nr}
                onPress={press}
              />
              <p className={styles.says}>{capital(says)}</p>
            </li>
          );
        })}
      </ol>
      {!showsAll && others > 0 && (
        <div className={styles.more}>
          <Button
            variant="quiet"
            onClick={() => {
              flushSync(() => setShowsAll(true));
              listRef.current.children[MOST].querySelector('button').focus();
            }}
          >
            {others === 1
              ? 'Show the other step'
              : `Show the other ${others} steps`}
          </Button>
        </div>
      )}
    </>
  );
}
