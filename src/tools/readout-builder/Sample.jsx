import sample from './sample.json';
import ReadoutBuilder from './index.jsx';

// The tool with invented readouts in it, for trying things out. It is saved apart
// from the visitor's own readouts.
export default function Sample() {
  return <ReadoutBuilder saveAs="readout-builder-sample" samples={sample} />;
}
