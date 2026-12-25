import sample from './sample.json';
import FieldMapping from './index.jsx';

// The tool with invented mappings in it, for trying things out. It is saved apart
// from the visitor's own mappings.
export default function Sample() {
  return <FieldMapping saveAs="field-mapping-sample" samples={sample} />;
}
