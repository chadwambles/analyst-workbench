import sample from './sample.json';
import TestCaseGenerator from './index.jsx';

// R12. The tool with invented test sets in it, for trying things out. It is
// saved apart from the visitor's own test sets.
export default function Sample() {
  return (
    <TestCaseGenerator saveAs="test-case-generator-sample" samples={sample} />
  );
}
