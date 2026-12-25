import sample from './sample.json';
import AssumptionTester from './index.jsx';

// The tool with invented ideas in it, for trying things out. It is saved apart
// from the visitor's own ideas.
export default function Sample() {
  return (
    <AssumptionTester saveAs="assumption-tester-sample" samples={sample} />
  );
}
