import sample from './sample.json';
import VendorScorecard from './index.jsx';

// The tool with invented scorecards in it, for trying things out. It is saved apart
// from the visitor's own scorecards.
export default function Sample() {
  return <VendorScorecard saveAs="vendor-scorecard-sample" samples={sample} />;
}
