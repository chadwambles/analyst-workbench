import sample from './sample.json';
import FindingWriter from './index.jsx';

// The tool with invented findings in it, for trying things out. It is saved apart
// from the visitor's own findings.
export default function Sample() {
  return <FindingWriter saveAs="finding-writer-sample" samples={sample} />;
}
