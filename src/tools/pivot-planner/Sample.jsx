import Pivots from './index.jsx';
import { keepRows } from './opened.js';
import { prepare } from './rows.js';
import samples from './sample.json';
import rows from './sampleRows.js';

// The samples come with their rows. A visitor's own rows are gone after a refresh, and these
// are made again.
for (const [opened, { name, ...table }] of Object.entries(rows))
  keepRows(prepare(table), name, opened);

// The tool with invented pivots in it, for trying things out. It is saved apart from the
// visitor's own pivots.
export default function Sample() {
  return <Pivots saveAs="pivot-planner-sample" samples={samples} />;
}
