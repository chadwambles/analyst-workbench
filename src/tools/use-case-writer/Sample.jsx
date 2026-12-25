import sample from './sample.json';
import UseCaseWriter from './index.jsx';

// The tool with invented use cases in it, for trying things out. It is saved apart
// from the visitor's own use cases.
export default function Sample() {
  return <UseCaseWriter saveAs="use-case-writer-sample" samples={sample} />;
}
