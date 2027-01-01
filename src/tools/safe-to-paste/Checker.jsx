import { use, useCallback, useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import FormulaBox from '../../components/FormulaBox.jsx';
import Notice from '../../components/Notice.jsx';
import TwoSides from '../../components/TwoSides.jsx';
import { useFormulaMark } from '../../lib/useFormulaMark.js';
import AtCursor from './AtCursor.jsx';
import { MOST_CHARACTERS } from './logic.js';
import { PageContext, sessionFor, settled } from './page.js';
import { hide, valuesOf, withText } from './session.js';
import { keyOf } from './values.js';
import Values from './Values.jsx';
import styles from './SafeToPaste.module.css';

const EXAMPLE = 'Dear Ms. Lopez, your order 20418 was sent to 12 Elm Street.';
const SAVES =
  'This tool never saves the text or sends it. Your browser and computer can still keep a copy, for example in the clipboard history, or read along with an extension. A refresh or closing the tab loses it here, and with it the way to put the real values back.';
const LANGUAGE =
  'The words it looks for, such as "password" or "Dear", are English. In another language it finds email addresses, cards, IBANs and keys, and misses much of the rest.';
export const TOO_LONG =
  "That's too long. The tool reads up to 50,000 characters.";

// Typing in a long text waits for a rest before it is looked through again.
const LONG = 4000;
const REST = 400;
const FROM_MARK = { replace: 'isQuiet', leave: 'isLeft', '': 'isOpen' };

export default function Checker({ item, change, copy, sayFailed, went }) {
  const { page, state } = use(PageContext);
  const textId = useId();
  const noteId = useId();
  const ref = useRef(null);
  const [isTooLong, setIsTooLong] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [shown, setShown] = useState(null);
  const [said, setSaid] = useState('');
  const session = sessionFor(state, item);
  const text = state.draft ?? session.text;
  const mark = useFormulaMark(went, text, 'text');
  const values = valuesOf(session);
  const isEmpty = text === '';
  const hasAny = !isEmpty || state.answer !== '' || state.session.copied;

  const act = (change) => {
    // What "Show it" marked can be gone or something else now.
    mark.clear();
    page.set((old) => {
      const now = settled(old);
      return {
        ...now,
        isTouched: true,
        session: change(sessionFor(now, item)),
      };
    });
  };

  const { draft } = state;
  useEffect(() => {
    if (draft === null) return undefined;
    const timer = setTimeout(() => page.set(settled), REST);
    return () => clearTimeout(timer);
  }, [draft, page]);

  function handleText(typed) {
    const isOneKey = Math.abs(typed.length - text.length) < 2;
    page.set((old) => ({
      ...old,
      isTouched: true,
      notice: '',
      ...(isOneKey && typed.length > LONG
        ? { draft: typed }
        : { draft: null, session: withText(old.session, typed) }),
    }));
  }
  const field = useCallback(
    () => ref.current?.querySelector(`[data-box="text"] textarea`),
    [],
  );

  function press(value) {
    const { places, key } = value;
    const at =
      shown?.key === key && mark.id === key
        ? (shown.at + 1) % places.length
        : 0;
    mark.set(key, [places[at]]);
    setShown({ key, at });
    setSaid(
      places.length > 1
        ? `Marked in the text, ${at + 1} of ${places.length}.`
        : 'Marked in the text.',
    );
  }
  function handleHide(place, kind) {
    act((own) => hide(own, place, kind));
    const now = sessionFor(page.get(), item);
    const key = keyOf({ kind: 'own' }, now.text.slice(place.from, place.to));
    const value = valuesOf(now).find((one) => one.key === key);
    const isIn = (one) =>
      one.choice === 'replace' &&
      one.places.some(({ from, to }) => from <= place.from && place.to <= to);
    const isHidden = value
      ? value.choice === 'replace'
      : valuesOf(now).some(isIn);
    if (value?.word) setSaid(`Becomes ${value.word}.`);
    else if (isHidden) setSaid('It is hidden now.');
    else setSaid("It isn't hidden yet. Mark a little more of the text.");
  }
  function goTo(value) {
    const line = ref.current.querySelector(
      `[data-place="${CSS.escape(value.key)}"]`,
    );
    if (line?.getAttribute('aria-expanded') === 'false') line.click();
    line?.focus();
  }
  const closeAsking = () => {
    flushSync(() => setIsAsking(false));
    (ref.current.querySelector('[data-clear]') ?? field()).focus();
  };

  const isSettled = state.draft === null;
  const marks = [
    ...mark.marks,
    ...(isSettled
      ? values.flatMap(({ places, choice }) =>
          places.map(({ from, to }) => ({
            from,
            to,
            [FROM_MARK[choice]]: true,
          })),
        )
      : []),
  ];

  return (
    <div ref={ref}>
      <TwoSides
        label="Your text"
        before={
          <>
            <div className={styles.head}>
              <h2 className={styles.heading}>
                <label htmlFor={textId}>Your text</label>
              </h2>
              {hasAny && (
                <Button
                  variant="small"
                  data-clear
                  onClick={() => setIsAsking(true)}
                >
                  Clear everything
                </Button>
              )}
            </div>
            <p className={styles.small}>{SAVES}</p>
            {isAsking && (
              <Notice
                isQuestion
                takeFocus
                message="This takes away the text, the real values and the answer. It can't be undone. Your own words and the title stay."
              >
                <Button
                  variant="quiet"
                  once
                  onClick={() => {
                    flushSync(() => {
                      page.clear();
                      setIsAsking(false);
                      setSaid(
                        'The text, the real values and the answer are gone.',
                      );
                    });
                    field().focus();
                  }}
                >
                  Clear everything
                </Button>
                <Button variant="quiet" onClick={closeAsking}>
                  Cancel
                </Button>
              </Notice>
            )}
          </>
        }
        box={
          <div data-box="text">
            <FormulaBox
              // A new field, so that its own Undo has nothing of what was cleared.
              key={state.round}
              isText
              id={textId}
              fieldId={`${item.id}-text`}
              value={text}
              limit={MOST_CHARACTERS}
              example={EXAMPLE}
              marks={marks}
              show={mark.show}
              describedBy={noteId}
              onTooLong={setIsTooLong}
              onChange={handleText}
            />
            {state.notice !== '' && (
              <p role="alert" className={styles.problem}>
                {state.notice}
              </p>
            )}
            {isTooLong && (
              <p role="alert" className={styles.problem}>
                {TOO_LONG}
              </p>
            )}
            {!isEmpty && (
              <AtCursor
                key={`${state.round}-${item.id}`}
                text={text}
                values={isSettled ? values : []}
                field={field}
                onHide={handleHide}
                onGoTo={goTo}
              />
            )}
          </div>
        }
        after={
          <>
            <p id={noteId} className={styles.small}>
              {LANGUAGE}
            </p>
            <p role="status" className={styles.unseen}>
              {said}
            </p>
          </>
        }
      >
        <Values
          // The lines start again with another text.
          key={`${state.round}-${item.id}`}
          item={item}
          session={session}
          act={act}
          onHide={handleHide}
          change={change}
          copy={copy}
          sayFailed={sayFailed}
          show={{ key: mark.id, press }}
        />
      </TwoSides>
    </div>
  );
}
