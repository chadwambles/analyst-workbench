import sample from './sample.json';
import OutcomeRoadmap from './index.jsx';

// The tool with invented roadmaps in it, for trying things out. It is saved apart
// from the visitor's own roadmaps.
export default function Sample() {
  return <OutcomeRoadmap saveAs="outcome-roadmap-sample" samples={sample} />;
}
