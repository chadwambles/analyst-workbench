import sample from './sample.json';
import UatPlanner from './index.jsx';

// The tool with invented test plans in it, for trying things out. It is saved apart
// from the visitor's own test plans.
export default function Sample() {
  return <UatPlanner saveAs="uat-planner-sample" samples={sample} />;
}
