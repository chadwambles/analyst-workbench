import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import OpenCsv from '../../components/OpenCsv.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { newId } from '../../lib/ids.js';
import { MOST_ROWS, tableInSteps } from '../../lib/readCsv.js';
import { isFilled } from '../../lib/sheet/work.js';
import styles from './CategoryCleaner.module.css';
import { OPEN } from './logic.js';
import { withColumn } from './spellings.js';

const HINT =
  'Your file is never saved. This tool only keeps the different spellings, how often each one is there, and your groups.';

function Choose({ file, onUse, onBack }) {
  const { name, headings, rows } = file;
  const [chosen, setChosen] = useState(headings.length === 1 ? '0' : '');
  const words = headings.map(
    (heading, index) => heading.trim() || `Column ${index + 1}`,
  );
  return (
    <ResultBox
      heading="The file"
      hint={HINT}
      actions={
        <>
          <Button
            variant="quiet"
            // The callout still asks for a file, and this is what comes next.
            data-press={OPEN}
            onClick={() => onUse(chosen, words[chosen])}
          >
            Use this column
          </Button>
          <Button variant="quiet" onClick={onBack}>
            Open another file
          </Button>
        </>
      }
    >
      <p>
        {name}: {rows.length.toLocaleString('en-US')}{' '}
        {rows.length === 1 ? 'row' : 'rows'}.
      </p>
      <ChoiceField
        label="Column to clean"
        choices={{ ...words }}
        value={chosen}
        onChange={setChosen}
      />
    </ResultBox>
  );
}

const linesOf = (text) => text.trimEnd().split(/\r\n?|\n/);

// Chrome freezes for more than a minute with 100,000 lines in a box. So a long
// text is kept apart, and only its number of lines shows.
const MOST_SHOWN = 1000;

function Paste({ onUse, sayFailed }) {
  const [long, setLong] = useState(null);
  const boxRef = useRef(null);
  const sectionRef = useRef(null);
  const boxId = useId();

  function handlePaste(event) {
    const { value, selectionStart, selectionEnd } = event.currentTarget;
    const text =
      value.slice(0, selectionStart) +
      event.clipboardData.getData('text/plain') +
      value.slice(selectionEnd);
    if (linesOf(text).length <= MOST_SHOWN) return;
    event.preventDefault();
    sayFailed('');
    // The box goes, so the focus goes to what comes next.
    flushSync(() => setLong(text));
    sectionRef.current.querySelector('button').focus();
  }
  function use() {
    const text = long ?? boxRef.current.value;
    const lines = linesOf(text);
    if (!isFilled(text)) return sayFailed('Paste a column first.');
    if (lines.length > MOST_ROWS) {
      return sayFailed('This is over 100,000 lines. Nothing was added.');
    }
    onUse(lines);
  }
  return (
    <div ref={sectionRef}>
      <ResultBox
        heading="Or paste a column"
        actions={
          <>
            <Button variant="quiet" onClick={use}>
              Use these values
            </Button>
            {long !== null && (
              <Button
                variant="quiet"
                onClick={() => {
                  sayFailed('');
                  flushSync(() => setLong(null));
                  boxRef.current.focus();
                }}
              >
                Paste something else
              </Button>
            )}
          </>
        }
      >
        {long === null ? (
          <>
            <label htmlFor={boxId} className={styles.label}>
              One value on each line
            </label>
            <textarea
              id={boxId}
              className={styles.text}
              rows={5}
              spellCheck={false}
              ref={boxRef}
              onPaste={handlePaste}
            />
          </>
        ) : (
          <p>{linesOf(long).length.toLocaleString('en-US')} lines pasted.</p>
        )}
      </ResultBox>
    </div>
  );
}

// R8. While there are no spellings.
function Reader({ change, addRows, sayFailed }) {
  const [file, setFile] = useState(null);
  const boxRef = useRef(null);
  const focusOn = (name) => boxRef.current.querySelector(name)?.focus();

  function add(source, values) {
    sayFailed('');
    // Worked out once, so that the rows and the rest are of the same reading.
    change((own) => ({
      ...withColumn(own, source, values, newId),
      spellings: own.spellings,
    }));
    const { spellings } = withColumn({ spellings: [] }, source, values, newId);
    // Apart from the rest, so that Undo takes the spellings away again.
    addRows('spellings', spellings);
  }
  function useColumn(place, heading) {
    if (place === '') return sayFailed('Choose the column to clean.');
    const values = file.rows.map(({ cells }) => cells[place] ?? '');
    if (!values.some(isFilled)) {
      return sayFailed(
        'This column has nothing in it. Choose another one, or open another file.',
      );
    }
    add({ file: file.name, heading }, values);
  }
  return (
    <div ref={boxRef} className={styles.parts}>
      {file ? (
        <Choose
          file={file}
          onUse={useColumn}
          onBack={() => {
            sayFailed('');
            // The pressed button goes, so the focus goes to the one instead.
            flushSync(() => setFile(null));
            focusOn('button');
          }}
        />
      ) : (
        <OpenCsv
          label={OPEN}
          hint={HINT}
          readInSteps={tableInSteps}
          sayFailed={sayFailed}
          keep={(name, table) => setFile({ name, ...table })}
          onKept={(isHere) => isHere && focusOn('select')}
        />
      )}
      <Paste sayFailed={sayFailed} onUse={(lines) => add(null, lines)} />
    </div>
  );
}

export default function Adding(props) {
  const { item } = props;
  if (item.spellings.length === 0) return <Reader key={item.id} {...props} />;
  if (!isFilled(item.file)) return null;
  return (
    <ResultBox heading="The file">
      <p>{item.file}</p>
    </ResultBox>
  );
}
