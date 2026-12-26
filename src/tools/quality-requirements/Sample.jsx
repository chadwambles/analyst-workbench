import sample from './sample.json';
import QualityRequirements from './index.jsx';

// The tool with invented products in it, for trying things out. It is saved apart
// from the visitor's own products.
export default function Sample() {
  return (
    <QualityRequirements
      saveAs="quality-requirements-sample"
      samples={sample}
    />
  );
}
