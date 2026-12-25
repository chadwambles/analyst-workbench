import sample from './sample.json';
import DataDictionary from './index.jsx';

// The tool with invented dictionaries in it, for trying things out. It is saved apart
// from the visitor's own dictionaries.
export default function Sample() {
  return <DataDictionary saveAs="data-dictionary-sample" samples={sample} />;
}
