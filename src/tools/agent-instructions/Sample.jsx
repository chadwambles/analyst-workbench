import AgentInstructionsWriter from './index.jsx';
import samples from './sample.json';

// The tool with invented instruction sets in it, for trying things out. It is saved apart from
// the visitor's own instruction sets.
export default function Sample() {
  return (
    <AgentInstructionsWriter
      saveAs="agent-instructions-sample"
      samples={samples}
    />
  );
}
