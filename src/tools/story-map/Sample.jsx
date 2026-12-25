import sample from './sample.json';
import StoryMap from './index.jsx';

// The tool with invented maps in it, for trying things out. It is saved apart
// from the visitor's own maps.
export default function Sample() {
  return <StoryMap saveAs="story-map-sample" samples={sample} />;
}
