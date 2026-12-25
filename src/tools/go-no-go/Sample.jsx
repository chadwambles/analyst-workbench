import sample from './sample.json';
import GoNoGo from './index.jsx';

// The tool with invented checklists in it, for trying things out. It is saved apart
// from the visitor's own checklists.
export default function Sample() {
  return <GoNoGo saveAs="go-no-go-sample" samples={sample} />;
}
