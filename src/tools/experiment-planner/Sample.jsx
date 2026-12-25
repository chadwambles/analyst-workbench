import sample from './sample.json';
import ExperimentPlanner from './index.jsx';

// The tool with invented plans in it, for trying things out. It is saved apart
// from the visitor's own plans.
export default function Sample() {
  return (
    <ExperimentPlanner saveAs="experiment-planner-sample" samples={sample} />
  );
}
