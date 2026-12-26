import sample from './sample.json';
import CsvMasker from './index.jsx';

// The tool with invented masking plans in it, for trying things out. It is saved apart
// from the visitor's own masking plans.
export default function Sample() {
  return <CsvMasker saveAs="csv-masker-sample" samples={sample} />;
}
