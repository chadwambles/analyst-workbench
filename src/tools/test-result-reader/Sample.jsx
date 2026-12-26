import sample from './sample.json';
import TestResultReader from './index.jsx';

// The tool with invented test results in it, for trying things out. It is saved apart
// from the visitor's own test results.
export default function Sample() {
  return (
    <TestResultReader saveAs="test-result-reader-sample" samples={sample} />
  );
}
