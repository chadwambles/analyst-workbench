import sample from './sample.json';
import RaciChecker from './index.jsx';

// The tool with invented charts in it, for trying things out. It is saved apart
// from the visitor's own charts.
export default function Sample() {
  return <RaciChecker saveAs="raci-checker-sample" samples={sample} />;
}
