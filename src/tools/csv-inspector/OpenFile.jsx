import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import FileButton from '../../components/FileButton.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { newId } from '../../lib/ids.js';
import { inspectInSteps, MOST_BYTES, PROBLEMS } from './inspect.js';
import { OPEN, withFindings } from './logic.js';

// How long to read before the page gets a turn, in milliseconds.
const TURN = 30;

function Reader({ item, change, goTo, sayFailed }) {
  const [rows, setRows] = useState(null);
  // The file being read, so that a stopped one is not kept.
  const reading = useRef(null);
  const boxRef = useRef(null);
  const latest = useRef(item);
  useEffect(() => {
    latest.current = item;
  });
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
    const { message } = withFindings(latest.current, name, result, newId);
    // At once, or the button of a file that was read quickly takes the focus.
    flushSync(() => {
      setRows(null);
      change((own) => withFindings(own, name, result, newId).item);
    });
    if (isHere) goTo({ part: 'one' });
    if (message) sayFailed(message);
  }

  async function read({ status, text, name }) {
    if (!isShown.current) return undefined;
    if (status !== 'ok') {
      return sayFailed(status === 'large' ? PROBLEMS.large : PROBLEMS.failed);
    }
    // What went wrong with an earlier file.
    sayFailed('');
    const steps = inspectInSteps(text);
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
        heading="The file"
        hint="Any CSV file up to 10 MB and 100,000 rows. It is read on this device and never sent anywhere."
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
              {OPEN}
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

// R7. Until a file was opened.
export default function OpenFile(props) {
  const { item } = props;
  if (item.columns.length > 0) return null;
  return <Reader key={item.id} {...props} />;
}
