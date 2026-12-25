import sample from './sample.json';
import JoinChecker from './index.jsx';

// The tool with invented joins in it, for trying things out. It is saved apart
// from the visitor's own joins.
export default function Sample() {
  return <JoinChecker saveAs="join-checker-sample" samples={sample} />;
}
