import Lookups from './index.jsx';
import { keepRows } from './pasted.js';
import samples from './sample.json';
import rows from './sampleRows.js';
import { readTable } from './tables.js';

// The samples come with their rows. A visitor's own rows are gone after a refresh, and
// these are read again.
for (const [paste, { which, text }] of Object.entries(rows))
  keepRows(readTable(text, which), paste);

// The tool with invented lookups in it, for trying things out. It is saved apart from
// the visitor's own lookups.
export default function Sample() {
  return <Lookups saveAs="lookup-builder-sample" samples={samples} />;
}
