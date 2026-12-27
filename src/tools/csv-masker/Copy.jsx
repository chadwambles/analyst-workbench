import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import TextResult from '../../components/TextResult.jsx';
import { firstButton } from '../../lib/focusFirst.js';
import { isFilled } from '../../lib/sheet/work.js';
import { linksCsv, maskedCsv } from './copy.js';
import styles from './CsvMasker.module.css';
import { CAN_MISS, linesOf } from './findings.js';
import { noteOf, notePlain, noteText } from './note.js';
import {
  countAnswered,
  memory,
  tableOf,
  whyNoCopy,
  whyNoNote,
} from './opened.js';
import { short } from './short.js';

const SHOWN = 5;

function CanMiss() {
  return (
    <>
      <p>This check can miss:</p>
      <ul className={styles.list}>
        {CAN_MISS.map((one) => (
          <li key={one}>{one}</li>
        ))}
      </ul>
      <p>
        Read the copy before you share it. If it&apos;s about health, money or
        children, ask the person who handles privacy first.
      </p>
    </>
  );
}

// R12. What the check found is saved with the plan, so it is there without the file.
export function GivesAway({ item }) {
  const opened = memory.useKept(item.id);
  const { names = [] } = tableOf(item, opened) ?? {};
  const { result, answers } = opened;
  const answered = countAnswered(result, answers);
  const lines = linesOf(item, names, answered);
  if (!lines) return null;
  return (
    <div tabIndex={-1} data-field-id={`${item.id}-check`}>
      <ResultBox heading="What the copy still gives away">
        <ul className={styles.list}>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p>
          This copy is masked, but it can still point to a person when someone
          combines it with what they already know.
        </p>
        <CanMiss />
      </ResultBox>
    </div>
  );
}

// R14.
function RealValues({ result, download }) {
  const [isAsking, setIsAsking] = useState(false);
  const boxRef = useRef(null);
  // The pressed button goes, so the focus goes to the one instead.
  function show(next) {
    flushSync(() => setIsAsking(next));
    firstButton(boxRef.current).focus();
  }
  const hint = (
    <>
      This list says which made-up value stands for which real one. Anyone who
      has it can undo the masking. Don&apos;t send it, and keep it apart from
      the copy. It is not saved here.
    </>
  );
  return (
    <div ref={boxRef}>
      <ResultBox heading="The list of real values">
        <p>{hint}</p>
        {isAsking && (
          <p className={styles.question}>
            Download a file with real names and other private values in it?
          </p>
        )}
        <div className={styles.buttons}>
          {isAsking ? (
            <>
              <Button variant="quiet" onClick={() => show(false)}>
                Cancel
              </Button>
              <Button
                variant="quiet"
                onClick={() => {
                  download(
                    'real-values-do-not-share.csv',
                    linksCsv(result),
                    'text/csv',
                  );
                  show(false);
                }}
              >
                Download the real values
              </Button>
            </>
          ) : (
            <Button variant="quiet" onClick={() => show(true)}>
              Download this list
            </Button>
          )}
        </div>
      </ResultBox>
    </div>
  );
}

// R13.
export function TheCopy({ item, copy, download }) {
  const opened = memory.useKept(item.id);
  if (item.columns.length === 0) return null;
  const why = whyNoCopy(item, opened);
  const result = why ? undefined : opened.result;
  const note = noteOf(item, result);
  const noNote = whyNoNote(item, opened);
  return (
    <div className={styles.parts}>
      {why ? (
        <ResultBox heading="The masked copy">
          <p>{why}</p>
        </ResultBox>
      ) : (
        <ResultBox
          heading="The masked copy"
          actions={
            <Button
              variant="quiet"
              onClick={() =>
                download('masked.csv', maskedCsv(result), 'text/csv')
              }
            >
              Download the masked copy
            </Button>
          }
          hint={
            result.rows.length > SHOWN
              ? `The first ${SHOWN} of ${result.rows.length.toLocaleString('en-US')} rows. The download has them all.`
              : undefined
          }
        >
          <ResultTable
            name="The masked copy"
            columns={result.headings.map(short)}
            rows={result.rows
              .slice(0, SHOWN)
              .map((cells, id) => ({ id, cells: cells.map(short) }))}
          />
          <CanMiss />
        </ResultBox>
      )}
      {noNote && (
        <ResultBox heading="The note to send along">
          <p>{noNote}</p>
        </ResultBox>
      )}
      {note && !noNote && (
        <TextResult
          heading="The note to send along"
          result={note}
          text={noteText(item, result)}
          what="note"
          action="Copy the note"
          copy={copy}
        >
          <Button
            variant="quiet"
            onClick={() => copy(notePlain(item, result), 'note')}
          >
            Copy as plain text
          </Button>
        </TextResult>
      )}
      {!why && result.links.some(({ real }) => isFilled(real)) && (
        <RealValues key={opened.code} result={result} download={download} />
      )}
    </div>
  );
}
