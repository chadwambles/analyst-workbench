import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from './Button.jsx';
import { useDropPlace } from './dropPlaces.js';
import FileButton from './FileButton.jsx';
import Menu from './Menu.jsx';
import ResultBox from './ResultBox.jsx';
import { inTurns } from '../lib/inTurns.js';
import { isTyping } from '../lib/isTyping.js';
import { MOST_BYTES, PROBLEMS } from '../lib/readCsv.js';

// Opens a CSV file of the visitor and reads it in steps, with a "Stop" button. The
// page never freezes.
//
// label: the words on the button. hint: what the visitor should know, under the
// box. readInSteps: a function that gets the text and returns a generator. It
// yields how many rows were read, and returns { problem } or the result.
// keep(name, result): puts it in the tool. onKept(isHere, name, result): after
// that. isHere: the focus is still here, so it can go on to the next part.
// dropWords: what is said over the box while a file is dragged over the page.
// opened: what to say about a file that was opened before. children: more in the box.
// ref: gets { readText(text) }, for rows that were pasted. They are read as a file without a
// name. others: more choices beside the file, as in Menu. The button is
// a menu then, with fileWords for the file. startsOpen and summary: as in ResultBox.
export default function OpenCsv({
  heading = 'The file',
  hint,
  label,
  readInSteps,
  keep,
  onKept,
  sayFailed,
  opened,
  dropWords = 'Drop it to open the file',
  others,
  fileWords,
  startsOpen,
  summary,
  ref,
  children,
}) {
  const [rows, setRows] = useState(null);
  // The file being read, so that a stopped one is not kept.
  const reading = useRef(null);
  const boxRef = useRef(null);
  const [wasStopped, setWasStopped] = useState(false);

  // A file can still be on its way when the visitor has left.
  const isShown = useRef(true);
  useEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
      reading.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    readText: (text) => read({ status: 'ok', text, name: '' }),
  }));

  useDropPlace({
    words: dropWords,
    take: read,
    limit: MOST_BYTES,
    box: boxRef,
  });

  // The button that was pressed is gone, so the focus goes to the one instead.
  const isReading = rows !== null;
  useEffect(() => {
    if (isTyping() || !(isReading || wasStopped)) return;
    boxRef.current.querySelector('button').focus();
  }, [isReading, wasStopped]);

  function finish(name, result) {
    if (result.problem) {
      setRows(null);
      return sayFailed(result.problem);
    }
    // The visitor may have gone on with something else meanwhile.
    const isHere =
      document.activeElement === document.body ||
      boxRef.current.contains(document.activeElement);
    // At once, or the button of a file that was read quickly takes the focus.
    flushSync(() => {
      setRows(null);
      keep(name, result);
    });
    onKept?.(isHere, name, result);
  }

  async function read({ status, text, name }) {
    if (!isShown.current) return undefined;
    if (status !== 'ok') {
      return sayFailed(status === 'large' ? PROBLEMS.large : PROBLEMS.failed);
    }
    // What went wrong with an earlier file.
    sayFailed('');
    const steps = readInSteps(text);
    reading.current = steps;
    setWasStopped(false);
    // Shown at once. Safari can read a whole file before React gets a turn.
    flushSync(() => setRows(0));
    let result;
    try {
      result = await inTurns(
        steps,
        () => reading.current === steps,
        (count) => flushSync(() => setRows(count)),
      );
    } catch {
      result = { problem: PROBLEMS.failed };
    }
    if (!result) return undefined;
    reading.current = null;
    return finish(name, result);
  }

  function stop() {
    reading.current = null;
    setRows(null);
    setWasStopped(true);
  }

  const file = {
    accept: '.csv,.tsv,.txt,text/csv,text/plain',
    limit: MOST_BYTES,
    onRead: read,
  };
  return (
    <div ref={boxRef}>
      <ResultBox
        heading={heading}
        hint={hint}
        startsOpen={startsOpen}
        summary={summary}
        actions={
          <>
            {isReading && (
              <Button variant="quiet" onClick={stop}>
                Stop
              </Button>
            )}
            {others ? (
              <Menu
                label={label}
                choices={[{ words: fileWords, ...file }, ...others]}
              />
            ) : (
              <FileButton variant="quiet" {...file}>
                {label}
              </FileButton>
            )}
          </>
        }
      >
        <p>
          {isReading
            ? `Reading row ${rows.toLocaleString('en-US')}`
            : opened || 'No file yet.'}
        </p>
        {children}
      </ResultBox>
    </div>
  );
}
