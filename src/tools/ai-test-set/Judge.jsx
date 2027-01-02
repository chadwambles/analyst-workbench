import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import AddSeveral from '../../components/AddSeveral.jsx';
import Button from '../../components/Button.jsx';
import OpenLines from '../../components/OpenLines.jsx';
import { skipSecondClick } from '../../components/skipSecondClick.js';
import { newId } from '../../lib/ids.js';
import styles from './AiTestSet.module.css';
import { addTries, inOrder, nextToJudge, triesIn, waiting } from './judge.js';
import {
  addTry,
  isInCopy,
  MOST_TRIES,
  resultOf,
  withoutTries,
} from './logic.js';
import { readAnswers, readResults } from './paste.js';
import { judgedAs } from './says.js';

const JUDGMENTS = { right: 'Right', partly: 'Partly', wrong: 'Wrong' };
const PASTES = {
  results: {
    words: 'Paste results',
    hint: 'The number of the question and right, partly or wrong, one row for each try. Such as: 1, right',
  },
  answers: {
    words: 'Paste answers',
    hint: 'The number of the question and the answer, one row for each answer. They are never saved.',
  },
};
const SHOWN = 30;
const NOTHING = 'There is nothing in the box that fits. Paste two columns.';
const SHOWN_PROBLEMS = 3;
// Nothing fits, so the text stays in the box to be changed.
const noneFits = (problems) => {
  const more = problems.length - SHOWN_PROBLEMS;
  return [
    ...problems.slice(0, SHOWN_PROBLEMS),
    more > 0 && `And ${more} more like ${more === 1 ? 'it' : 'these'}.`,
  ]
    .filter(Boolean)
    .join(' ');
};
const triesInWords = (number) => `${number} ${number === 1 ? 'try' : 'tries'}`;
const placeOf = (version, question) => `${version}-${question}`;

// What was read in a box, before anything is added.
function Preview({ fits, problems, action, onAdd, onCancel }) {
  const ref = useRef(null);
  // The pressed button is gone.
  useEffect(() => ref.current.focus(), []);
  return (
    <div
      ref={ref}
      className={styles.preview}
      role="group"
      aria-label="What was read"
      tabIndex={-1}
    >
      <p>{fits}</p>
      {problems.length > 0 && (
        <ul className={styles.problems} aria-label="What doesn't fit">
          {problems.map((words) => (
            <li key={words}>{words}</li>
          ))}
        </ul>
      )}
      <div className={styles.buttons}>
        {action && (
          <Button variant="quiet" once onClick={onAdd}>
            {action}
          </Button>
        )}
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

// What is under an open question: its answer, if there is one, and the three judgments.
function Question({ question, answer, tries, answers, onJudge, onTakeBack }) {
  const { must, never } = question;
  const isFull = tries >= MOST_TRIES;
  return (
    <>
      <div className={answer ? styles.sides : undefined}>
        {answer && (
          <div className={styles.part}>
            <h3 className={styles.label}>
              The answer{answers > 1 && `, the first of ${answers}`}
            </h3>
            <p className={styles.whole} data-answer>
              {answer}
            </p>
          </div>
        )}
        <div className={styles.expected}>
          {must.trim() !== '' && (
            <div className={styles.part}>
              <h3 className={styles.label}>A good answer must have</h3>
              <p className={styles.whole}>{must}</p>
            </div>
          )}
          {never.trim() !== '' && (
            <div className={styles.part}>
              <h3 className={styles.label}>It may never have</h3>
              <p className={styles.whole}>{never}</p>
            </div>
          )}
        </div>
      </div>
      <div className={styles.buttons}>
        {Object.entries(JUDGMENTS).map(([judgment, words]) => (
          <Button
            key={judgment}
            variant="quiet"
            once
            disabled={isFull}
            onClick={(event) => onJudge(judgment, event)}
          >
            {words}
          </Button>
        ))}
        {tries > 0 && (
          <Button variant="small" once onClick={onTakeBack}>
            {tries === 1 ? 'Take the try back' : 'Take the tries back'}
          </Button>
        )}
      </div>
      {isFull && <p className={styles.hint}>{MOST_TRIES} tries is the most.</p>}
    </>
  );
}

// R10: the results of one version. answers: pasted ones, [{ id, question, answer, at }],
// which are never saved.
export default function Judge({
  item,
  version,
  answers,
  changeAll,
  goTo,
  onAnswers,
}) {
  const boxRef = useRef(null);
  const [turnTo, setTurnTo] = useState(undefined);
  // The open box: { kind, text, read }. read is what was in it, to look at first.
  const [box, setBox] = useState(null);
  // The order is made once for the same questions and answers, so no line moves while
  // somebody judges.
  const shown = item.questions.filter(isInCopy);
  const orderKey = `${shown.map(({ id }) => id).join()} ${answers.map(({ id }) => id).join()}`;
  const makeOrder = () => {
    const first = waiting(item, version, answers).map((one) => one.question);
    const all = inOrder(item, version, SHOWN);
    return {
      key: orderKey,
      ids: [
        ...all.filter((id) => first.includes(id)),
        ...all.filter((id) => !first.includes(id)),
      ],
    };
  };
  const [order, setOrder] = useState(makeOrder);
  if (order.key !== orderKey) setOrder(makeOrder());
  const left = waiting(item, version, answers);
  const [startsAt] = useState(
    () => order.ids.find((id) => triesIn(item, id, version) === 0) ?? null,
  );

  function judge(question, judgment, event) {
    skipSecondClick(event.nativeEvent);
    const at = triesIn(item, question, version);
    const change = (own) =>
      addTry(own, { question, version, judgment }, newId());
    const answer = left.find((one) => one.question === question);
    const after = answer
      ? answers.map((one) => (one === answer ? { ...one, at } : one))
      : answers;
    const number = item.questions.findIndex(({ id }) => id === question) + 1;
    const next = nextToJudge(change(item), version, question, after);
    const isSame = next === question;
    flushSync(() => {
      changeAll(
        change,
        `Counted as ${JUDGMENTS[judgment].toLowerCase()} for question ${number}.`,
        placeOf(version, question),
        false,
        true,
      );
      if (answer) onAnswers(after);
      setTurnTo({
        id: newId(),
        from: isSame ? undefined : placeOf(version, question),
        key: next ? placeOf(version, next) : undefined,
      });
    });
    if (!next) goTo({ place: version });
  }

  function takeBack(question) {
    const number = item.questions.findIndex(({ id }) => id === question) + 1;
    flushSync(() =>
      changeAll(
        (own) => withoutTries(own, question, version),
        `Took the tries of question ${number} back.`,
        placeOf(version, question),
      ),
    );
    boxRef.current
      .querySelector(
        `[data-place="${CSS.escape(placeOf(version, question))}"] + div button`,
      )
      ?.focus();
  }

  // Not one that is gone, or that is closed and was never opened.
  const isThere = ({ question }) =>
    item.questions.some((one) => one.id === question && isInCopy(one));
  const openBox = (kind) => setBox({ kind, text: '', read: null });
  function closeBox() {
    const { words } = PASTES[box.kind];
    flushSync(() => setBox(null));
    [...boxRef.current.querySelectorAll('button')]
      .find(({ textContent }) => textContent === words)
      ?.focus();
  }

  function look(text) {
    if (box.kind === 'answers') {
      const read = readAnswers(text, item);
      const hidden = new Set(
        item.questions.filter((one) => !isInCopy(one)).map(({ id }) => id),
      );
      const fits = read.answers.filter(({ question }) => !hidden.has(question));
      if (fits.length === 0 && read.problems.length === 0) return NOTHING;
      const problems = [...read.problems];
      if (fits.length < read.answers.length)
        problems.push(
          "Some are about a closed question that was never opened. They can't go in yet.",
        );
      if (fits.length === 0) return noneFits(problems);
      setBox({ ...box, read: { fits, problems } });
      return null;
    }
    const { tries, problems } = readResults(text, item);
    if (tries.length === 0 && problems.length === 0) return NOTHING;
    const more = addTries(item, version, tries, newId);
    if (more.added === 0) return noneFits([...problems, ...more.problems]);
    setBox({
      ...box,
      read: {
        // The others are named, so adding the rest doesn't ask about them again.
        tries: tries.filter(isThere),
        added: more.added,
        problems: [...problems, ...more.problems],
      },
    });
    return null;
  }

  function addRead() {
    const { read } = box;
    // What was read can be for questions that were deleted or closed since then.
    if (!(read.tries ?? read.fits).every(isThere))
      return setBox({
        ...box,
        read: {
          ...read,
          ...(read.tries
            ? (({ added, problems }) => ({
                tries: read.tries.filter(isThere),
                added,
                problems: [...read.problems, ...problems],
              }))(addTries(item, version, read.tries, newId))
            : {
                fits: read.fits.filter(isThere),
                problems: [
                  ...read.problems,
                  'A question of these answers is gone, or closed.',
                ],
              }),
        },
      });
    if (box.kind === 'results') {
      closeBox();
      changeAll(
        (own) => addTries(own, version, read.tries, newId).item,
        `Added ${triesInWords(read.added)}.`,
        version,
      );
      return;
    }
    const added = read.fits.map((one) => ({ ...one, id: newId() }));
    flushSync(() => {
      onAnswers([...answers, ...added]);
      setBox(null);
    });
    const first = shown.find(({ id }) =>
      added.some(({ question }) => question === id),
    );
    setTurnTo({ id: newId(), key: placeOf(version, first.id) });
  }

  const lines = order.ids.flatMap((id) => {
    const index = item.questions.findIndex((one) => one.id === id);
    const question = item.questions[index];
    if (!question) return [];
    const own = left.filter((one) => one.question === id);
    return [
      {
        key: placeOf(version, id),
        name: `${index + 1}. ${question.ask.trim() || 'This question has no words yet'}`,
        end: judgedAs(resultOf(item, id, version)),
        isAlways: own.length > 0,
        body: (
          <Question
            question={question}
            answer={own[0]?.answer}
            answers={own.length}
            tries={triesIn(item, id, version)}
            onJudge={(judgment, event) => judge(id, judgment, event)}
            onTakeBack={() => takeBack(id)}
          />
        ),
      },
    ];
  });

  return (
    <div
      ref={boxRef}
      className={styles.judge}
      // A held Enter would judge or open one after the other.
      onKeyDown={(event) => {
        if (
          event.repeat &&
          event.key === 'Enter' &&
          event.target.matches('button')
        )
          event.preventDefault();
      }}
    >
      <div className={styles.buttons}>
        {Object.entries(PASTES).map(([kind, { words }]) => (
          <Button
            key={kind}
            variant="quiet"
            aria-expanded={box?.kind === kind}
            onClick={() => (box?.kind === kind ? closeBox() : openBox(kind))}
          >
            {words}
          </Button>
        ))}
      </div>
      {box && !box.read && (
        <AddSeveral
          key={box.kind}
          items={box.kind}
          hint={PASTES[box.kind].hint}
          action="Look at these rows"
          text={box.text}
          takeFocus
          onChange={(text) => setBox({ ...box, text })}
          onAdd={look}
          onCancel={closeBox}
        />
      )}
      {box?.read && box.kind === 'results' && (
        <Preview
          fits={`${triesInWords(box.read.added)} ${box.read.added === 1 ? 'fits' : 'fit'}.`}
          problems={box.read.problems}
          action={box.read.added > 0 && `Add ${triesInWords(box.read.added)}`}
          onAdd={addRead}
          onCancel={closeBox}
        />
      )}
      {box?.read && box.kind === 'answers' && (
        <Preview
          fits={`${box.read.fits.length} ${box.read.fits.length === 1 ? 'answer fits' : 'answers fit'}.`}
          problems={box.read.problems}
          action={
            box.read.fits.length > 0 &&
            (box.read.fits.length === 1
              ? 'Show the answer'
              : `Show the ${box.read.fits.length} answers`)
          }
          onAdd={addRead}
          onCancel={closeBox}
        />
      )}
      <p className={styles.hint}>
        Judge without knowing the version, if you can. Let a second person judge
        ten of them. If you two differ, talk about why. Often, what a good
        answer must have isn&apos;t sharp enough.
      </p>
      {left.length > 0 && (
        <div className={styles.buttons}>
          <p className={styles.hint}>
            These answers are gone after a refresh, or when you open another
            test set. Your judgments stay.
          </p>
          <Button
            variant="small"
            onClick={() => {
              flushSync(() => onAnswers([]));
              [...boxRef.current.querySelectorAll('button')]
                .find(({ textContent }) => textContent === PASTES.answers.words)
                ?.focus();
            }}
          >
            Take the answers away
          </Button>
        </div>
      )}
      {lines.length === 0 ? (
        <p className={styles.hint}>
          Every question is closed. Open some, or add an open one.
        </p>
      ) : (
        <OpenLines
          name="The questions to judge"
          items="questions"
          lines={lines}
          cutsName
          startsClosed={startsAt === null}
          startsAt={startsAt && placeOf(version, startsAt)}
          turnTo={turnTo}
        />
      )}
    </div>
  );
}
