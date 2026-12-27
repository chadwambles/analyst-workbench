import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import ColumnChoices from '../../components/ColumnChoices.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import OpenCsv from '../../components/OpenCsv.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { firstButton } from '../../lib/focusFirst.js';
import { newId } from '../../lib/ids.js';
import { tableInSteps } from '../../lib/readCsv.js';
import { isFilled } from '../../lib/sheet/work.js';
import { guessColumns, itemsFrom, unclearDate } from './columns.js';
import { readDay } from './dates.js';
import { OPEN, withFile } from './logic.js';

const PARTS = {
  title: 'Title',
  number: 'Number',
  size: 'Size',
  why: 'Why it matters',
  created: 'Created',
  started: 'Started',
  state: 'State',
};
const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );
const HINT =
  'Any CSV file up to 10 MB and 100,000 rows. It is read on this device and never sent anywhere.';

// As the calendar here says, not the one in London.
function today() {
  const now = new Date();
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function Choose({ file, onUse, onBack }) {
  const { name, headings, rows } = file;
  const [chosen, setChosen] = useState(() => guessColumns(headings));
  const [first, setFirst] = useState('month');
  const unclear = unclearDate(rows, [chosen.created, chosen.started]);
  const day = unclear && readDay(unclear);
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
            onClick={() => onUse(chosen, first === 'day')}
          >
            Use these columns
          </Button>
          <Button variant="quiet" onClick={onBack}>
            Open another file
          </Button>
        </>
      }
    >
      <p>
        {name}: {rows.length.toLocaleString('en-US')}{' '}
        {rows.length === 1 ? 'row' : 'rows'}. Which column is which?
      </p>
      <ColumnChoices
        parts={PARTS}
        headings={headings}
        chosen={chosen}
        onChoose={setChosen}
      >
        {day && (
          <ChoiceField
            label={`${unclear} is`}
            choices={{
              month: `${MONTHS[day.month - 1]} ${day.day}`,
              day: `${MONTHS[day.day - 1]} ${day.month}`,
            }}
            value={first}
            onChange={setFirst}
          />
        )}
      </ColumnChoices>
      <p>Items that are finished under "State" are left out.</p>
    </ResultBox>
  );
}

// R13. While there are no items. After that, only what was read.
function Reader({ change, addRows, sayFailed }) {
  const [file, setFile] = useState(null);
  const boxRef = useRef(null);

  function use(chosen, isDayFirst) {
    if (chosen.title === null) {
      return sayFailed('Choose the column that has the titles, under "Title".');
    }
    const read = itemsFrom(file.rows, chosen, isDayFirst);
    if (read.items.length === 0) {
      return sayFailed(
        'Nothing was added. Every item in this file is finished or has no title. Check the columns under "Title" and "State", or open another file.',
      );
    }
    sayFailed('');
    change((own) => ({
      ...withFile(own, file.name, read, today(), newId),
      items: own.items,
    }));
    // Apart from the rest, so that Undo takes the items away again.
    addRows('items', read.items);
  }
  return (
    <div ref={boxRef}>
      {file ? (
        <Choose
          file={file}
          onUse={use}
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
    </div>
  );
}

export default function OpenFile(props) {
  const { item } = props;
  if (item.items.length === 0) return <Reader key={item.id} {...props} />;
  if (!isFilled(item.file)) return null;
  return (
    <ResultBox heading="The file">
      <p>{item.file}</p>
    </ResultBox>
  );
}
