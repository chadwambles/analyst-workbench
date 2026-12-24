import sample from './sample.json';
import RequirementChecker from './index.jsx';

// The tool with invented lists in it, for trying things out. It is saved apart
// from the visitor's own lists.
export default function Sample() {
  return (
    <RequirementChecker saveAs="requirement-checker-sample" samples={sample} />
  );
}
