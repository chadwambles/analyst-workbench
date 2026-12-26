import sample from './sample.json';
import FileComparer from './index.jsx';

// The tool with invented comparisons in it, for trying things out. It is saved apart
// from the visitor's own comparisons.
export default function Sample() {
  return <FileComparer saveAs="file-comparer-sample" samples={sample} />;
}
