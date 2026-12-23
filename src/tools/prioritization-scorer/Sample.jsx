import sample from './sample.json';
import PrioritizationScorer from './index.jsx';

// The tool with invented rankings in it, for trying things out. It is saved apart
// from the visitor's own rankings.
export default function Sample() {
  return (
    <PrioritizationScorer
      saveAs="prioritization-scorer-sample"
      samples={sample}
    />
  );
}
