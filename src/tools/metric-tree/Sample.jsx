import sample from './sample.json';
import MetricTree from './index.jsx';

// The tool with invented trees in it, for trying things out. It is saved apart
// from the visitor's own trees.
export default function Sample() {
  return <MetricTree saveAs="metric-tree-sample" samples={sample} />;
}
