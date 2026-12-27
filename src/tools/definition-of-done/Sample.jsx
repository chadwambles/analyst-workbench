import sample from './sample.json';
import DefinitionOfDone from './index.jsx';

// The tool with invented checklists in it, for trying things out. It is saved apart
// from the visitor's own checklists.
export default function Sample() {
  return (
    <DefinitionOfDone saveAs="definition-of-done-sample" samples={sample} />
  );
}
