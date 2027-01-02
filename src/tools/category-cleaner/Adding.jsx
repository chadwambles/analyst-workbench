import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import OpenCsv from '../../components/OpenCsv.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { firstButton, focusFirst } from '../../lib/focusFirst.js';
import { newId } from '../../lib/ids.js';
import { MOST_ROWS, tableInSteps } from '../../lib/readCsv.js';
import { isFilled } from '../../lib/sheet/work.js';
import styles from './CategoryCleaner.module.css';
import { NEXT, OPEN } from './logic.js';
import { valuesOf, withColumn } from './spellings.js';

const HINT =
  'Your file is never saved. This tool only keeps the names of the file and the column, the different spellings, how often each one appears, and your groups.';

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
    firstButton(sectionRef.current).focus();
  }
  function use() {
    const text = long ?? boxRef.current.value;
    const lines = linesOf(text);
    if (!isFilled(text)) return sayFailed('Paste a column first.');
    if (lines.length > MOST_ROWS) {
      return sayFailed('This is over 100,000 lines. Nothing was added.');
    }
    const values = valuesOf(text);
    if (!values) {
      return sayFailed(
        'This is more than one column. Copy only the one to clean.',
      );
    }
    onUse(values);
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
              One value on each line, without the heading
            </label>
            <textarea
              id={boxId}
              className={styles.text}
              rows={5}
              spellCheck={false}
              // Without it, Chrome and Edge write what is in here to a file of their own.
              autoComplete="off"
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
function Reader({ item, changeAll, sayFailed }) {
  const [file, setFile] = useState(null);
  const boxRef = useRef(null);

  function add(source, values) {
    sayFailed('');
    const next = withColumn(item, source, values, newId);
    const { length } = next.spellings;
    flushSync(() =>
      changeAll(
        () => next,
        `Added ${length} ${length === 1 ? 'spelling' : 'spellings'}.`,
      ),
    );
    focusFirst(item.id, NEXT);
  }
  function useColumn(place, heading) {
    if (place === '') return sayFailed('Choose the column to clean.');
    const values = file.rows.map(({ cells }) => cells[place] ?? '');
    if (!values.some(isFilled)) {
      return sayFailed(
        'This column has nothing in it. Choose another one, or open another file.',
      );
    }
    const hasHeading = isFilled(file.headings[place]);
    add({ file: file.name, heading, hasHeading }, values);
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
            firstButton(boxRef.current).focus();
          }}
        />
      ) : (
        <OpenCsv
          label={OPEN}
          hint={HINT}
          readInSteps={tableInSteps}
          sayFailed={sayFailed}
          keep={(name, table) => setFile({ name, ...table })}
          onKept={(isHere) =>
            isHere && boxRef.current.querySelector('select')?.focus()
          }
        />
      )}
      <Paste sayFailed={sayFailed} onUse={(values) => add(null, values)} />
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
