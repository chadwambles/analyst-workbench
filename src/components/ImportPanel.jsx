import { useId, useLayoutEffect, useRef, useState } from 'react';
import { focusPage } from '../lib/focusPage.js';
import { FILE_LIMIT } from '../lib/import.js';
import { limitFor } from '../lib/readFile.js';
import Button from './Button.jsx';
import FileButton from './FileButton.jsx';
import styles from './ImportPanel.module.css';
import Notice from './Notice.jsx';
import Sign from './Sign.jsx';

const tooLarge = (limit, name = '') =>
  `That is over the limit of ${Math.floor(limitFor(limit, name) / 1e6)} MB. Nothing was added.`;

// Adds work from a CSV file or pasted text, after a preview.
//
// item, items: what the tool holds, such as "story" and "stories".
// readFile, readText: take the text and return { problem }, or
// { found, leftOut, unused, unnamed }. found: [{ title, detail, status, ready, value }] for
// what can be added, or [{ title, problem }]. leftOut: true when some pasted
// text was not part of any item. unused: the names of columns in the file
// that the tool does not have. unnamed: true when there is text under a
// column with no name.
// dropped: a file that was dropped on the page, { id, status, text }. It is previewed
// as a chosen one, and a new id takes the place of what was there. What was typed
// stays.
// file: { words, accept, limit, about }, for a tool that takes more than its own CSV.
// words: on the button. limit: see decodeFile. about: a line under it.
// found can have notes: what is left out of one that can be added, as [words].
// asks: { question(values), answers: [{ words, change(value) }] }, when something has to be
// known before these can be added. question gives words, or null for nothing to ask.
// statusOf(value): { status, ready } once it is answered.
// onAdd gets the values.
export default function ImportPanel({
  item,
  items,
  pasteHint,
  readFile,
  readText,
  dropped,
  file: {
    words = 'Choose a CSV file',
    accept = '.csv,text/csv',
    limit = FILE_LIMIT,
    about,
  } = {},
  asks,
  statusOf,
  onAdd,
  onCancel,
}) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState(null);
  const [preview, setPreview] = useState(null);
  const [seenId, setSeenId] = useState();
  // What was answered about these, by its place in asks.
  const [answer, setAnswer] = useState(null);
  const boxRef = useRef(null);
  const pasteId = useId();
  const hintId = useId();

  const count = (number) => `${number} ${number === 1 ? item : items}`;

  // The buttons change with each part, so focus goes to the panel, and back to
  // the page when it closes.
  const showing = preview ? 'preview' : 'start';
  useLayoutEffect(() => {
    const box = boxRef.current;
    box.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'nearest' });
    return () => {
      if (box.contains(document.activeElement)) {
        focusPage();
      }
    };
  }, [showing]);

  function show(result) {
    setProblem(result.problem ?? null);
    setPreview(result.problem ? null : result);
    setAnswer(null);
  }

  function handleFile({ status, name, text: fileText }) {
    if (status === 'large') return show({ problem: tooLarge(limit, name) });
    if (status !== 'ok') {
      return show({
        problem: 'That file could not be read. Nothing was added.',
      });
    }
    show(readFile(fileText));
  }

  if (dropped?.id !== seenId) {
    setSeenId(dropped?.id);
    if (dropped?.id) handleFile(dropped);
  }

  function handleText() {
    show(
      text.length > FILE_LIMIT
        ? { problem: tooLarge(FILE_LIMIT) }
        : readText(text),
    );
  }

  const unused = preview?.unused ?? [];
  const good = preview?.found.filter((found) => !found.problem) ?? [];
  const bad = preview?.found.filter((found) => found.problem) ?? [];
  const values = good.map(({ value }) => value);
  const question = values.length > 0 ? asks?.question(values) : null;
  const shown = (found) =>
    answer !== null && question && statusOf
      ? statusOf(asks.answers[answer].change(found.value))
      : found;
  const settle = question ? asks.answers[answer]?.change : (value) => value;

  return (
    <section
      ref={boxRef}
      tabIndex={-1}
      data-takes-focus
      className={styles.panel}
      aria-label={`Import ${items}`}
    >
      <h2>Import {items}</h2>

      {!preview && (
        <>
          <p>
            Imported {items} are added to the ones you have. Nothing is
            replaced, and you see a preview first.
          </p>
          {problem && <Notice message={problem} />}
          <div className={styles.file}>
            <FileButton accept={accept} limit={limit} onRead={handleFile}>
              {words}
            </FileButton>
            {about && <p className={styles.hint}>{about}</p>}
          </div>
          <div className={styles.paste}>
            <label htmlFor={pasteId}>Or paste text</label>
            <p id={hintId} className={styles.hint}>
              {pasteHint}
            </p>
            <textarea
              // It can be private, and a browser can send what it checks away.
              spellCheck={false}
              id={pasteId}
              aria-describedby={hintId}
              className={styles.text}
              // Without it, Chrome and Edge write what is in here to a file of their own.
              autoComplete="off"
              rows={8}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
          <div className={styles.buttons}>
            <Button onClick={handleText}>Preview the text</Button>
            <Button variant="quiet" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </>
      )}

      {preview && (
        <>
          <div role="status" className={styles.result}>
            <p>
              {good.length > 0
                ? `${count(good.length)} can be added.`
                : 'Nothing here can be added.'}
              {bad.length > 0 && ` ${count(bad.length)} cannot.`}
              {preview.leftOut && ` Text outside the ${items} was left out.`}
            </p>
            {preview.unnamed && (
              <p className={styles.problem}>
                There is text under a column with no heading. It will not be
                imported.
              </p>
            )}
            {unused.length > 0 && (
              <p className={styles.problem}>
                {unused.length === 1
                  ? 'This column was not used: '
                  : 'These columns were not used: '}
                {unused.join(', ')}.
              </p>
            )}
          </div>
          {question && (
            <div role="group" aria-label={question} className={styles.asks}>
              <p>{question}</p>
              <div className={styles.answers}>
                {asks.answers.map(({ words }, index) => (
                  <Button
                    key={words}
                    variant="quiet"
                    aria-pressed={answer === index}
                    onClick={() => setAnswer(index)}
                  >
                    {answer === index && <Sign name="check" />}
                    {words}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <div className={styles.buttons}>
            {good.length > 0 && (
              <Button
                disabled={!settle}
                onClick={() => onAdd(values.map(settle))}
              >
                Add {count(good.length)}
              </Button>
            )}
            <Button variant="quiet" onClick={() => setPreview(null)}>
              Choose something else
            </Button>
            <Button variant="quiet" onClick={onCancel}>
              Cancel
            </Button>
          </div>
          {bad.length > 0 && (
            <>
              <h3 className={styles.heading}>Cannot be added</h3>
              <ul className={styles.list} aria-label="Cannot be added">
                {bad.map((found, index) => (
                  <li key={index} className={styles.item}>
                    <span className={styles.title}>{found.title}</span>
                    <span className={styles.problem}>{found.problem}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {good.length > 0 && (
            <>
              <h3 className={styles.heading}>Can be added</h3>
              <ul className={styles.list} aria-label="Can be added">
                {good.map((found, index) => (
                  <li key={index} className={styles.item}>
                    <span className={styles.title}>{found.title}</span>
                    <span className={styles.detail}>
                      {found.detail}{' '}
                      <span
                        className={
                          shown(found).ready ? styles.ready : styles.problem
                        }
                      >
                        {shown(found).status}
                      </span>
                    </span>
                    {found.notes?.length > 0 && (
                      <ul className={styles.notes}>
                        {found.notes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
