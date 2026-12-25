import sample from './sample.json';
import CsvInspector from './index.jsx';

// The tool with invented inspections in it, for trying things out. It is saved apart
// from the visitor's own inspections.
export default function Sample() {
  return <CsvInspector saveAs="csv-inspector-sample" samples={sample} />;
}
