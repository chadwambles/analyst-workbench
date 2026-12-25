import sample from './sample.json';
import DecisionTable from './index.jsx';

// The tool with invented rules in it, for trying things out. It is saved apart
// from the visitor's own rules.
export default function Sample() {
  return <DecisionTable saveAs="decision-table-sample" samples={sample} />;
}
