import sample from './sample.json';
import TestDataMaker from './index.jsx';

// The tool with invented data sets in it, for trying things out. It is saved apart
// from the visitor's own data sets.
export default function Sample() {
  return <TestDataMaker saveAs="test-data-maker-sample" samples={sample} />;
}
