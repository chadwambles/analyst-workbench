import sample from './sample.json';
import TraceabilityMatrix from './index.jsx';

// R11. The tool with invented matrices in it, for trying things out. It is
// saved apart from the visitor's own matrices.
export default function Sample() {
  return (
    <TraceabilityMatrix saveAs="traceability-matrix-sample" samples={sample} />
  );
}
