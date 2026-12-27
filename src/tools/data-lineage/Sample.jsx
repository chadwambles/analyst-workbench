import sample from './sample.json';
import DataLineage from './index.jsx';

// The tool with invented maps in it, for trying things out. It is saved apart
// from the visitor's own maps.
export default function Sample() {
  return <DataLineage saveAs="data-lineage-sample" samples={sample} />;
}
