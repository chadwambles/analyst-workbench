import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import OpenCsv from '../../components/OpenCsv.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { newId } from '../../lib/ids.js';
import { inTurns } from '../../lib/inTurns.js';
import { tableInSteps } from '../../lib/readCsv.js';
import { isFilled } from '../../lib/sheet/work.js';
import { codeOf, compareInSteps, withCounts } from './compare.js';
import styles from './FileComparer.module.css';
import { fieldOf, SIDES, uniqueColumns, withFile, withWhere } from './files.js';
import { STATUS } from './logic.js';
import {
  keepFile,
  keepLines,
  openedIn,
  tablesOf,
  useOpened,
} from './opened.js';

const PRIVATE =
  'The rows of your files are never saved. Open both files again to see the changes themselves, or to compare again.';

function aboutFiles(item, tables) {
  if (!tables.old || !tables.new) {
    return isFilled(item.oldFile) && isFilled(item.newFile)
      ? PRIVATE
      : 'Open both files first.';
  }
  const names = uniqueColumns(item, tables);
  return names.length === 0
    ? 'No column is different in every row. You may need two or more together.'
    : `Different in every row of both files: ${names.join(', ')}. One of these may be what makes a row unique.`;
}

const partOf = (id, part) =>
  document.querySelector(`[data-field-id="${id}-${part}"]`);

// R9.
function Compare({ item, latest, sayFailed }) {
  const opened = useOpened(item.id);
  const { letters, numbers, oldFile, newFile } = item;
  const about = useMemo(() => {
    const settings = { letters, numbers, oldFile, newFile };
    return aboutFiles(settings, tablesOf(settings, opened));
  }, [letters, numbers, oldFile, newFile, opened]);
  const [isBusy, setIsBusy] = useState(false);
  // The one that is going on, so that a stopped one is not kept.
  const going = useRef(null);
  const boxRef = useRef(null);
  useEffect(
    () => () => {
      going.current = null;
    },
    [],
  );

  async function compare() {
    if (going.current) return;
    const tables = tablesOf(item, opened);
    if (!tables.old || !tables.new) return sayFailed('Open both files first.');
    sayFailed('');
    const steps = compareInSteps(item, tables);
    going.current = steps;
    // Shown at once. Safari can do all of it before React gets a turn.
    flushSync(() => setIsBusy(true));
    const result = await inTurns(
      steps,
      () => going.current === steps,
      () => {},
    );
    if (!result) return;
    going.current = null;
    setIsBusy(false);
    if (result.problem) return sayFailed(result.problem);
    // Another file can have been opened meanwhile.
    const now = tablesOf(latest.current.item, openedIn(item.id));
    if (now.old !== tables.old || now.new !== tables.new) return;
    const isHere =
      document.activeElement === document.body ||
      boxRef.current.contains(document.activeElement) ||
      document.activeElement.textContent === STATUS.toCompare;
    // With the code of what was compared. The choices can be others by now.
    const code = codeOf(item);
    keepLines(item.id, result.lines, code);
    flushSync(() =>
      latest.current.change((own) => ({
        ...withCounts(withWhere(own, tables), result),
        settings: code,
      })),
    );
    if (isHere) partOf(item.id, 'summary')?.querySelector('button').focus();
  }
  function stop() {
    going.current = null;
    // The pressed button goes, so the focus goes to the one that starts it.
    flushSync(() => setIsBusy(false));
    boxRef.current.querySelector('button').focus();
  }

  return (
    <div ref={boxRef}>
      <ResultBox
        heading="Compare them"
        actions={
          <>
            <Button variant="quiet" onClick={compare}>
              {STATUS.toCompare}
            </Button>
            {isBusy && (
              <Button variant="quiet" onClick={stop}>
                Stop
              </Button>
            )}
          </>
        }
      >
        <p>{isBusy ? 'Comparing' : about}</p>
      </ResultBox>
    </div>
  );
}

// R8.
export default function Files(props) {
  const { item, sayFailed } = props;
  // Reading takes a moment, and the visitor can type meanwhile.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  function keep(side, name, table) {
    const { item: own, changeAll } = latest.current;
    const tables = { ...tablesOf(own, openedIn(own.id)), [side]: table };
    const { problem, comparison } = withFile(own, side, name, tables, newId);
    if (problem) return sayFailed(problem);
    keepFile(own.id, side, comparison[fieldOf[side]], table);
    changeAll(() => comparison, 'File opened.');
  }

  return (
    <div className={styles.parts} key={item.id}>
      {SIDES.map((side) => {
        const line = item[fieldOf[side]];
        return (
          <div key={side} data-field-id={`${item.id}-${fieldOf[side]}`}>
            <OpenCsv
              heading={`The ${side} file`}
              label={
                isFilled(line)
                  ? `Open another ${side} file`
                  : STATUS[side === 'old' ? 'noOld' : 'noNew']
              }
              opened={line}
              readInSteps={tableInSteps}
              sayFailed={sayFailed}
              keep={(name, table) => keep(side, name, table)}
              onKept={(isHere) =>
                isHere &&
                partOf(item.id, fieldOf[side])?.querySelector('button').focus()
              }
            />
          </div>
        );
      })}
      <Compare item={item} latest={latest} sayFailed={sayFailed} />
    </div>
  );
}
