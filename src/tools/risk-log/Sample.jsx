import sample from './sample.json';
import RiskLog from './index.jsx';

// The tool with invented logs in it, for trying things out. It is saved apart
// from the visitor's own logs.
export default function Sample() {
  return <RiskLog saveAs="risk-log-sample" samples={sample} />;
}
