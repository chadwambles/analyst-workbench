import sample from './sample.json';
import KpiCards from './index.jsx';

// The tool with invented cards in it, for trying things out. It is saved apart
// from the visitor's own cards.
export default function Sample() {
  return <KpiCards saveAs="kpi-cards-sample" samples={sample} />;
}
