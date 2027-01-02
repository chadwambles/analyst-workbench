import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { TextField } from '../../components/FormField.jsx';
import Menu from '../../components/Menu.jsx';
import OpenLines from '../../components/OpenLines.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import Sign from '../../components/Sign.jsx';
import { newId } from '../../lib/ids.js';
import { addRows, newRow } from '../../lib/sheet/work.js';
import { showWhole } from '../../lib/useWholeFocus.js';
import { HIDE_KINDS, kindOf } from './kinds.js';
import { placesOf } from './find.js';
import { sheet } from './logic.js';
import NAMES from './names.found.js';
import {
  choose,
  chooseOpen,
  found,
  join,
  joinable,
  keepWords,
  part,
  valuesOf,
  wordsOf,
} from './session.js';
import { calledOf } from './steps.js';
import { keyOf } from './values.js';
import { staysHidden } from './words.js';
import styles from './SafeToPaste.module.css';

const COPY_LINE =
  'The copy has the counts and the made-up words, and never a real value.';
const isPerson = ({ kind, ownKind }) =>
  kind === 'name' || (kind === 'own' && ownKind === 'person');
const times = ({ places }) =>
  places.length > 1 ? `, ${places.length.toLocaleString('en-US')} times` : '';
const ownKey = (word) => keyOf({ kind: 'own' }, word);

// "Add a word to hide": a word that is typed, for who doesn't mark it in the text.
function AddWord({ text, onHide }) {
  const [word, setWord] = useState(null);
  const [problem, setProblem] = useState('');
  const ref = useRef(null);
  function pick(kind) {
    const [place] = placesOf(text, word);
    if (!place) {
      setProblem(
        word.trim() === ''
          ? 'Type the word first.'
          : `"${word.trim()}" isn't in your text.`,
      );
    } else {
      flushSync(() => {
        onHide(place, kind);
        setWord('');
      });
    }
    ref.current.querySelector('textarea').focus();
  }
  if (word === null)
    return (
      <div ref={ref} className={styles.add}>
        <Button
          variant="quiet"
          onClick={() => {
            flushSync(() => setWord(''));
            ref.current.querySelector('textarea').focus();
          }}
        >
          Add a word to hide
        </Button>
      </div>
    );
  return (
    <div
      ref={ref}
      className={styles.add}
      data-fields
      onKeyDown={(event) => {
        // Enter goes on to what kind of word it is.
        if (event.key !== 'Enter' || !event.target.matches('textarea')) return;
        event.preventDefault();
        ref.current.querySelector('[aria-expanded]').click();
      }}
    >
      <TextField
        label="Word to hide"
        value={word}
        limit={200}
        exact
        onChange={(typed) => {
          setWord(typed);
          setProblem('');
        }}
      />
      <Menu
        label="Hide this too"
        choices={HIDE_KINDS.map(([kind, words]) => ({
          words,
          onPick: () => pick(kind),
        }))}
      />
      <p role="status" className={styles.small}>
        {problem}
      </p>
    </div>
  );
}

function KeepWord({ value, item, session, change, sayFailed }) {
  const row = item.words.find(({ word }) => ownKey(word) === value.key);
  const isHidden = session.hidden.some(
    ({ word }) => ownKey(word) === value.key,
  );
  const { word } = sheet.tables.words.parts;
  if (!isHidden || value.text.length > word.limit) return null;
  return (
    <>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={Boolean(row)}
          onChange={() => {
            if (row)
              return change((own) => ({
                ...own,
                words: own.words.filter(({ id }) => id !== row.id),
              }));
            if (item.words.length >= sheet.tables.words.limit)
              return sayFailed('No more can be added. The limit is 200 words.');
            const parts = { word: value.text, kind: value.ownKind };
            return change((own) =>
              addRows(own, 'words', [newRow(sheet, 'words', newId(), parts)]),
            );
          }}
        />
        <span>Keep it in my words</span>
      </label>
      {row && item.keep !== 'yes' && (
        <div className={styles.buttons}>
          <p className={styles.small}>
            It&apos;s in your words now, until a refresh.
          </p>
          <Button
            variant="small"
            once
            onClick={() => change((own) => ({ ...own, keep: 'yes' }))}
          >
            Keep your words on this device
          </Button>
        </div>
      )}
    </>
  );
}

function Body({ value, same, other, onPick, onShow, children }) {
  const { choice, why } = value;
  const called = calledOf(value);
  const toChoose = (words, own) => (
    <Button
      variant="quiet"
      once
      data-choice={own}
      aria-label={`${words}: ${called}`}
      aria-pressed={choice === own}
      onClick={() => onPick(value, own)}
    >
      {choice === own && <Sign name="check" />}
      {words}
    </Button>
  );
  return (
    <>
      <div className={styles.buttons}>
        {toChoose('Replace', 'replace')}
        {toChoose('Leave it', 'leave')}
        {same.length > 0 && (
          <Menu label="Same as" name={`Same as: ${called}`} choices={same} />
        )}
        <Button
          variant="quiet"
          aria-label={`Show it: ${called}`}
          onClick={() => onShow(value)}
        >
          Show it
        </Button>
      </div>
      {why && <p>{why}</p>}
      {other && (
        <p>
          Maybe the same person as &quot;{other.text}&quot;. If so, choose it
          under &quot;Same as&quot;.
        </p>
      )}
      {children}
    </>
  );
}
// The right side: what was found, as what waits for a choice and the rest. act(change):
// changes the session. show: { key, press(value) }, what "Show it" marked in the text.
export default function Values({
  item,
  session,
  act,
  onHide,
  change,
  copy,
  sayFailed,
  show,
}) {
  const ref = useRef(null);
  const lineId = useId();
  const values = valuesOf(session);
  const isEmpty = session.text.trim() === '';
  const open = values.filter(({ choice }) => choice === '');
  const rest = values.filter(({ choice }) => choice !== '');
  const pairs = joinable(session);
  const words = wordsOf(session);
  const byKey = new Map(values.map((value) => [value.key, value]));
  const people = values.filter(isPerson);

  const goToCopy = () => {
    const place = ref.current
      .closest('[data-safe]')
      .querySelector('[data-place="copy"]');
    place?.focus();
    if (place) showWhole(place);
  };
  function pick(value, choice) {
    flushSync(() => act((own) => choose(own, value.key, choice)));
    if (value.choice !== '') return;
    const next = ref.current.querySelector(
      `[data-open] li [data-choice="${choice}"]`,
    );
    if (!next) return goToCopy();
    next.focus();
    showWhole(next.closest('[data-whole]'));
    showWhole(next);
  }
  function pickAll(choice) {
    flushSync(() => act((own) => chooseOpen(own, choice)));
    // What was inside a long one that was left can be open now.
    const next = ref.current.querySelector('[data-open] [data-fold]');
    if (next) next.focus();
    else goToCopy();
  }
  const backTo = (key) => {
    const line = ref.current.querySelector(`[data-place="${CSS.escape(key)}"]`);
    if (line?.getAttribute('aria-expanded') === 'false') line.click();
    line?.focus();
  };

  function sameMenu(value) {
    const isJoined =
      value.sameAs !== '' || values.some(({ sameAs }) => sameAs === value.key);
    const likely = new Set(
      pairs
        .filter((pair) => pair.includes(value.key))
        .flat()
        .filter((key) => key !== value.key),
    );
    const others = people.filter(
      (one) =>
        one.key !== value.key &&
        (one.sameAs || one.key) !== (value.sameAs || value.key),
    );
    return [
      ...(isJoined
        ? [
            {
              id: 'part',
              words: 'Not the same',
              onPick: () => {
                flushSync(() => act((own) => part(own, value.key)));
                backTo(value.key);
              },
            },
          ]
        : []),
      ...others
        .toSorted((a, b) => likely.has(b.key) - likely.has(a.key))
        .map((other) => ({
          id: other.key,
          words: other.text,
          hint: likely.has(other.key) ? 'Has the same name in it' : undefined,
          onPick: () => {
            flushSync(() => act((own) => join(own, value.key, other.key)));
            backTo(value.key);
          },
        })),
    ];
  }

  const lines = (all) =>
    all.map((value) => {
      const pair = pairs.find((one) => one.includes(value.key));
      return {
        key: value.key,
        name: value.text,
        words: `${kindOf(value)}${times(value)}${value.choice === 'replace' && pair ? ', maybe the same person as another' : ''}`,
        end:
          value.choice === 'leave'
            ? 'Left'
            : value.choice === 'replace' && words.get(value.key),
        isPicked: show.key === value.key,
        // The bar can go to one of a pair.
        isAlways:
          value.choice === '' ||
          staysHidden(value) ||
          (value.choice === 'replace' && pair !== undefined),

        body: (
          <Body
            value={value}
            same={isPerson(value) ? sameMenu(value) : []}
            other={pair && byKey.get(pair.find((one) => one !== value.key))}
            onPick={pick}
            onShow={show.press}
          >
            {value.kind === 'own' && (
              <KeepWord {...{ value, item, session, change, sayFailed }} />
            )}
          </Body>
        ),
      };
    });

  if (isEmpty)
    return (
      <ResultBox heading="What was found" place="found">
        <p className={styles.quiet}>
          Paste a text, and see here what looks private.
        </p>
      </ResultBox>
    );
  return (
    <div ref={ref} className={styles.found}>
      <ResultBox
        heading="What was found"
        place="found"
        hint={<span id={lineId}>{COPY_LINE}</span>}
        actions={
          <Button
            variant="quiet"
            once
            aria-describedby={lineId}
            onClick={() => {
              act(keepWords);
              copy(found(session), 'list of what was found');
            }}
          >
            Copy what was found
          </Button>
        }
      >
        {open.length > 0 && (
          <div data-open className={styles.group}>
            <h3 className={styles.sub}>
              To choose <span>{open.length.toLocaleString('en-US')}</span>
            </h3>
            <OpenLines
              isValues
              name="To choose"
              items="values"
              lines={lines(open)}
            />
            {open.length > 1 && (
              <div className={styles.buttons}>
                <Button variant="quiet" once onClick={() => pickAll('replace')}>
                  Replace all {open.length} suggestions
                </Button>
                <Button variant="quiet" once onClick={() => pickAll('leave')}>
                  Leave these {open.length} as they are
                </Button>
              </div>
            )}
          </div>
        )}
        {values.length === 0 && (
          <p>
            These rules found nothing. Something private can still be in it.
          </p>
        )}
        <p className={styles.small}>{NAMES}</p>
        {rest.length > 0 && (
          <div className={styles.group}>
            <h3 className={styles.sub}>
              Replaced and left{' '}
              <span>{rest.length.toLocaleString('en-US')}</span>
            </h3>
            <OpenLines
              isValues
              startsClosed
              name="Replaced and left"
              items="values"
              lines={lines(rest)}
            />
          </div>
        )}
        <AddWord text={session.text} onHide={onHide} />
      </ResultBox>
    </div>
  );
}
