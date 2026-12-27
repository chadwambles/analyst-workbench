import sample from './sample.json';
import GapAnalysis from './index.jsx';

// The tool with invented gap analyses in it, for trying things out. It is saved apart
// from the visitor's own gap analyses.
export default function Sample() {
  return <GapAnalysis saveAs="gap-analysis-sample" samples={sample} />;
}
