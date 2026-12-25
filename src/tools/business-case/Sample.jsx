import sample from './sample.json';
import BusinessCase from './index.jsx';

// The tool with invented cases in it, for trying things out. It is saved apart
// from the visitor's own cases.
export default function Sample() {
  return <BusinessCase saveAs="business-case-sample" samples={sample} />;
}
