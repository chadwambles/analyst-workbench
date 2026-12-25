import sample from './sample.json';
import AccessMatrix from './index.jsx';

// The tool with invented matrices in it, for trying things out. It is saved apart
// from the visitor's own matrices.
export default function Sample() {
  return <AccessMatrix saveAs="access-matrix-sample" samples={sample} />;
}
