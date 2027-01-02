import AiTestSetBuilder from './index.jsx';
import samples from './sample.json';

// The tool with invented test sets in it, for trying things out. It is saved apart from
// the visitor's own test sets.
export default function Sample() {
  return <AiTestSetBuilder saveAs="ai-test-set-sample" samples={samples} />;
}
