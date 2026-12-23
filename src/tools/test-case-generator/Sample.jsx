import sample from './sample.json';
import TestCaseGenerator from './index.jsx';

// R12. The tool with invented test sets in it, for trying things out.
export default function Sample() {
  return <TestCaseGenerator samples={sample} />;
}
