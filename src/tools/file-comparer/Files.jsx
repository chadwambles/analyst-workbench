import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import OpenCsv from '../../components/OpenCsv.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { firstButton } from '../../lib/focusFirst.js';
import { looksLikeData } from '../../lib/columnNames.js';
import { newId } from '../../lib/ids.js';
import { inTurns } from '../../lib/inTurns.js';
import { isTyping } from '../../lib/isTyping.js';
import { tableInSteps } from '../../lib/readCsv.js';
import { isFilled } from '../../lib/sheet/work.js';
import { choicesOf, compareInSteps, withCounts } from './compare.js';
import styles from './FileComparer.module.css';
import {
  fieldOf,
  SIDES,
  uniqueColumns,
  withFile,
  withSkipped,
} from './files.js';
import { STATUS } from './logic.js';
import { memory, tablesOf } from './opened.js';

const PRIVATE =
  'The rows of your files are never saved. To see each change or compare again, open both files again.';

function aboutFiles(item, tables) {
  if (!tables.old || !tables.new) {
    return isFilled(item.oldFile) && isFilled(item.newFile)
      ? PRIVATE
      : 'Open both files first.';
  }
  const names = uniqueColumns(item, tables);
  if (names.length === 1) {
    return `This column has a different value in every row: ${names[0]}. It may be what makes a row unique.`;
  }
  return names.length === 0
    ? 'No single column has a different value in every row. You may need two or more columns together.'
    : `These columns have a different value in every row: ${names.join(', ')}. One of them may be what makes a row unique.`;
}

const partOf = (id, part) =>
  document.querySelector(`[data-field-id="${id}-${part}"]`);

// R9.
function Compare({ item, latest, sayFailed }) {
  const opened = memory.useKept(item.id);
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
    const now = tablesOf(latest.current.item, memory.get(item.id));
    if (now.old !== tables.old || now.new !== tables.new) return;
    // The visitor may have gone on with something else meanwhile. Safari gives a
    // pressed button no focus, so this looks for a field.
    const goesOn = isTyping();
    const { item: own, change } = latest.current;
    const next = withCounts(withSkipped(own, tables, newId), result);
    // The choices can be others by now. Then the counts are out of date at once.
    if (choicesOf(own) !== choicesOf(item)) next.settings = 'changed';
    memory.keep(item.id, { lines: result.lines, code: next.settings });
    flushSync(() => change(() => next));
    if (!goesOn) firstButton(partOf(item.id, 'summary'))?.focus();
  }
  function stop() {
    going.current = null;
    // The pressed button goes, so the focus goes to the one that starts it.
    flushSync(() => setIsBusy(false));
    firstButton(boxRef.current).focus();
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
    const { item: own, change, changeAll } = latest.current;
    const tables = { ...tablesOf(own, memory.get(own.id)), [side]: table };
    const { problem, comparison } = withFile(own, side, name, tables, newId);
    if (problem) {
      sayFailed(problem);
      return;
    }
    // The changes were of the files before.
    memory.keep(own.id, {
      [side]: { line: comparison[fieldOf[side]], table },
      lines: null,
    });
    // Undo to a file with the same name and size can't be told from this one.
    if (comparison[fieldOf[side]] === own[fieldOf[side]]) {
      change(() => comparison);
    } else changeAll(() => comparison, 'File opened.');
    if (looksLikeData(table)) {
      sayFailed(
        `The first row of the ${side} file looks like data, not like headings. Headings are saved, and rows never are. If this row has private values in it, press Undo, add a row with headings to the file, and open it again.`,
      );
    }
  }

  return (
    <div className={styles.parts} key={item.id}>
      {SIDES.map((side) => {
        const line = item[fieldOf[side]];
        return (
          <div key={side} data-field-id={`${item.id}-${fieldOf[side]}`}>
            <OpenCsv
              heading={`The ${side} file`}
              dropWords={`Drop it to open the ${side} file`}
              label={
                isFilled(line)
                  ? `Open another ${side} file`
                  : STATUS[side === 'old' ? 'noOld' : 'noNew']
              }
              opened={line}
              readInSteps={tableInSteps}
              sayFailed={sayFailed}
              keep={(name, table) => keep(side, name, table)}
              onKept={(isHere, name, table) => {
                // Not after a message about a file that doesn't fit.
                const isKept = memory.get(item.id)[side]?.table === table;
                if (isHere && isKept) {
                  firstButton(partOf(item.id, fieldOf[side]))?.focus();
                }
              }}
            />
          </div>
        );
      })}
      <Compare item={item} latest={latest} sayFailed={sayFailed} />
    </div>
  );
}
