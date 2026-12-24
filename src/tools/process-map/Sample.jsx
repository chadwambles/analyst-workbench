import sample from './sample.json';
import ProcessMap from './index.jsx';

// The tool with invented maps in it, for trying things out. It is saved apart
// from the visitor's own maps.
export default function Sample() {
  return <ProcessMap saveAs="process-map-sample" samples={sample} />;
}
