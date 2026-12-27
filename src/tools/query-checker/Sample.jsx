import sample from './sample.json';
import QueryChecker from './index.jsx';

// The tool with invented queries in it, for trying things out. It is saved apart
// from the visitor's own queries.
export default function Sample() {
  return <QueryChecker saveAs="query-checker-sample" samples={sample} />;
}
