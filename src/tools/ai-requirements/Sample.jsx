import AiRequirements from './index.jsx';
import samples from './sample.json';

// The tool with invented features in it, for trying things out. It is saved apart from
// the visitor's own features.
export default function Sample() {
  return <AiRequirements saveAs="ai-requirements-sample" samples={samples} />;
}
