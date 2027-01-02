import sample from './sample.json';
import AiCost from './index.jsx';

// The tool with invented estimates in it, for trying things out. It is saved apart
// from the visitor's own estimates.
export default function Sample() {
  return <AiCost saveAs="ai-cost-sample" samples={sample} />;
}
