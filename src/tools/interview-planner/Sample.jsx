import sample from './sample.json';
import InterviewPlanner from './index.jsx';

// The tool with invented interviews in it, for trying things out. It is saved apart
// from the visitor's own interviews.
export default function Sample() {
  return (
    <InterviewPlanner saveAs="interview-planner-sample" samples={sample} />
  );
}
