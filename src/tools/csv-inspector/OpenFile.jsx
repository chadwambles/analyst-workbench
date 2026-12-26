import { useEffect, useRef } from 'react';
import OpenCsv from '../../components/OpenCsv.jsx';
import { newId } from '../../lib/ids.js';
import { inspectInSteps } from './inspect.js';
import { OPEN, withFindings } from './logic.js';

// R7. Until a file was opened.
export default function OpenFile({ item, change, goTo, sayFailed }) {
  // The visitor can go on while the file is read.
  const latest = useRef(item);
  useEffect(() => {
    latest.current = item;
  });
  const message = useRef('');
  if (item.columns.length > 0) return null;
  return (
    <OpenCsv
      key={item.id}
      label={OPEN}
      hint="Any CSV file up to 10 MB and 100,000 rows. It is read on this device and never sent anywhere."
      readInSteps={inspectInSteps}
      sayFailed={sayFailed}
      keep={(name, result) => {
        ({ message: message.current } = withFindings(
          latest.current,
          name,
          result,
          newId,
        ));
        change((own) => withFindings(own, name, result, newId).item);
      }}
      onKept={(isHere) => {
        if (message.current) sayFailed(message.current);
        else if (isHere) goTo({ part: 'one' });
      }}
    />
  );
}
