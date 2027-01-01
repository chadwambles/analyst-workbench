import Columns from './index.jsx';
import { keepValues } from './pasted.js';
import samples from './sample.json';
import rows from './sampleRows.js';

// The samples come with their values. A visitor's own values are gone after a refresh,
// and these are read again.
for (const [paste, values] of Object.entries(rows)) keepValues(values, paste);

// The tool with invented columns in it, for trying things out. It is saved apart from the
// visitor's own columns.
export default function Sample() {
  return <Columns saveAs="column-fixer-sample" samples={samples} />;
}
