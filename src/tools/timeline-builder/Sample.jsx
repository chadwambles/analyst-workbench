import sample from './sample.json';
import TimelineBuilder from './index.jsx';

// The tool with invented timelines in it, for trying things out. It is saved apart
// from the visitor's own timelines.
export default function Sample() {
  return <TimelineBuilder saveAs="timeline-builder-sample" samples={sample} />;
}
