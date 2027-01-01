import RuleSets from './index.jsx';
import samples from './sample.json';

// The tool with invented rule sets in it, for trying things out. It is saved apart from
// the visitor's own rule sets.
export default function Sample() {
  return <RuleSets saveAs="conditional-formula-sample" samples={samples} />;
}
