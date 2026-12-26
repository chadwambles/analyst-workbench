import sample from './sample.json';
import BacklogHealth from './index.jsx';

// The tool with invented backlogs in it, for trying things out. It is saved apart
// from the visitor's own backlogs.
export default function Sample() {
  return <BacklogHealth saveAs="backlog-health-sample" samples={sample} />;
}
