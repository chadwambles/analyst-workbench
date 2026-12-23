import { useId, useLayoutEffect, useRef, useState } from 'react';
import { FILE_LIMIT } from '../lib/import.js';
import Button from './Button.jsx';
import FileButton from './FileButton.jsx';
import styles from './ImportPanel.module.css';
import Notice from './Notice.jsx';
import Panel from './Panel.jsx';

const TOO_LARGE = 'That is over 1 MB, which is the most. Nothing was added.';

// Adds work from a CSV file or pasted text, after a preview.
//
// item, items: what the tool holds, such as "story" and "stories".
// readFile, readText: take the text and return { problem }, or
// { found, leftOut, unused, unnamed }. found: [{ title, detail, status, ready, value }] for
// what can be added, or [{ title, problem }]. leftOut: true when some pasted
// text was not part of any item. unused: the names of columns in the file
// that the tool does not have. unnamed: true when there is text under a
// column with no name.
// onAdd gets the values.
export default function ImportPanel({
  item,
  items,
  pasteHint,
  readFile,
  readText,
  onAdd,
  onCancel,
}) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState(null);
  const [preview, setPreview] = useState(null);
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
        box.closest('main')?.focus({ preventScroll: true });
      }
    };
  }, [showing]);

  function show(result) {
    setProblem(result.problem ?? null);
    setPreview(result.problem ? null : result);
  }

  function handleFile({ status, text: fileText }) {
    if (status === 'large') return show({ problem: TOO_LARGE });
    if (status !== 'ok') {
      return show({
        problem: 'That file could not be read. Nothing was added.',
      });
    }
    show(readFile(fileText));
  }

  function handleText() {
    show(text.length > FILE_LIMIT ? { problem: TOO_LARGE } : readText(text));
  }

  const unused = preview?.unused ?? [];
  const good = preview?.found.filter((found) => !found.problem) ?? [];
  const bad = preview?.found.filter((found) => found.problem) ?? [];

  return (
    <Panel>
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
            <div>
              <FileButton
                accept=".csv,text/csv"
                limit={FILE_LIMIT}
                onRead={handleFile}
              >
                Choose a CSV file
              </FileButton>
            </div>
            <div className={styles.paste}>
              <label htmlFor={pasteId}>Or paste text</label>
              <p id={hintId} className={styles.hint}>
                {pasteHint}
              </p>
              <textarea
                id={pasteId}
                aria-describedby={hintId}
                className={styles.text}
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
            <div className={styles.buttons}>
              {good.length > 0 && (
                <Button onClick={() => onAdd(good.map(({ value }) => value))}>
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
                            found.ready ? styles.ready : styles.problem
                          }
                        >
                          {found.status}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>
    </Panel>
  );
}
