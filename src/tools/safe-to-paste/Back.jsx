import { use, useId, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import CodeBox from '../../components/CodeBox.jsx';
import Folded from '../../components/Folded.jsx';
import FormulaBox from '../../components/FormulaBox.jsx';
import Menu from '../../components/Menu.jsx';
import TwoSides from '../../components/TwoSides.jsx';
import { useFormulaMark } from '../../lib/useFormulaMark.js';
import { showWhole } from '../../lib/useWholeFocus.js';
import { TOO_LONG } from './Checker.jsx';
import { MOST_CHARACTERS } from './logic.js';
import { PageContext, sessionFor, settled, withAnswer } from './page.js';
import { namesFor, putBack, putHere, useFor as chooseName } from './session.js';
import { wordsIn } from './words.js';
import styles from './SafeToPaste.module.css';

const MOST_SHOWN = 30;
const GONE =
  'The real values are gone, so nothing can be put back here. If you paste the first text again, the numbers can come out differently. Check every name before you use the result.';
const NOT_COPIED =
  'The text was not copied since this page opened, so nothing can be put back. If you copied it before a refresh, the numbers can come out differently now. Check every name before you use the result.';
const WAS_HERE =
  'This answer was here before the text was copied. Its numbers can stand for other values now. Check every name before you use the result.';
const HOW =
  'Copy the answer with the copy button of the chat. Marking it with the mouse can lose the brackets, or a whole line that starts with a word such as [Person 1].';

const lineAt = (text, at) => text.slice(0, at).split('\n').length;

function Result({ session, answer, act, setAnswer, copy, mark }) {
  const ref = useRef(null);
  const warnId = useId();
  const [isAll, setIsAll] = useState(false);
  const back = useMemo(() => putBack(session, answer), [session, answer]);
  const { text, places, unsure, absent, notes, isAll: hasAll } = back;
  const shown = isAll ? unsure : unsure.slice(0, MOST_SHOWN);
  const joined = [...new Set(wordsIn(answer).map(({ word }) => word))].filter(
    (word) => namesFor(session, word).length > 1,
  );
  function handleHere(index, place) {
    flushSync(() => setAnswer(putHere(session, answer, place, place.word)));
    const buttons = [...ref.current.querySelectorAll('[data-here]')];
    const next =
      buttons.find(({ dataset }) => Number(dataset.here) >= index) ??
      ref.current;
    next.focus();
    showWhole(next);
  }
  return (
    <section
      ref={ref}
      tabIndex={-1}
      className={styles.found}
      aria-label="With the real values"
    >
      <div className={styles.head}>
        <h3 className={styles.heading}>With the real values</h3>
        <Button
          variant="quiet"
          aria-describedby={warnId}
          onClick={() => copy(text, 'answer')}
        >
          Copy the answer
        </Button>
      </div>
      {places.length > 0 ? (
        <>
          <p>This has the real values again. Don&apos;t paste it into an AI.</p>
          <p id={warnId} className={styles.small}>
            This copies the real values. They can stay in the clipboard history
            of your computer.
          </p>
        </>
      ) : (
        <p id={warnId}>Nothing was put back in this answer.</p>
      )}
      {unsure.length > 0 && (
        <div>
          <h4 className={styles.sub} tabIndex={-1} data-place="not-back">
            What it couldn&apos;t put back{' '}
            <span>{unsure.length.toLocaleString('en-US')}</span>
          </h4>
          <ul
            className={styles.unsure}
            aria-label="What it couldn't put back"
            translate="no"
          >
            {shown.map((place, index) => (
              <li key={place.from}>
                <span className={styles.value}>{place.words}</span>
                <span className={styles.small}>
                  line {lineAt(answer, place.from)}
                </span>
                <div>
                  {place.word && (
                    <Button
                      variant="small"
                      once
                      data-here={index}
                      aria-label={`Put it back here: ${place.words}, as ${place.word}`}
                      onClick={() => handleHere(index, place)}
                    >
                      Put it back here
                    </Button>
                  )}
                  <Button
                    variant="small"
                    aria-label={`Show it: ${place.words}, line ${lineAt(answer, place.from)}`}
                    onClick={() => mark.set(`at-${place.from}`, [place])}
                  >
                    Show it
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {shown.length < unsure.length && (
            <Button
              variant="small"
              onClick={() => {
                flushSync(() => setIsAll(true));
                ref.current
                  .querySelectorAll('li')
                  [MOST_SHOWN].querySelector('button')
                  .focus();
              }}
            >
              Show the other {unsure.length - shown.length}
            </Button>
          )}
        </div>
      )}
      <CodeBox heading="The answer" text={text} wraps isWords />
      <div className={styles.lines}>
        {absent.length > 0 && (
          <p className={styles.small}>
            Not in this answer: {absent.join(', ')}.
          </p>
        )}
        {notes.map((note) => (
          <p key={note} className={styles.small} translate="no">
            {note}
          </p>
        ))}
        {joined.map((word) => (
          <div key={word}>
            <Menu
              label={`Use another for ${word}`}
              choices={namesFor(session, word).map(({ key, text: name }) => ({
                id: key,
                words: name,
                isOn: notes.includes(`"${name}" is used for ${word}.`),
                onPick: () => act((own) => chooseName(own, word, key)),
              }))}
            />
          </div>
        ))}
        {unsure.length === 0 &&
          absent.length === 0 &&
          places.length > 0 &&
          hasAll && (
            <p className={styles.small}>Every made-up word was put back.</p>
          )}
        <p>
          If the AI mixed up two words, such as [Person 1] and [Person 2], this
          page can&apos;t see it. Read who does what.
        </p>
      </div>
    </section>
  );
}

// R13: the AI's answer, with the real values in it again.
export default function Back({ item, copy }) {
  const { page, state } = use(PageContext);
  const answerId = useId();
  const howId = useId();
  const [isTooLong, setIsTooLong] = useState(false);
  const session = sessionFor(state, item);
  const { answer } = state;
  const mark = useFormulaMark(null, answer, 'answer');
  const hasWords = Object.keys(session.meanings).length > 0;
  const setAnswer = (typed) => page.set((old) => withAnswer(old, typed));
  const act = (change) =>
    page.set((old) => {
      const now = settled(old);
      return { ...now, session: change(sessionFor(now, item)) };
    });
  const isEmpty = answer.trim() === '';
  return (
    <Folded
      heading="Put them back"
      place="back"
      summary="After a refresh nothing can be put back."
    >
      <TwoSides
        label="The AI's answer"
        before={
          <>
            <h3 className={styles.heading}>
              <label htmlFor={answerId}>The AI&apos;s answer</label>
            </h3>
            {hasWords || isEmpty ? (
              <p id={howId} className={styles.small}>
                {HOW}
              </p>
            ) : (
              <p id={howId}>{session.text.trim() === '' ? GONE : NOT_COPIED}</p>
            )}
            {hasWords && state.isLost && <p>{WAS_HERE}</p>}
          </>
        }
        box={
          <div data-box="answer">
            <FormulaBox
              key={state.round}
              isText
              id={answerId}
              fieldId={`${item.id}-answer`}
              value={answer}
              limit={MOST_CHARACTERS}
              example="Paste the answer of the AI here."
              marks={mark.marks}
              show={mark.show}
              describedBy={howId}
              onTooLong={setIsTooLong}
              onChange={setAnswer}
            />
          </div>
        }
        after={
          <>
            {isTooLong && (
              <p role="alert" className={styles.problem}>
                {TOO_LONG}
              </p>
            )}
            <p role="status" className={styles.unseen}>
              {mark.said}
            </p>
          </>
        }
      >
        {isEmpty ? (
          <p className={styles.quiet}>
            {hasWords
              ? 'Paste the answer, and read it here with the real values.'
              : "Copy the text first. Then paste the AI's answer here."}
          </p>
        ) : (
          <Result {...{ session, answer, act, setAnswer, copy, mark }} />
        )}
      </TwoSides>
    </Folded>
  );
}
