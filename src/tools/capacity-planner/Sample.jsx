import sample from './sample.json';
import CapacityPlanner from './index.jsx';

// The tool with invented capacity plans in it, for trying things out. It is saved apart
// from the visitor's own capacity plans.
export default function Sample() {
  return <CapacityPlanner saveAs="capacity-planner-sample" samples={sample} />;
}
