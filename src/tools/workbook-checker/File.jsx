import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { useDropPlace } from '../../components/dropPlaces.js';
import FileButton from '../../components/FileButton.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import Sign from '../../components/Sign.jsx';
import { isTyping } from '../../lib/isTyping.js';
import { readBytes } from '../../lib/readFile.js';
import { isFilled } from '../../lib/sheet/work.js';
import { keepStopped, lookInto, MOST_BYTES, useStopped } from './opened.js';
import { counted, HAS_NO_ANSWER, sayDate } from './say.js';
import { looksLikeAnother } from './versions.js';
import styles from './WorkbookChecker.module.css';

const ACCEPT =
  '.xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel.sheet.macroEnabled.12';

function Another({ item, asked, answer }) {
  const boxRef = useRef(null);
  useEffect(() => {
    if (!isTyping()) boxRef.current.focus();
  }, []);
  const question = 'This looks like another workbook. Open it as a new one?';
  return (
    <div
      ref={boxRef}
      className={styles.ask}
      role="group"
      tabIndex={-1}
      aria-label={question}
    >
      <h3>{question}</h3>
      <p className={styles.small}>
        No sheet in {asked.file} has the name of a sheet in{' '}
        {item.file.trim() || 'this workbook'}.
      </p>
      <div>
        {[
          ['new', 'Open it as a new one'],
          ['newer', 'It is a newer version'],
          ['', 'Cancel'],
        ].map(([id, words]) => (
          <Button key={words} variant="quiet" once onClick={() => answer(id)}>
            {words}
          </Button>
        ))}
      </div>
    </div>
  );
}

// R7 and R12. take(what) puts what was found in this workbook, and takeNew(what) in a new one.
export default function File({ item, take, takeNew, say }) {
  // As it is when the file was read, and not as it was when that began.
  const latest = useRef(null);
  useLayoutEffect(() => {
    latest.current = { item, take };
  });
  const wasStopped = useStopped(item);
  const boxRef = useRef(null);
  // The file that is being read, so that a stopped one adds nothing.
  const reading = useRef(null);
  const [isReading, setIsReading] = useState(false);
  const [problem, setProblem] = useState('');
  // What was read, and waits for an answer.
  const [asked, setAsked] = useState(null);
  const hasFile = isFilled(item.file);
  const isNewer = hasFile || item.findings.length > 0;

  useEffect(
    () => () => {
      if (reading.current) keepStopped(item.id, true);
      reading.current = null;
    },
    [item.id],
  );
  const focusButton = () => {
    if (!isTyping()) boxRef.current.querySelector('[data-open] button').focus();
  };

  async function read(file) {
    // Somebody opened another workbook before the file was there.
    if (!boxRef.current) return keepStopped(item.id, true);
    const own = {};
    reading.current = own;
    const isWanted = () => reading.current === own;
    flushSync(() => {
      setProblem('');
      setAsked(null);
      setIsReading(true);
      keepStopped(item.id, false);
    });
    if (!isTyping()) boxRef.current.querySelector('[data-open] button').focus();
    say('Reading your workbook...');
    const result = await lookInto(file, isWanted);
    if (!result || !isWanted()) return;
    reading.current = null;
    // Or the same words are not read out for the next file.
    say('');
    // Somebody can have gone on with something else meanwhile.
    const isHere =
      document.activeElement === document.body ||
      boxRef.current.contains(document.activeElement);
    if (result.problem) {
      flushSync(() => {
        setIsReading(false);
        setProblem(result.problem);
      });
      if (isHere) focusButton();
      return;
    }
    const what = {
      ...result,
      file: file.name,
      size: file.size,
      now: new Date().toISOString(),
    };
    if (isNewer && looksLikeAnother(latest.current.item, result.book)) {
      flushSync(() => {
        setIsReading(false);
        setAsked(what);
      });
      return;
    }
    flushSync(() => setIsReading(false));
    latest.current.take(what, isHere);
  }
  function stop() {
    reading.current = null;
    flushSync(() => setIsReading(false));
    say('');
    focusButton();
  }
  function answer(id) {
    const what = asked;
    flushSync(() => setAsked(null));
    if (id === 'new') takeNew(what);
    else if (id === 'newer') take(what, true);
    else focusButton();
  }

  useDropPlace({
    words: isNewer ? 'Drop a newer version here' : 'Drop the workbook here',
    limit: MOST_BYTES,
    box: boxRef,
    read: readBytes,
    take: read,
  });

  return (
    <div ref={boxRef} className={styles.part}>
      <ResultBox
        heading="The file"
        actions={
          <span data-open>
            {isReading ? (
              <Button variant="quiet" onClick={stop}>
                Stop
              </Button>
            ) : (
              <FileButton
                variant="quiet"
                accept={ACCEPT}
                limit={MOST_BYTES}
                read={readBytes}
                onRead={read}
              >
                {isNewer ? 'Open a newer version' : 'Open an Excel file'}
              </FileButton>
            )}
          </span>
        }
      >
        <p className={styles.words}>
          {isReading ? (
            'Reading your workbook...'
          ) : hasFile ? (
            <>
              <span data-own>{item.file}</span>
              {item.sheetCount &&
                `, ${counted(item.sheetCount, 'sheet')} and ${counted(item.formulaCount, 'formula')}`}
            </>
          ) : (
            'No file yet.'
          )}
        </p>
        {problem && (
          <p role="alert" className={styles.problem}>
            {problem}
          </p>
        )}
        {wasStopped && !isReading && !problem && (
          <p className={styles.small}>
            The reading stopped when you left this workbook. Open the file
            again.
          </p>
        )}
        {item.unread && (
          <p className={styles.warn}>
            <Sign name="found" />
            <span>Only partly read. {item.unread}</span>
          </p>
        )}
        {hasFile && !item.sheets && !isReading && (
          <p className={styles.small}>
            An imported workbook doesn&apos;t say if all of the file was read.
            Open the file again to be sure.
          </p>
        )}
        {item.unsaved && (
          <p className={styles.small}>{HAS_NO_ANSWER(Number(item.unsaved))}</p>
        )}
        {hasFile && item.checked ? (
          <p className={styles.small}>Checked on {sayDate(item.checked)}.</p>
        ) : (
          !isReading &&
          !hasFile && (
            <p className={styles.small}>
              An .xlsx or .xlsm file, up to 10 MB. You can also drop it here. It
              is never changed.
            </p>
          )
        )}
        {asked && <Another item={item} asked={asked} answer={answer} />}
      </ResultBox>
    </div>
  );
}
