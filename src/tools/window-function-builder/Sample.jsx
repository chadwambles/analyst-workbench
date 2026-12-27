import sample from './sample.json';
import WindowFunctionBuilder from './index.jsx';

// The tool with invented queries in it, for trying things out. It is saved apart
// from the visitor's own queries.
export default function Sample() {
  return (
    <WindowFunctionBuilder
      saveAs="window-function-builder-sample"
      samples={sample}
    />
  );
}
