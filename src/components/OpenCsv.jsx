import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from './Button.jsx';
import FileButton from './FileButton.jsx';
import ResultBox from './ResultBox.jsx';
import { MOST_BYTES, PROBLEMS } from '../lib/readCsv.js';

// How long to read before the page gets a turn, in milliseconds.
const TURN = 30;

// Opens a CSV file of the visitor and reads it in steps, with a "Stop" button. The
// page never freezes.
//
// label: the words on the button. hint: what the visitor should know, under the
// box. readInSteps: a function that gets the text and returns a generator. It
// yields how many rows were read, and returns { problem } or the result.
// keep(name, result): puts it in the tool. onKept(isHere, name, result): after
// that. isHere: the focus is still here, so it can go on to the next part.
export default function OpenCsv({
  heading = 'The file',
  hint,
  label,
  readInSteps,
  keep,
  onKept,
  sayFailed,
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

  // The button that was pressed is gone, so the focus goes to the one instead.
  const isReading = rows !== null;
  useEffect(() => {
    if (isReading || wasStopped) boxRef.current.querySelector('button').focus();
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
    let step = { done: false };
    while (!step.done) {
      await new Promise((resolve) => setTimeout(resolve));
      if (reading.current !== steps) return;
      const end = performance.now() + TURN;
      try {
        do step = steps.next();
        while (!step.done && performance.now() < end);
      } catch {
        step = { done: true, value: { problem: PROBLEMS.failed } };
      }
      if (!step.done) flushSync(() => setRows(step.value));
    }
    reading.current = null;
    finish(name, step.value);
  }

  function stop() {
    reading.current = null;
    setRows(null);
    setWasStopped(true);
  }

  return (
    <div ref={boxRef}>
      <ResultBox
        heading={heading}
        hint={hint}
        actions={
          <>
            {isReading && (
              <Button variant="quiet" onClick={stop}>
                Stop
              </Button>
            )}
            <FileButton
              variant="quiet"
              accept=".csv,.tsv,.txt,text/csv,text/plain"
              limit={MOST_BYTES}
              onRead={read}
            >
              {label}
            </FileButton>
          </>
        }
      >
        <p>
          {isReading
            ? `Reading row ${rows.toLocaleString('en-US')}`
            : 'No file yet.'}
        </p>
      </ResultBox>
    </div>
  );
}
